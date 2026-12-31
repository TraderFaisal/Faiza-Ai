import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export type MediaBinaryKind = 'ffmpeg' | 'ffprobe';
export type MediaBinarySource = 'env' | 'bundled' | 'system' | 'path' | 'missing';

export interface MediaBinaryInfo {
  kind: MediaBinaryKind;
  available: boolean;
  path: string | null;
  source: MediaBinarySource;
  version: string | null;
  error: string | null;
  searchedCandidates: string[];
}

export interface MediaEngineDiagnostics {
  ready: boolean;
  ffmpeg: MediaBinaryInfo;
  ffprobe: MediaBinaryInfo;
  checkedAt: string;
}

const SYSTEM_DIRS = ['/usr/bin', '/usr/local/bin', '/opt/homebrew/bin', '/opt/local/bin', '/bin'];
const CACHE_TTL_MS = 60_000;

let cachedDiagnostics: { expiresAt: number; data: MediaEngineDiagnostics } | null = null;

function ensureExecutableBit(filePath: string): void {
  try {
    const stat = fs.statSync(filePath);
    if ((stat.mode & 0o111) === 0) {
      fs.chmodSync(filePath, 0o755);
    }
  } catch {
    // Read-only filesystem or unsupported platform; test execution below will catch real failures
  }
}

function getBundledStaticPath(kind: MediaBinaryKind): string | null {
  try {
    const req = createRequire(import.meta.url);
    if (kind === 'ffmpeg') {
      const mod = req('ffmpeg-static') as string | { default?: string; path?: string } | null;
      const p = typeof mod === 'string' ? mod : mod?.default || mod?.path || null;
      if (p && typeof p === 'string' && fs.existsSync(path.resolve(p))) return path.resolve(p);
    } else {
      const mod = req('ffprobe-static') as string | { path?: string; default?: { path?: string } | string } | null;
      const p =
        typeof mod === 'string'
          ? mod
          : typeof mod?.path === 'string'
            ? mod.path
            : typeof mod?.default === 'string'
              ? mod.default
              : typeof mod?.default?.path === 'string'
                ? mod.default.path
                : null;
      if (p && typeof p === 'string' && fs.existsSync(path.resolve(p))) return path.resolve(p);
    }
  } catch {
    // Optional bundled binary package not resolvable via import.meta.url; fall through to cwd lookup
  }

  // Fallback cwd-relative lookups (handles bundled production builds where import.meta.url moves)
  const exe = process.platform === 'win32' ? '.exe' : '';
  const osPlatform = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux';
  const cpuArch = process.arch === 'arm64' ? 'arm64' : process.arch === 'ia32' ? 'ia32' : 'x64';
  const cwdCandidates =
    kind === 'ffmpeg'
      ? [path.resolve(process.cwd(), 'node_modules', 'ffmpeg-static', `ffmpeg${exe}`)]
      : [
          path.resolve(
            process.cwd(),
            'node_modules',
            'ffprobe-static',
            'bin',
            osPlatform,
            cpuArch,
            `ffprobe${exe}`
          ),
          path.resolve(process.cwd(), 'node_modules', 'ffprobe-static', `ffprobe${exe}`),
        ];

  for (const candidate of cwdCandidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // skip unreadable candidate
    }
  }
  return null;
}

function findInPath(kind: MediaBinaryKind): string | null {
  const pathEnv = process.env.PATH || '';
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  const extCandidates = process.platform === 'win32' ? ['.exe', ''] : [''];
  for (const dir of dirs) {
    for (const ext of extCandidates) {
      const candidate = path.join(dir, `${kind}${ext}`);
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return path.resolve(candidate);
        }
      } catch {
        // skip unreadable dir
      }
    }
  }
  return null;
}

function probeBinaryVersion(executablePath: string, timeoutMs = 4000): Promise<{ ok: boolean; version: string | null; error: string | null }> {
  return new Promise((resolve) => {
    let settled = false;
    let output = '';

    const finish = (ok: boolean, version: string | null, error: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ok, version, error });
    };

    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(executablePath, ['-version'], {
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      finish(false, null, err instanceof Error ? err.message : String(err));
      return;
    }

    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      finish(false, null, `Timed out executing ${executablePath} -version`);
    }, timeoutMs);

    child.stdout?.on('data', (chunk: Buffer) => {
      if (output.length < 1024) output += chunk.toString('utf8');
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      if (output.length < 1024) output += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      finish(false, null, err.message);
    });
    child.on('close', (code) => {
      if (code === 0) {
        const firstLine = output.split(/\r?\n/)[0]?.trim() || 'available';
        finish(true, firstLine.slice(0, 120), null);
      } else {
        finish(false, null, `Exited with code ${code ?? 'unknown'}`);
      }
    });
  });
}

function buildCandidates(kind: MediaBinaryKind): Array<{ source: MediaBinarySource; path: string }> {
  const candidates: Array<{ source: MediaBinarySource; path: string }> = [];
  const seen = new Set<string>();

  const pushUnique = (source: MediaBinarySource, rawPath: string | null | undefined) => {
    if (!rawPath || typeof rawPath !== 'string') return;
    const trimmed = rawPath.trim();
    if (!trimmed) return;
    const normalized = path.resolve(trimmed);
    if (seen.has(normalized)) return;
    seen.add(normalized);
    candidates.push({ source, path: normalized });
  };

  // 1. Explicit environment variable override (FFMPEG_PATH / FFPROBE_PATH)
  const envVal = kind === 'ffmpeg' ? process.env.FFMPEG_PATH : process.env.FFPROBE_PATH;
  pushUnique('env', envVal);

  // 2. System absolute directories (prefer OS builds with full fontconfig/libass/codec support)
  const exeSuffix = process.platform === 'win32' ? '.exe' : '';
  for (const dir of SYSTEM_DIRS) {
    pushUnique('system', path.join(dir, `${kind}${exeSuffix}`));
  }

  // 3. PATH lookup
  const fromPath = findInPath(kind);
  pushUnique('path', fromPath);

  // 4. Bundled static npm binary (guarantees production deployments without OS ffmpeg still work)
  const bundled = getBundledStaticPath(kind);
  pushUnique('bundled', bundled);

  return candidates;
}

export async function resolveMediaBinary(
  kind: MediaBinaryKind,
  forceRefresh = false
): Promise<MediaBinaryInfo> {
  if (!forceRefresh && cachedDiagnostics && Date.now() < cachedDiagnostics.expiresAt) {
    return cachedDiagnostics.data[kind];
  }

  const candidates = buildCandidates(kind);
  const searchedCandidates: string[] = [];
  const errors: string[] = [];

  for (const candidate of candidates) {
    searchedCandidates.push(`${candidate.source}:${candidate.path}`);
    if (!fs.existsSync(candidate.path)) {
      continue;
    }
    ensureExecutableBit(candidate.path);
    const probe = await probeBinaryVersion(candidate.path);
    if (probe.ok) {
      return {
        kind,
        available: true,
        path: candidate.path,
        source: candidate.source,
        version: probe.version,
        error: null,
        searchedCandidates,
      };
    }
    errors.push(`${candidate.path} (${probe.error || 'failed'})`);
  }

  // Last-resort PATH spawn test (in case PATH changed dynamically)
  const bareProbe = await probeBinaryVersion(kind);
  if (bareProbe.ok) {
    return {
      kind,
      available: true,
      path: kind,
      source: 'path',
      version: bareProbe.version,
      error: null,
      searchedCandidates: [...searchedCandidates, `path:${kind}`],
    };
  }

  return {
    kind,
    available: false,
    path: null,
    source: 'missing',
    version: null,
    error:
      errors.length > 0
        ? `No working ${kind} executable found. Tried: ${errors.join('; ')}`
        : `${kind} binary not found in environment variables, system paths, PATH, or bundled static packages.`,
    searchedCandidates,
  };
}

export async function getMediaEngineDiagnostics(forceRefresh = false): Promise<MediaEngineDiagnostics> {
  if (!forceRefresh && cachedDiagnostics && Date.now() < cachedDiagnostics.expiresAt) {
    return cachedDiagnostics.data;
  }
  const [ffmpeg, ffprobe] = await Promise.all([
    resolveMediaBinary('ffmpeg', true),
    resolveMediaBinary('ffprobe', true),
  ]);
  const data: MediaEngineDiagnostics = {
    ready: ffmpeg.available && ffprobe.available,
    ffmpeg,
    ffprobe,
    checkedAt: new Date().toISOString(),
  };
  cachedDiagnostics = { expiresAt: Date.now() + CACHE_TTL_MS, data };
  return data;
}

function propagateBinaryToEnv(info: MediaBinaryInfo): void {
  if (!info.available || !info.path || !path.isAbsolute(info.path)) return;
  const envKey = info.kind === 'ffmpeg' ? 'FFMPEG_PATH' : 'FFPROBE_PATH';
  if (!process.env[envKey]?.trim()) {
    process.env[envKey] = info.path;
  }
  const dir = path.dirname(info.path);
  const currentPath = process.env.PATH || '';
  const dirs = currentPath.split(path.delimiter).filter(Boolean);
  if (!dirs.includes(dir)) {
    process.env.PATH = currentPath ? `${dir}${path.delimiter}${currentPath}` : dir;
  }
}

export async function verifyMediaBinariesAtStartup(): Promise<MediaEngineDiagnostics> {
  const diag = await getMediaEngineDiagnostics(true);
  if (diag.ffmpeg.available) {
    propagateBinaryToEnv(diag.ffmpeg);
    console.log(
      `[MediaEngine] ffmpeg READY (${diag.ffmpeg.source}): ${diag.ffmpeg.path} — ${diag.ffmpeg.version}`
    );
  } else {
    console.error(
      `[MediaEngine] ffmpeg UNAVAILABLE: ${diag.ffmpeg.error} | Searched: ${diag.ffmpeg.searchedCandidates.join(', ')}`
    );
  }
  if (diag.ffprobe.available) {
    propagateBinaryToEnv(diag.ffprobe);
    console.log(
      `[MediaEngine] ffprobe READY (${diag.ffprobe.source}): ${diag.ffprobe.path} — ${diag.ffprobe.version}`
    );
  } else if (diag.ffmpeg.available) {
    console.warn(
      `[MediaEngine] ffprobe UNAVAILABLE (${diag.ffprobe.error}); real metadata probing will fall back to ffmpeg -i.`
    );
  } else {
    console.error(
      `[MediaEngine] ffprobe UNAVAILABLE: ${diag.ffprobe.error} | Searched: ${diag.ffprobe.searchedCandidates.join(', ')}`
    );
  }
  return diag;
}

export async function getResolvedBinaryPath(kind: MediaBinaryKind): Promise<string> {
  const info = await resolveMediaBinary(kind, false);
  if (info.available && info.path) {
    return info.path;
  }
  // One forced refresh in case binaries were installed after startup
  const refreshed = await getMediaEngineDiagnostics(true);
  const retry = refreshed[kind];
  if (retry.available && retry.path) {
    return retry.path;
  }
  throw new Error(
    `Failed to execute ${kind}: ${retry.error || `${kind} executable is unavailable in this deployment environment.`}`
  );
}

export async function runMediaBinary(
  kind: MediaBinaryKind,
  args: string[],
  options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<{ stdout: string; stderr: string; binaryPath: string }> {
  if (options.signal?.aborted) {
    throw new Error('Processing cancelled by user.');
  }
  const binaryPath = await getResolvedBinaryPath(kind);
  const timeoutMs = options.timeoutMs ?? 120_000;

  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (options.signal) options.signal.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      cleanup();
      reject(new Error('Processing cancelled by user.'));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      cleanup();
      reject(new Error(`${kind} timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);

    if (options.signal) {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    child.stdout?.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr?.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to execute ${kind} (${binaryPath}): ${err.message}`));
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      cleanup();
      const stdout = Buffer.concat(stdoutChunks).toString('utf8');
      const stderr = Buffer.concat(stderrChunks).toString('utf8');
      if (code !== 0) {
        reject(
          new Error(
            `${kind} exited with code ${code}: ${stderr.slice(-500).trim() || 'Unknown processing error'}`
          )
        );
        return;
      }
      resolve({ stdout, stderr, binaryPath });
    });
  });
}

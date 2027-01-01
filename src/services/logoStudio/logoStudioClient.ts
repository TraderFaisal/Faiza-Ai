import { auth } from '../../lib/firebase.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  LogoCanvasDocument,
  LogoCategory,
  LogoGenerationConfig,
  LogoGenerationResult,
  LogoProviderStatus,
  ReferenceImageItem,
  ReferenceStyleAnalysis,
  SavedLogoProject,
  UnifiedReferenceProfile,
  VisualStyleCategory,
} from '../../types/logoStudio.ts';

const LOCAL_LOGO_PROJECTS_KEY = 'faiza_mascot_logo_projects_v1';

function readLocalProjects(): SavedLogoProject[] {
  try {
    const raw = localStorage.getItem(LOCAL_LOGO_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedLogoProject[]) : [];
  } catch {
    return [];
  }
}

function writeLocalProjects(items: SavedLogoProject[]): void {
  try {
    localStorage.setItem(LOCAL_LOGO_PROJECTS_KEY, JSON.stringify(items.slice(0, 25)));
  } catch {
    // Gracefully ignore storage quota issues
  }
}

async function authFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry(resolveApiUrl(url), { ...init, headers });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, `Logo Studio API (${url})`);
    const err = new Error(detail.message) as Error & {
      attempts?: LogoGenerationResult['attempts'];
      promptUsed?: string;
    };
    const payload = detail.payload;
    if (payload && Array.isArray(payload.attempts)) {
      err.attempts = payload.attempts as LogoGenerationResult['attempts'];
    }
    if (payload && typeof payload.promptUsed === 'string') {
      err.promptUsed = payload.promptUsed;
    }
    throw err;
  }
  return safeParseJsonResponse<T>(res, `Logo Studio API (${url})`);
}

export async function fetchLogoProviders(): Promise<{
  providers: LogoProviderStatus[];
  hasAnyImageProvider: boolean;
  hasVisionAnalyzer: boolean;
}> {
  return authFetch('/api/logo-studio/providers');
}

export async function analyzeReferenceImages(references: ReferenceImageItem[]): Promise<{
  analysis: ReferenceStyleAnalysis;
  unifiedProfile: UnifiedReferenceProfile;
  individualAnalyses: UnifiedReferenceProfile['individualAnalyses'];
  provider: string;
  model: string;
}> {
  return authFetch('/api/logo-studio/analyze-reference', {
    method: 'POST',
    body: JSON.stringify({
      references: references.map((r) => ({
        id: r.id,
        label: r.label,
        dataUrl: r.dataUrl,
        isPrimary: r.isPrimary,
      })),
    }),
  });
}

export async function analyzeReferenceImage(imageDataUrl: string): Promise<{
  analysis: ReferenceStyleAnalysis;
  unifiedProfile?: UnifiedReferenceProfile;
  provider: string;
  model: string;
}> {
  return authFetch('/api/logo-studio/analyze-reference', {
    method: 'POST',
    body: JSON.stringify({ imageDataUrl }),
  });
}

export interface GenerateLogoExtraOptions {
  referenceImages?: ReferenceImageItem[];
  unifiedProfile?: UnifiedReferenceProfile | null;
  maxRetries?: number;
  overrideColorWithUser?: boolean;
  customSize?: { width: number; height: number };
}

export async function generateMascotLogo(
  config: LogoGenerationConfig,
  referenceAnalysis?: ReferenceStyleAnalysis | null,
  customSizeOrOptions?: { width: number; height: number } | GenerateLogoExtraOptions
): Promise<LogoGenerationResult> {
  const isOptionsObj =
    customSizeOrOptions &&
    ('referenceImages' in customSizeOrOptions ||
      'unifiedProfile' in customSizeOrOptions ||
      'maxRetries' in customSizeOrOptions ||
      'overrideColorWithUser' in customSizeOrOptions ||
      'customSize' in customSizeOrOptions);
  const opts: GenerateLogoExtraOptions = isOptionsObj
    ? (customSizeOrOptions as GenerateLogoExtraOptions)
    : { customSize: customSizeOrOptions as { width: number; height: number } | undefined };

  return authFetch<LogoGenerationResult>('/api/logo-studio/generate', {
    method: 'POST',
    body: JSON.stringify({
      ...config,
      referenceAnalysis: referenceAnalysis || null,
      unifiedProfile: opts.unifiedProfile || null,
      referenceImages: (opts.referenceImages || []).map((r) => ({
        id: r.id,
        label: r.label,
        dataUrl: r.dataUrl,
        isPrimary: r.isPrimary,
      })),
      maxRetries: opts.maxRetries,
      overrideColorWithUser: opts.overrideColorWithUser,
      customWidth: opts.customSize?.width,
      customHeight: opts.customSize?.height,
    }),
  });
}

export async function listLogoProjects(): Promise<{
  items: SavedLogoProject[];
  source: 'cloud' | 'local';
}> {
  try {
    const data = await authFetch<{ projects: SavedLogoProject[] }>('/api/logo-studio/projects');
    return { items: data.projects || [], source: 'cloud' };
  } catch {
    return { items: readLocalProjects(), source: 'local' };
  }
}

export async function saveLogoProject(payload: {
  id?: string;
  title: string;
  logoCategory: LogoCategory;
  styleCategory: VisualStyleCategory;
  sourceType: 'generated' | 'template' | 'user-created';
  isFavorite?: boolean;
  thumbnailDataUrl?: string | null;
  providerUsed?: string | null;
  modelUsed?: string | null;
  documentJson: LogoCanvasDocument;
  configJson?: Partial<LogoGenerationConfig> | null;
}): Promise<{ project: SavedLogoProject; source: 'cloud' | 'local' }> {
  try {
    const isUpdate = Boolean(payload.id && /^[0-9a-f-]{36}$/i.test(payload.id));
    const url = isUpdate ? `/api/logo-studio/projects/${payload.id}` : '/api/logo-studio/projects';
    const method = isUpdate ? 'PUT' : 'POST';
    const data = await authFetch<{ project: SavedLogoProject }>(url, {
      method,
      body: JSON.stringify(payload),
    });
    return { project: data.project, source: 'cloud' };
  } catch {
    const existing = readLocalProjects();
    const now = new Date().toISOString();
    const id = payload.id && payload.id.startsWith('local-logo-') ? payload.id : `local-logo-${Date.now().toString(36)}`;
    const record: SavedLogoProject = {
      id,
      title: payload.title,
      logoCategory: payload.logoCategory,
      styleCategory: payload.styleCategory,
      sourceType: payload.sourceType,
      isFavorite: Boolean(payload.isFavorite),
      thumbnailDataUrl: payload.thumbnailDataUrl || null,
      providerUsed: payload.providerUsed || null,
      modelUsed: payload.modelUsed || null,
      documentJson: payload.documentJson,
      configJson: payload.configJson || null,
      createdAt: existing.find((p) => p.id === id)?.createdAt || now,
      updatedAt: now,
    };
    writeLocalProjects([record, ...existing.filter((p) => p.id !== id)]);
    return { project: record, source: 'local' };
  }
}

export async function toggleLogoFavorite(id: string, isFavorite: boolean): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/logo-studio/projects/${id}/favorite`, {
        method: 'PATCH',
        body: JSON.stringify({ isFavorite }),
      });
      return;
    } catch {
      // Fall through to local update
    }
  }
  const next = readLocalProjects().map((p) =>
    p.id === id ? { ...p, isFavorite, updatedAt: new Date().toISOString() } : p
  );
  writeLocalProjects(next);
}

export async function deleteLogoProject(id: string): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/logo-studio/projects/${id}`, { method: 'DELETE' });
      return;
    } catch {
      // Fall through to local removal
    }
  }
  writeLocalProjects(readLocalProjects().filter((p) => p.id !== id));
}

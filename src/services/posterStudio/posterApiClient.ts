import { auth } from '../../lib/firebase.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  PosterCategory,
  PosterDocument,
  PosterTemplate,
  SavedCustomFont,
  SavedPosterAsset,
  SavedPosterProjectMeta,
} from '../../types/posterStudio.ts';

const LOCAL_PROJECTS_KEY = 'faiza_poster_studio_projects_v1';
const LOCAL_TEMPLATES_KEY = 'faiza_poster_studio_custom_templates_v1';
const LOCAL_ASSETS_KEY = 'faiza_poster_studio_assets_v1';
const LOCAL_FONTS_KEY = 'faiza_poster_studio_fonts_v1';

function readLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, 30)));
  } catch {
    // Quota exceeded gracefully ignored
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
    const detail = await extractHttpErrorDetail(res, `Poster Studio API (${url})`);
    throw new Error(detail.message);
  }
  return safeParseJsonResponse<T>(res, `Poster Studio API (${url})`);
}

export async function listPosterProjects(): Promise<{
  items: SavedPosterProjectMeta[];
  source: 'cloud' | 'local';
}> {
  try {
    const data = await authFetch<{ projects: SavedPosterProjectMeta[] }>('/api/poster-studio/projects');
    return { items: data.projects || [], source: 'cloud' };
  } catch {
    return { items: readLocal<SavedPosterProjectMeta>(LOCAL_PROJECTS_KEY), source: 'local' };
  }
}

export async function savePosterProject(payload: {
  id?: string;
  title: string;
  category: PosterCategory;
  width: number;
  height: number;
  thumbnailDataUrl?: string | null;
  documentJson: PosterDocument;
}): Promise<{ project: SavedPosterProjectMeta; source: 'cloud' | 'local' }> {
  try {
    const isUpdate = Boolean(payload.id && /^[0-9a-f-]{36}$/i.test(payload.id));
    const url = isUpdate ? `/api/poster-studio/projects/${payload.id}` : '/api/poster-studio/projects';
    const method = isUpdate ? 'PUT' : 'POST';
    const data = await authFetch<{ project: SavedPosterProjectMeta }>(url, {
      method,
      body: JSON.stringify(payload),
    });
    return { project: data.project, source: 'cloud' };
  } catch {
    const existing = readLocal<SavedPosterProjectMeta>(LOCAL_PROJECTS_KEY);
    const now = new Date().toISOString();
    const id = payload.id || `local-${Date.now().toString(36)}`;
    const record: SavedPosterProjectMeta = {
      id,
      title: payload.title,
      category: payload.category,
      width: payload.width,
      height: payload.height,
      thumbnailDataUrl: payload.thumbnailDataUrl || null,
      documentJson: payload.documentJson,
      createdAt: existing.find((p) => p.id === id)?.createdAt || now,
      updatedAt: now,
    };
    const next = [record, ...existing.filter((p) => p.id !== id)];
    writeLocal(LOCAL_PROJECTS_KEY, next);
    return { project: record, source: 'local' };
  }
}

export async function deletePosterProject(id: string): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/poster-studio/projects/${id}`, { method: 'DELETE' });
      return;
    } catch {
      // fall through
    }
  }
  const next = readLocal<SavedPosterProjectMeta>(LOCAL_PROJECTS_KEY).filter((p) => p.id !== id);
  writeLocal(LOCAL_PROJECTS_KEY, next);
}

export async function duplicatePosterProject(
  project: SavedPosterProjectMeta
): Promise<{ project: SavedPosterProjectMeta; source: 'cloud' | 'local' }> {
  if (/^[0-9a-f-]{36}$/i.test(project.id)) {
    try {
      const data = await authFetch<{ project: SavedPosterProjectMeta }>(
        `/api/poster-studio/projects/${project.id}/duplicate`,
        { method: 'POST' }
      );
      return { project: data.project, source: 'cloud' };
    } catch {
      // fallback to local duplicate
    }
  }
  const now = new Date().toISOString();
  const copyTitle = `${project.title} (Copy)`.slice(0, 120);
  const copy: SavedPosterProjectMeta = {
    ...project,
    id: `local-${Date.now().toString(36)}`,
    title: copyTitle,
    documentJson: { ...project.documentJson, title: copyTitle, updatedAt: now },
    createdAt: now,
    updatedAt: now,
  };
  writeLocal(LOCAL_PROJECTS_KEY, [copy, ...readLocal<SavedPosterProjectMeta>(LOCAL_PROJECTS_KEY)]);
  return { project: copy, source: 'local' };
}

export async function listCustomTemplates(): Promise<PosterTemplate[]> {
  try {
    const data = await authFetch<{
      templates: Array<{
        id: string;
        name: string;
        category: PosterCategory;
        subCategory: string;
        width: number;
        height: number;
        templateJson: PosterTemplate;
      }>;
    }>('/api/poster-studio/templates');
    return (data.templates || []).map((t) => ({
      ...t.templateJson,
      id: t.id,
      name: t.name,
      category: t.category,
      subCategory: t.subCategory || 'Custom',
      width: t.width,
      height: t.height,
      isCustom: true,
    }));
  } catch {
    return readLocal<PosterTemplate>(LOCAL_TEMPLATES_KEY);
  }
}

export async function saveCustomTemplate(template: PosterTemplate): Promise<PosterTemplate> {
  try {
    const data = await authFetch<{
      template: { id: string; templateJson: PosterTemplate; name: string; category: PosterCategory; subCategory: string };
    }>('/api/poster-studio/templates', {
      method: 'POST',
      body: JSON.stringify({
        name: template.name,
        category: template.category,
        subCategory: template.subCategory || 'Custom',
        width: template.width,
        height: template.height,
        templateJson: template,
      }),
    });
    return {
      ...data.template.templateJson,
      id: data.template.id,
      name: data.template.name,
      category: data.template.category,
      subCategory: data.template.subCategory,
      isCustom: true,
    };
  } catch {
    const saved: PosterTemplate = {
      ...template,
      id: `local-tpl-${Date.now().toString(36)}`,
      isCustom: true,
    };
    const next = [saved, ...readLocal<PosterTemplate>(LOCAL_TEMPLATES_KEY)];
    writeLocal(LOCAL_TEMPLATES_KEY, next);
    return saved;
  }
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/poster-studio/templates/${id}`, { method: 'DELETE' });
      return;
    } catch {
      // fall through
    }
  }
  writeLocal(
    LOCAL_TEMPLATES_KEY,
    readLocal<PosterTemplate>(LOCAL_TEMPLATES_KEY).filter((t) => t.id !== id)
  );
}

export async function listPosterAssets(): Promise<SavedPosterAsset[]> {
  try {
    const data = await authFetch<{ assets: SavedPosterAsset[] }>('/api/poster-studio/assets');
    return data.assets || [];
  } catch {
    return readLocal<SavedPosterAsset>(LOCAL_ASSETS_KEY);
  }
}

export async function savePosterAsset(payload: {
  name: string;
  assetType: 'character' | 'background' | 'element';
  mimeType: string;
  dataUrl: string;
  width?: number;
  height?: number;
}): Promise<SavedPosterAsset> {
  try {
    const data = await authFetch<{ asset: SavedPosterAsset }>('/api/poster-studio/assets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.asset;
  } catch {
    const local: SavedPosterAsset = {
      id: `local-asset-${Date.now().toString(36)}`,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    writeLocal(LOCAL_ASSETS_KEY, [local, ...readLocal<SavedPosterAsset>(LOCAL_ASSETS_KEY)]);
    return local;
  }
}

export async function deletePosterAsset(id: string): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/poster-studio/assets/${id}`, { method: 'DELETE' });
      return;
    } catch {
      // fall through
    }
  }
  writeLocal(
    LOCAL_ASSETS_KEY,
    readLocal<SavedPosterAsset>(LOCAL_ASSETS_KEY).filter((a) => a.id !== id)
  );
}

export async function listCustomFonts(): Promise<SavedCustomFont[]> {
  try {
    const data = await authFetch<{ fonts: SavedCustomFont[] }>('/api/poster-studio/fonts');
    return data.fonts || [];
  } catch {
    return readLocal<SavedCustomFont>(LOCAL_FONTS_KEY);
  }
}

export async function uploadCustomFont(payload: {
  familyName: string;
  format: 'ttf' | 'otf' | 'woff' | 'woff2';
  dataUrl: string;
}): Promise<SavedCustomFont> {
  try {
    const data = await authFetch<{ font: SavedCustomFont }>('/api/poster-studio/fonts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.font;
  } catch {
    const local: SavedCustomFont = {
      id: `local-font-${Date.now().toString(36)}`,
      ...payload,
      isFavorite: false,
      createdAt: new Date().toISOString(),
    };
    writeLocal(LOCAL_FONTS_KEY, [local, ...readLocal<SavedCustomFont>(LOCAL_FONTS_KEY)]);
    return local;
  }
}

export async function deleteCustomFont(id: string): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/poster-studio/fonts/${id}`, { method: 'DELETE' });
      return;
    } catch {
      // fall through
    }
  }
  writeLocal(
    LOCAL_FONTS_KEY,
    readLocal<SavedCustomFont>(LOCAL_FONTS_KEY).filter((f) => f.id !== id)
  );
}

export async function generateAiPosterLayout(payload: {
  prompt: string;
  category: PosterCategory;
  language: 'Bengali' | 'English' | 'Arabic + Bengali';
  width: number;
  height: number;
  styleTone: 'editorial' | 'islamic-gold' | 'minimal' | 'dark-cinematic' | 'bold-marker';
}): Promise<PosterTemplate> {
  const data = await authFetch<{ template: PosterTemplate }>('/api/poster-studio/ai-generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.template;
}

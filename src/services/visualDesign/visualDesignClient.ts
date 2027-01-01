import { auth } from '../../lib/firebase.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  DesignPlan,
  DesignReferenceItem,
  DesignStyleFamilyId,
  DesignStyleProfile,
} from '../../types/visualDesign.ts';

const LOCAL_REFS_KEY = 'faiza_visual_design_custom_refs_v1';

function readLocalRefs(): DesignReferenceItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_REFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DesignReferenceItem[]) : [];
  } catch {
    return [];
  }
}

function writeLocalRefs(items: DesignReferenceItem[]): void {
  try {
    localStorage.setItem(LOCAL_REFS_KEY, JSON.stringify(items.slice(0, 24)));
  } catch {
    // quota gracefully ignored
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
    const detail = await extractHttpErrorDetail(res, `Visual Design API (${url})`);
    throw new Error(detail.message);
  }
  return safeParseJsonResponse<T>(res, `Visual Design API (${url})`);
}

export async function listCustomReferences(): Promise<{
  items: DesignReferenceItem[];
  source: 'cloud' | 'local';
}> {
  try {
    const data = await authFetch<{ references: DesignReferenceItem[] }>('/api/visual-design/references');
    return { items: data.references || [], source: 'cloud' };
  } catch {
    return { items: readLocalRefs(), source: 'local' };
  }
}

export async function saveCustomReference(payload: {
  title: string;
  familyId: DesignStyleFamilyId;
  imageDataUrl: string;
  tags: string[];
  summary: string;
  profile: DesignStyleProfile;
}): Promise<{ item: DesignReferenceItem; source: 'cloud' | 'local' }> {
  try {
    const data = await authFetch<{ reference: DesignReferenceItem }>('/api/visual-design/references', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { item: data.reference, source: 'cloud' };
  } catch {
    const localItem: DesignReferenceItem = {
      id: `local-ref-${Date.now().toString(36)}`,
      title: payload.title,
      familyId: payload.familyId,
      imageUrl: payload.imageDataUrl,
      tags: payload.tags,
      summary: payload.summary,
      profile: payload.profile,
      isBuiltIn: false,
      isFavorite: false,
      createdAt: new Date().toISOString(),
    };
    writeLocalRefs([localItem, ...readLocalRefs()]);
    return { item: localItem, source: 'local' };
  }
}

export async function toggleReferenceFavorite(id: string, isFavorite: boolean): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/visual-design/references/${id}/favorite`, {
        method: 'PATCH',
        body: JSON.stringify({ isFavorite }),
      });
      return;
    } catch {
      // fallback
    }
  }
  const next = readLocalRefs().map((r) => (r.id === id ? { ...r, isFavorite } : r));
  writeLocalRefs(next);
}

export async function deleteCustomReference(id: string): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      await authFetch(`/api/visual-design/references/${id}`, { method: 'DELETE' });
      return;
    } catch {
      // fallback
    }
  }
  writeLocalRefs(readLocalRefs().filter((r) => r.id !== id));
}

export async function analyzeDesignReferenceApi(imageDataUrl: string): Promise<{
  suggestedTitle: string;
  familyId: DesignStyleFamilyId;
  summary: string;
  tags: string[];
  profile: DesignStyleProfile;
  provider: string;
  model: string;
}> {
  return authFetch('/api/visual-design/analyze-reference', {
    method: 'POST',
    body: JSON.stringify({ imageDataUrl }),
  });
}

export async function runAiDesignPlannerApi(payload: {
  objective: string;
  mode: 'poster' | 'news-card';
  headline: string;
  supportingText?: string;
  canvasWidth: number;
  canvasHeight: number;
  selectedReferences: Array<{ id: string; title: string; familyId: DesignStyleFamilyId; profile: DesignStyleProfile }>;
}): Promise<{ plan: DesignPlan; provider: string; model: string }> {
  return authFetch('/api/visual-design/plan-design', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateDesignAssetApi(payload: {
  prompt: string;
  aspectRatio: '1:1' | '4:5' | '9:16' | '16:9';
  qualityTier?: 'standard' | 'high';
}): Promise<{ imageDataUrl: string; provider: string; model: string }> {
  return authFetch('/api/visual-design/generate-asset', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

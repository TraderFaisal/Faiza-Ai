import type { PosterDocument } from '../../types/posterStudio.ts';
import type {
  FidelityMode,
  NewsCardQueueState,
  NewsCardTemplateRecord,
  QueueItemStatus,
  RefCode,
  ReferenceQueueItem,
  TemplateVariantCode,
} from '../../types/newsCardStudio.ts';
import { cloneDocumentStructural } from '../posterStudio/documentUtils.ts';
import { REFERENCE_DESIGN_PROFILES, getReferenceProfileByCode } from './referenceProfiles.ts';
import {
  buildAll100Templates,
  buildReconstructedDocument,
  clearTemplateCache,
} from './templateFactory.ts';
import { validateTemplateFidelity } from './fidelityValidator.ts';
import { V3_VERSION } from './uniqueTemplateGenerator.ts';
import { NEWS_V2_TEMPLATES } from './newsV2Catalog.ts';
import { NEWS_V3_TEMPLATES } from './newsV3Data.ts';

const CUSTOM_TEMPLATES_KEY = 'faiza_ncst_custom_templates_v1';
const TEMPLATE_OVERRIDES_KEY = 'faiza_ncst_overrides_v1';
const FAVORITES_KEY = 'faiza_ncst_favorites_v1';
const QUEUE_KEY = 'faiza_ncst_queue_v3';

interface TemplateOverride {
  name?: string;
  document?: PosterDocument;
  saveStatus?: NewsCardTemplateRecord['saveStatus'];
  updatedAt: string;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadMergedTemplates(
  fidelityMode: FidelityMode = 'ADAPTIVE',
  forceRegenerate = false
): NewsCardTemplateRecord[] {
  const builtIns = [
    ...buildAll100Templates(fidelityMode, forceRegenerate),
    ...NEWS_V2_TEMPLATES,
    ...NEWS_V3_TEMPLATES,
  ];
  const favorites = new Set(safeReadJson<string[]>(FAVORITES_KEY, []));
  const overrides = safeReadJson<Record<string, TemplateOverride>>(TEMPLATE_OVERRIDES_KEY, {});
  const customs = safeReadJson<NewsCardTemplateRecord[]>(CUSTOM_TEMPLATES_KEY, []);

  const mergedBuiltIns = builtIns.map((tpl) => {
    const ov = overrides[tpl.id];
    const hasDocOverride = Boolean(ov?.document);
    const doc = hasDocOverride ? ov!.document! : tpl.document;
    const isModernPack = tpl.tags.includes('news-v2') || tpl.tags.includes('signature-v3');
    const profile = getReferenceProfileByCode(tpl.refCode);
    const fidelity = hasDocOverride && !isModernPack ? validateTemplateFidelity(doc, profile, fidelityMode) : tpl.fidelity;
    return {
      ...tpl,
      name: ov?.name || tpl.name,
      document: doc,
      fidelity,
      isFavorite: favorites.size > 0 ? favorites.has(tpl.id) : tpl.isFavorite,
      isUserModified: hasDocOverride || Boolean(ov?.name),
      saveStatus: ov?.saveStatus || tpl.saveStatus,
      updatedAt: ov?.updatedAt || tpl.updatedAt,
    };
  });

  const mergedCustoms = customs.map((tpl) => ({
    ...tpl,
    isFavorite: favorites.has(tpl.id) || tpl.isFavorite,
  }));

  return [...mergedCustoms, ...mergedBuiltIns];
}

export function toggleTemplateFavorite(templateId: string, isFavorite: boolean): void {
  const current = new Set(safeReadJson<string[]>(FAVORITES_KEY, []));
  if (isFavorite) current.add(templateId);
  else current.delete(templateId);
  safeWriteJson(FAVORITES_KEY, Array.from(current));
}

export function saveTemplateChanges(
  template: NewsCardTemplateRecord,
  document: PosterDocument,
  nextName?: string
): boolean {
  const updatedAt = new Date().toISOString();
  if (template.isBuiltIn) {
    const overrides = safeReadJson<Record<string, TemplateOverride>>(TEMPLATE_OVERRIDES_KEY, {});
    overrides[template.id] = {
      ...(overrides[template.id] || {}),
      name: nextName || template.name,
      document,
      saveStatus: 'saved',
      updatedAt,
    };
    return safeWriteJson(TEMPLATE_OVERRIDES_KEY, overrides);
  }
  const customs = safeReadJson<NewsCardTemplateRecord[]>(CUSTOM_TEMPLATES_KEY, []);
  const next = customs.map((c) =>
    c.id === template.id
      ? { ...c, name: nextName || c.name, document, saveStatus: 'saved' as const, updatedAt }
      : c
  );
  return safeWriteJson(CUSTOM_TEMPLATES_KEY, next);
}

export function renameTemplateRecord(template: NewsCardTemplateRecord, newName: string): boolean {
  const clean = newName.trim();
  if (!clean) return false;
  const updatedAt = new Date().toISOString();
  if (template.isBuiltIn) {
    const overrides = safeReadJson<Record<string, TemplateOverride>>(TEMPLATE_OVERRIDES_KEY, {});
    overrides[template.id] = {
      ...(overrides[template.id] || {}),
      name: clean,
      updatedAt,
    };
    return safeWriteJson(TEMPLATE_OVERRIDES_KEY, overrides);
  }
  const customs = safeReadJson<NewsCardTemplateRecord[]>(CUSTOM_TEMPLATES_KEY, []);
  const next = customs.map((c) => (c.id === template.id ? { ...c, name: clean, updatedAt } : c));
  return safeWriteJson(CUSTOM_TEMPLATES_KEY, next);
}

export function duplicateTemplateRecord(source: NewsCardTemplateRecord): NewsCardTemplateRecord {
  const id = `${source.refCode}-COPY-${Date.now().toString(36).toUpperCase()}`;
  const copyDoc = cloneDocumentStructural(source.document);
  copyDoc.id = `${id}-doc`;
  copyDoc.sourceTemplateId = id;
  copyDoc.title = `${source.name} (Copy)`;
  copyDoc.updatedAt = new Date().toISOString();

  const record: NewsCardTemplateRecord = {
    ...source,
    id,
    name: `${source.name} (Copy)`,
    document: copyDoc,
    fidelity: { ...source.fidelity },
    isBuiltIn: false,
    isUserModified: true,
    isFavorite: false,
    saveStatus: 'saved',
    updatedAt: copyDoc.updatedAt,
  };

  const customs = safeReadJson<NewsCardTemplateRecord[]>(CUSTOM_TEMPLATES_KEY, []);
  safeWriteJson(CUSTOM_TEMPLATES_KEY, [record, ...customs].slice(0, 40));
  return record;
}

export function deleteTemplateRecord(templateId: string): boolean {
  const customs = safeReadJson<NewsCardTemplateRecord[]>(CUSTOM_TEMPLATES_KEY, []);
  const filtered = customs.filter((c) => c.id !== templateId);
  if (filtered.length === customs.length) return false;
  return safeWriteJson(CUSTOM_TEMPLATES_KEY, filtered);
}

export function resetBuiltInTemplateOverride(templateId: string): void {
  const overrides = safeReadJson<Record<string, TemplateOverride>>(TEMPLATE_OVERRIDES_KEY, {});
  if (overrides[templateId]) {
    delete overrides[templateId];
    safeWriteJson(TEMPLATE_OVERRIDES_KEY, overrides);
  }
}

// ---------------- Persistent 20-Reference / 100-Template V3 Queue ----------------

const VARIANTS: TemplateVariantCode[] = ['T01', 'T02', 'T03', 'T04', 'T05'];

function createDefaultQueueState(
  fidelityMode: FidelityMode = 'ADAPTIVE',
  forceRegenerate = false
): NewsCardQueueState {
  const now = new Date().toISOString();
  const templates = buildAll100Templates(fidelityMode, forceRegenerate);
  const items: ReferenceQueueItem[] = REFERENCE_DESIGN_PROFILES.map((profile) => {
    const refTpls = templates.filter((t) => t.refCode === profile.refCode);
    const templateStatuses = {} as Record<TemplateVariantCode, QueueItemStatus>;
    let completed = 0;
    let failed = 0;
    let scoreSum = 0;
    let uniqSum = 0;
    for (const v of VARIANTS) {
      const match = refTpls.find((t) => t.variantCode === v);
      const editOk = Boolean(match?.fidelity.editability.passed);
      const uniqOk = match?.uniqueness ? match.uniqueness.passed : false;
      if (match && editOk && uniqOk) {
        templateStatuses[v] = 'completed';
        completed += 1;
      } else {
        templateStatuses[v] = 'failed';
        failed += 1;
      }
      scoreSum += match?.fidelity.overallScore || 0;
      uniqSum += match?.uniqueness?.averageUniqueness || 0;
    }
    return {
      refCode: profile.refCode,
      referenceId: profile.referenceId,
      title: profile.title,
      analysisStatus: failed === 0 ? 'completed' : 'failed',
      templateStatuses,
      completedCount: completed,
      failedCount: failed,
      retryCount: 0,
      lastError: failed > 0 ? 'One or more sibling designs need stronger structural differentiation.' : null,
      fidelityAverage: refTpls.length ? Math.round(scoreSum / refTpls.length) : 0,
      uniquenessAverage: refTpls.length ? Math.round(uniqSum / refTpls.length) : 0,
      updatedAt: now,
    };
  });

  return {
    version: V3_VERSION,
    fidelityMode,
    lastRunAt: now,
    items,
  };
}

export function loadQueueState(fidelityMode: FidelityMode = 'ADAPTIVE'): NewsCardQueueState {
  const saved = safeReadJson<NewsCardQueueState | null>(QUEUE_KEY, null);
  if (
    saved &&
    saved.version === V3_VERSION &&
    Array.isArray(saved.items) &&
    saved.items.length === 20
  ) {
    return saved;
  }
  const initial = createDefaultQueueState(fidelityMode);
  safeWriteJson(QUEUE_KEY, initial);
  return initial;
}

export function saveQueueState(state: NewsCardQueueState): void {
  safeWriteJson(QUEUE_KEY, state);
}

export function revalidateSingleReference(
  state: NewsCardQueueState,
  refCode: RefCode,
  fidelityMode: FidelityMode
): NewsCardQueueState {
  const profile = getReferenceProfileByCode(refCode);
  const now = new Date().toISOString();
  const refTpls = buildAll100Templates(fidelityMode).filter((t) => t.refCode === refCode);
  const templateStatuses = {} as Record<TemplateVariantCode, QueueItemStatus>;
  let completed = 0;
  let failed = 0;
  let scoreSum = 0;
  let uniqSum = 0;
  const errors: string[] = [];

  for (const v of VARIANTS) {
    const match = refTpls.find((t) => t.variantCode === v);
    const doc = match ? match.document : buildReconstructedDocument(profile, v);
    const report = validateTemplateFidelity(doc, profile, fidelityMode);
    const uniqOk = match?.uniqueness ? match.uniqueness.passed : false;
    scoreSum += report.overallScore;
    uniqSum += match?.uniqueness?.averageUniqueness || 0;
    if (report.editability.passed && uniqOk) {
      templateStatuses[v] = 'completed';
      completed += 1;
    } else {
      templateStatuses[v] = 'failed';
      failed += 1;
      errors.push(
        `${v}: ${!uniqOk ? 'Low sibling uniqueness' : report.issues[0] || 'Validation failed'}`
      );
    }
  }

  const next: NewsCardQueueState = {
    ...state,
    version: V3_VERSION,
    fidelityMode,
    lastRunAt: now,
    items: state.items.map((item) =>
      item.refCode === refCode
        ? {
            ...item,
            analysisStatus: failed === 0 ? 'completed' : 'failed',
            templateStatuses,
            completedCount: completed,
            failedCount: failed,
            retryCount: item.retryCount + 1,
            lastError: errors.length > 0 ? errors.join(' | ') : null,
            fidelityAverage: Math.round(scoreSum / VARIANTS.length),
            uniquenessAverage: Math.round(uniqSum / VARIANTS.length),
            updatedAt: now,
          }
        : item
    ),
  };
  saveQueueState(next);
  return next;
}

export function revalidateAllReferences(fidelityMode: FidelityMode): NewsCardQueueState {
  const fresh = createDefaultQueueState(fidelityMode);
  saveQueueState(fresh);
  return fresh;
}

export interface RegenerateSummary {
  totalTemplates: number;
  builtInCount: number;
  uniquePassing: number;
  averageUniqueness: number;
  preservedCustomCopies: number;
  preservedUserEdits: number;
  preservedFavorites: number;
}

/**
 * Safely regenerates all 100 built-in V3 unique designs while preserving:
 * - User favorites
 * - User custom duplicated templates
 * - User-modified built-in template overrides (never silently overwritten)
 */
export function regenerateUniqueDesigns(fidelityMode: FidelityMode = 'ADAPTIVE'): {
  templates: NewsCardTemplateRecord[];
  queue: NewsCardQueueState;
  summary: RegenerateSummary;
} {
  clearTemplateCache();
  const templates = loadMergedTemplates(fidelityMode, true);
  const queue = createDefaultQueueState(fidelityMode, false);
  saveQueueState(queue);

  const builtIns = templates.filter((t) => t.isBuiltIn && !t.tags.includes('news-v2'));
  const uniquePassing = builtIns.filter((t) => t.uniqueness?.passed).length;
  const averageUniqueness = builtIns.length
    ? Math.round(
        builtIns.reduce((sum, t) => sum + (t.uniqueness?.averageUniqueness || 0), 0) /
          builtIns.length
      )
    : 0;

  return {
    templates,
    queue,
    summary: {
      totalTemplates: templates.length,
      builtInCount: builtIns.length,
      uniquePassing,
      averageUniqueness,
      preservedCustomCopies: templates.filter((t) => !t.isBuiltIn).length,
      preservedUserEdits: builtIns.filter((t) => t.isUserModified).length,
      preservedFavorites: templates.filter((t) => t.isFavorite).length,
    },
  };
}

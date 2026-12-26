import type { PosterDocument } from '../../types/posterStudio.ts';
import type {
  FidelityMode,
  NewsCardTemplateRecord,
  RefCode,
  ReferenceDesignProfile,
  TemplateVariantCode,
} from '../../types/newsCardStudio.ts';
import { REFERENCE_DESIGN_PROFILES } from './referenceProfiles.ts';
import { validateTemplateFidelity } from './fidelityValidator.ts';
import {
  buildUniqueV3Document,
  DIRECTION_DESCRIPTIONS,
  V3_VERSION,
  VARIANT_LABELS_V3,
} from './uniqueTemplateGenerator.ts';
import {
  validateReferenceUniqueness,
  type SiblingEntry,
} from './designNoveltyEngine.ts';

export const VARIANT_LABELS: Record<TemplateVariantCode, string> = VARIANT_LABELS_V3;

const VARIANT_CODES: TemplateVariantCode[] = ['T01', 'T02', 'T03', 'T04', 'T05'];

export function buildReconstructedDocument(
  profile: ReferenceDesignProfile,
  variant: TemplateVariantCode
): PosterDocument {
  return buildUniqueV3Document(profile, variant).document;
}

const cachedByMode = new Map<FidelityMode, NewsCardTemplateRecord[]>();

/**
 * V3 UNIQUE DESIGN GENERATION ENGINE:
 * Generates EXACTLY 100 genuinely different editable templates:
 * 20 References (REF01..REF20) × 5 Distinct Design Directions (T01..T05).
 * Validates every sibling pair through the Design Novelty Engine.
 */
export function buildAll100Templates(
  mode: FidelityMode = 'ADAPTIVE',
  forceRegenerate = false
): NewsCardTemplateRecord[] {
  if (!forceRegenerate && cachedByMode.has(mode)) {
    return cachedByMode.get(mode)!;
  }

  const nowIso = new Date().toISOString();
  const list: NewsCardTemplateRecord[] = [];

  for (const profile of REFERENCE_DESIGN_PROFILES) {
    const generatedForRef = VARIANT_CODES.map((variant) => {
      const id = `NCST-${profile.refCode}-${variant}`;
      const res = buildUniqueV3Document(profile, variant);
      return { id, variant, ...res };
    });

    const siblings: SiblingEntry[] = generatedForRef.map((g) => ({
      id: g.id,
      variantCode: g.variant,
      designDirection: g.designDirection,
      archetypeId: g.archetypeId,
      document: g.document,
    }));

    const uniquenessMap = validateReferenceUniqueness(siblings);

    for (const item of generatedForRef) {
      const fidelity = validateTemplateFidelity(item.document, profile, mode);
      const uniqueness = uniquenessMap.get(item.id);
      list.push({
        id: item.id,
        refCode: profile.refCode,
        referenceId: profile.referenceId,
        variantCode: item.variant,
        variantLabel: VARIANT_LABELS_V3[item.variant],
        designDirection: item.designDirection,
        archetypeId: item.archetypeId,
        version: V3_VERSION,
        name: `${profile.title} — ${VARIANT_LABELS_V3[item.variant].replace(' Composition', '')}`,
        description: DIRECTION_DESCRIPTIONS[item.designDirection],
        category: profile.category,
        familyId: profile.familyId,
        width: profile.canvasWidth,
        height: profile.canvasHeight,
        aspectRatio: profile.aspectRatio,
        referenceImageUrl: profile.imageUrl,
        tags: [
          profile.refCode.toLowerCase(),
          item.variant.toLowerCase(),
          item.designDirection,
          item.archetypeId,
          profile.category,
          profile.familyId,
          profile.ratioLabel,
          'v3-unique',
        ],
        document: item.document,
        fidelity,
        uniqueness,
        isFavorite: item.variant === 'T01',
        isBuiltIn: true,
        isUserModified: false,
        saveStatus: 'saved',
        updatedAt: nowIso,
      });
    }
  }

  cachedByMode.set(mode, list);
  return list;
}

export function clearTemplateCache(): void {
  cachedByMode.clear();
}

export function getTemplatesByRefCode(refCode: RefCode): NewsCardTemplateRecord[] {
  return buildAll100Templates().filter((t) => t.refCode === refCode);
}

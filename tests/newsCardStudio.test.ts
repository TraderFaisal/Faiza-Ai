import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REFERENCE_DESIGN_PROFILES, getAllRefCodes } from '../src/services/newsCardStudio/referenceProfiles.ts';
import { buildAll100Templates } from '../src/services/newsCardStudio/templateFactory.ts';
import { validateTemplateFidelity } from '../src/services/newsCardStudio/fidelityValidator.ts';
import {
  compareSiblingDocuments,
  type SiblingEntry,
} from '../src/services/newsCardStudio/designNoveltyEngine.ts';
import {
  duplicateTemplateRecord,
  loadQueueState,
  regenerateUniqueDesigns,
  revalidateAllReferences,
  revalidateSingleReference,
  saveTemplateChanges,
  toggleTemplateFavorite,
} from '../src/services/newsCardStudio/templateStore.ts';

function stubLocalStorage() {
  const mem = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
    clear: () => mem.clear(),
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    get length() {
      return mem.size;
    },
  } as Storage;
}

test('all 20 reference profiles exist with valid on-disk images and exact aspect ratios', () => {
  assert.equal(REFERENCE_DESIGN_PROFILES.length, 20);
  const codes = getAllRefCodes();
  assert.equal(codes.length, 20);
  assert.equal(codes[0], 'REF01');
  assert.equal(codes[19], 'REF20');

  for (const profile of REFERENCE_DESIGN_PROFILES) {
    assert.ok(profile.imageUrl.startsWith('/assets/aistudio/'), `${profile.refCode} image path`);
    const diskPath = path.join(process.cwd(), 'public', profile.imageUrl.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(diskPath), `Missing image asset for ${profile.refCode}: ${diskPath}`);

    const origRatio = profile.originalWidth / profile.originalHeight;
    const canvasRatio = profile.canvasWidth / profile.canvasHeight;
    assert.ok(
      Math.abs(origRatio - canvasRatio) < 0.015,
      `${profile.refCode} canvas ratio (${canvasRatio.toFixed(4)}) drifted from original (${origRatio.toFixed(4)})`
    );
  }
});

test('V3 engine generates exactly 100 unique editable templates (20 refs x 5 distinct directions)', () => {
  const templates = buildAll100Templates('ADAPTIVE', true);
  assert.equal(templates.length, 100);

  const ids = new Set<string>();
  const countsByRef = new Map<string, number>();

  for (const tpl of templates) {
    assert.ok(!ids.has(tpl.id), `Duplicate template ID: ${tpl.id}`);
    ids.add(tpl.id);
    assert.match(tpl.id, /^NCST-REF(0[1-9]|1[0-9]|20)-T0[1-5]$/);
    assert.equal(tpl.version, 3);
    countsByRef.set(tpl.refCode, (countsByRef.get(tpl.refCode) || 0) + 1);

    // Every template must be genuinely editable & NEVER embed the flattened reference JPEG
    assert.equal(tpl.fidelity.editability.hasEditableText, true, `${tpl.id} lacks editable text`);
    assert.equal(tpl.fidelity.editability.notFlattenedReferenceBg, true, `${tpl.id} uses flattened reference bg`);
    assert.equal(tpl.fidelity.editability.noBakedTextOverlay, true, `${tpl.id} has baked text overlay`);
    assert.equal(tpl.fidelity.editability.passed, true, `${tpl.id} failed editability`);
  }

  assert.equal(countsByRef.size, 20);
  for (const [refCode, count] of countsByRef.entries()) {
    assert.equal(count, 5, `${refCode} should have 5 variants, got ${count}`);
  }
});

test('ALL 200 sibling pairs pass >=4/6 major structural design dimensions & unique backgrounds', () => {
  const templates = buildAll100Templates('ADAPTIVE', true);
  let pairsChecked = 0;
  let totalUniqueness = 0;
  let minDimsSeen = 6;
  let minScoreSeen = 100;
  const failures: string[] = [];

  for (const profile of REFERENCE_DESIGN_PROFILES) {
    const group = templates.filter((t) => t.refCode === profile.refCode);
    assert.equal(group.length, 5);

    // Distinct design directions & distinct archetypes & distinct background plates per ref!
    const dirs = new Set(group.map((t) => t.designDirection));
    const archetypes = new Set(group.map((t) => t.archetypeId));
    const bgPlates = new Set(group.map((t) => t.document.background.imageUrl));
    assert.equal(dirs.size, 5, `${profile.refCode} must have 5 distinct design directions`);
    assert.equal(archetypes.size, 5, `${profile.refCode} must have 5 distinct archetypes`);
    assert.equal(bgPlates.size, 5, `${profile.refCode} siblings must NOT share the same background artwork`);

    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a: SiblingEntry = {
          id: group[i].id,
          variantCode: group[i].variantCode,
          designDirection: group[i].designDirection,
          archetypeId: group[i].archetypeId,
          document: group[i].document,
        };
        const b: SiblingEntry = {
          id: group[j].id,
          variantCode: group[j].variantCode,
          designDirection: group[j].designDirection,
          archetypeId: group[j].archetypeId,
          document: group[j].document,
        };
        const cmp = compareSiblingDocuments(a, b);
        pairsChecked += 1;
        totalUniqueness += cmp.uniquenessScore;
        minDimsSeen = Math.min(minDimsSeen, cmp.changedDimensions);
        minScoreSeen = Math.min(minScoreSeen, cmp.uniquenessScore);
        if (!cmp.passed) {
          failures.push(`${a.id} vs ${b.id}: ${cmp.changedDimensions}/6 dims, ${cmp.uniquenessScore}%`);
        }
      }
    }
  }

  const avg = Math.round(totalUniqueness / pairsChecked);
  console.log(
    `V3 Uniqueness check: ${pairsChecked} sibling pairs | avg=${avg}% | min=${minScoreSeen}% | minChangedDims=${minDimsSeen}/6 | failures=${failures.length}`
  );
  assert.equal(pairsChecked, 200);
  assert.equal(failures.length, 0, `Too-similar sibling pairs: ${failures.slice(0, 8).join(' | ')}`);
});

test('novelty validator REJECTS text-only clones of the same template', () => {
  const templates = buildAll100Templates('ADAPTIVE');
  const t01 = templates[0];
  const cloneDoc = structuredClone(t01.document);
  // Modify ONLY text copy (should score ~0% unique and FAIL!)
  const textLayer = cloneDoc.layers.find((l) => l.type === 'text');
  if (textLayer && textLayer.type === 'text') {
    textLayer.segments = [{ id: 's1', text: 'সম্পূর্ণ ভিন্ন শিরোনাম কিন্তু একই ডিজাইন' }];
  }
  const cmp = compareSiblingDocuments(
    {
      id: t01.id,
      variantCode: 'T01',
      designDirection: t01.designDirection,
      archetypeId: t01.archetypeId,
      document: t01.document,
    },
    {
      id: 'CLONE-TEXT-ONLY',
      variantCode: 'T02',
      designDirection: t01.designDirection,
      archetypeId: t01.archetypeId,
      document: cloneDoc,
    }
  );
  assert.equal(cmp.passed, false, 'Text-only clone must be REJECTED by novelty validator');
  assert.equal(cmp.changedDimensions, 0, 'Text-only change must count as 0 changed design dimensions');
});

test('fidelity validator rejects flattened reference image backgrounds', () => {
  const profile = REFERENCE_DESIGN_PROFILES[0];
  const tpl = buildAll100Templates('ADAPTIVE').find((t) => t.refCode === profile.refCode)!;
  const badDoc = {
    ...tpl.document,
    background: {
      ...tpl.document.background,
      imageUrl: profile.imageUrl,
    },
  };
  const report = validateTemplateFidelity(badDoc, profile, 'ADAPTIVE');
  assert.equal(report.editability.notFlattenedReferenceBg, false);
  assert.equal(report.editability.noBakedTextOverlay, false);
  assert.equal(report.passed, false);
});

test('regenerateUniqueDesigns preserves favorites, custom copies, and user-modified built-ins', () => {
  stubLocalStorage();

  const initial = buildAll100Templates('ADAPTIVE');
  const target = initial.find((t) => t.id === 'NCST-REF03-T02')!;
  toggleTemplateFavorite('NCST-REF03-T02', true);
  duplicateTemplateRecord(initial[0]);
  saveTemplateChanges(target, { ...target.document, title: 'My Custom Edit' }, 'My Custom Edit');

  const regen = regenerateUniqueDesigns('ADAPTIVE');
  assert.equal(regen.summary.builtInCount, 100);
  assert.equal(regen.summary.uniquePassing, 100);
  assert.equal(regen.summary.preservedCustomCopies, 1);
  assert.equal(regen.summary.preservedUserEdits, 1);
  assert.equal(regen.summary.preservedFavorites, 1);

  const editedAfter = regen.templates.find((t) => t.id === 'NCST-REF03-T02')!;
  assert.equal(editedAfter.name, 'My Custom Edit');
  assert.equal(editedAfter.isUserModified, true);
  assert.equal(editedAfter.isFavorite, true);

  const q = loadQueueState('ADAPTIVE');
  assert.equal(q.version, 3);
  assert.equal(q.items.length, 20);
  assert.equal(q.items.reduce((s, i) => s + i.completedCount, 0), 100);

  const retried = revalidateSingleReference(q, 'REF04', 'ADAPTIVE');
  assert.equal(retried.items.find((i) => i.refCode === 'REF04')!.retryCount, 1);
  const all = revalidateAllReferences('ADAPTIVE');
  assert.equal(all.items.reduce((s, i) => s + i.completedCount, 0), 100);
});

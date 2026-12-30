import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDuplicateCaptions,
  loadAllCaptions,
  loadCategoryCaptions,
} from '../src/data/captionLibrary/index.ts';
import { CAPTION_CATEGORIES } from '../src/data/captionLibrary/categoriesMeta.ts';
import {
  filterAndRankCaptions,
  hasBengaliUnicode,
  parseNaturalCaptionQuery,
} from '../src/services/captionStudio/captionSearch.ts';
import {
  clearPendingCaptionHandoff,
  consumePendingCaptionHandoff,
  createCaptionHandoff,
  NEWS_CARD_STUDIO_HANDOFF_TARGETS,
  POSTER_STUDIO_HANDOFF_TARGETS,
  setPendingCaptionHandoff,
} from '../src/services/captionStudio/studioHandoff.ts';
import type { CaptionFilterState, CaptionStudioTarget } from '../src/types/captionStudio.ts';

const EMPTY_FILTERS: Omit<CaptionFilterState, 'query'> = {
  category: 'all',
  language: 'all',
  mood: 'all',
  length: 'all',
  style: 'all',
};

test('Caption library contains 2,500+ unique captions across 15 balanced categories', async () => {
  const all = await loadAllCaptions();
  assert.ok(all.length >= 2500, `Expected >= 2500 captions, got ${all.length}`);
  assert.equal(CAPTION_CATEGORIES.length, 15, 'Expected exactly 15 categories');

  const ids = new Set<string>();
  for (const item of all) {
    assert.ok(item.text.trim().length >= 8, `Caption too short: ${item.id}`);
    assert.ok(!ids.has(item.id), `Duplicate caption ID found: ${item.id}`);
    ids.add(item.id);
    assert.ok(!item.text.includes('\uFFFD'), `Replacement character in ${item.id}`);
    assert.ok(!item.text.includes('ş'), `Stray diacritic ş in ${item.id}: ${item.text}`);
  }

  const dupReport = detectDuplicateCaptions(all);
  assert.equal(dupReport.duplicateGroups.length, 0, `Found duplicate groups: ${JSON.stringify(dupReport.duplicateGroups.slice(0, 3))}`);
  assert.equal(dupReport.unique, all.length);

  for (const meta of CAPTION_CATEGORIES) {
    const items = await loadCategoryCaptions(meta.id);
    assert.equal(items.length, meta.sampleCount, `Category ${meta.id} count mismatch vs sampleCount`);
    assert.ok(items.length >= 150 && items.length <= 220, `Category ${meta.id} out of range: ${items.length}`);
  }
});

test('Language script integrity: Bangla has Bengali Unicode, Banglish does not', async () => {
  const all = await loadAllCaptions();
  const badBangla = all.filter((item) => item.language === 'Bangla' && !hasBengaliUnicode(item.text));
  const badBanglish = all.filter((item) => item.language === 'Banglish' && hasBengaliUnicode(item.text));
  assert.equal(badBangla.length, 0, `Bangla captions missing Bengali Unicode: ${badBangla.map((x) => x.id).join(', ')}`);
  assert.equal(badBanglish.length, 0, `Banglish captions containing Bengali Unicode: ${badBanglish.map((x) => x.id).join(', ')}`);
});

test('Safety guardrail: Islamic & Spiritual captions contain no unverified source citations', async () => {
  const islamic = await loadCategoryCaptions('islamic-spiritual');
  const forbiddenRef = /\b(surah|sura|sahih bukhari|sahih muslim|tirmidhi|abu dawud)\b|সূরা|মুসলিম শরিফ|বুখারি|আয়াত\s*\d|\(\d{1,3}:\d{1,3}\)/i;
  const flagged = islamic.filter((item) => forbiddenRef.test(item.text));
  assert.equal(flagged.length, 0, `Flagged unverified citation markers: ${flagged.map((x) => `${x.id}: ${x.text}`).join(' | ')}`);
});

test('Natural-language Bangla/English/Banglish search ranks matching categories at the top', async () => {
  const all = await loadAllCaptions();

  const cases: Array<{ query: string; expectedCategory: string }> = [
    { query: 'একটা গভীর romantic caption', expectedCategory: 'romantic-love' },
    { query: 'Islamic sabr caption', expectedCategory: 'islamic-spiritual' },
    { query: 'Attitude caption for Facebook', expectedCategory: 'attitude-savage' },
    { query: 'একটা classy flirty caption', expectedCategory: 'flirty-sensual' },
    { query: 'বৃষ্টির দিনের sad caption', expectedCategory: 'sad-emotional' },
  ];

  for (const tc of cases) {
    const parsed = parseNaturalCaptionQuery(tc.query);
    assert.ok(
      parsed.detectedCategories.includes(tc.expectedCategory as any),
      `Query "${tc.query}" did not detect expected category ${tc.expectedCategory}; got ${parsed.detectedCategories.join(', ')}`
    );
    const ranked = filterAndRankCaptions(all, { ...EMPTY_FILTERS, query: tc.query });
    assert.ok(ranked.length >= 10, `Query "${tc.query}" returned too few results: ${ranked.length}`);
    assert.equal(
      ranked[0].category,
      tc.expectedCategory,
      `Query "${tc.query}" top hit was ${ranked[0].category}, expected ${tc.expectedCategory}`
    );
  }
});

test('Studio handoff preserves payload across all Poster and News Studio targets', () => {
  const targets: Array<{
    target: CaptionStudioTarget;
    allowed: readonly CaptionStudioTarget[];
    text: string;
  }> = [
    { target: 'poster-text', allowed: POSTER_STUDIO_HANDOFF_TARGETS, text: 'নীরবতাই অনেক সময় সবচেয়ে গভীর উত্তর।' },
    { target: 'news-editor', allowed: NEWS_CARD_STUDIO_HANDOFF_TARGETS, text: 'Today deserves focus, courage, and quiet consistency.' },
    { target: 'news-poster-headline', allowed: NEWS_CARD_STUDIO_HANDOFF_TARGETS, text: 'শহরে নতুন ডিজিটাল উদ্যোগের যাত্রা শুরু' },
    { target: 'news-poster-subtitle', allowed: NEWS_CARD_STUDIO_HANDOFF_TARGETS, text: 'সংশ্লিষ্ট সূত্রের তথ্য অনুযায়ী বিস্তারিত প্রতিবেদন।' },
    { target: 'news-poster-caption', allowed: NEWS_CARD_STUDIO_HANDOFF_TARGETS, text: 'তথ্যসূত্র: FAIZA AI News Desk' },
  ];

  clearPendingCaptionHandoff();
  for (const entry of targets) {
    const created = createCaptionHandoff({
      target: entry.target,
      text: entry.text,
      language: hasBengaliUnicode(entry.text) ? 'Bangla' : 'English',
      category: 'life-philosophy',
      categoryLabel: 'Life & Philosophy',
    });
    setPendingCaptionHandoff(created);

    // Wrong studio target list must not consume it
    const wrongAllowed =
      entry.allowed === POSTER_STUDIO_HANDOFF_TARGETS
        ? NEWS_CARD_STUDIO_HANDOFF_TARGETS
        : POSTER_STUDIO_HANDOFF_TARGETS;
    assert.equal(consumePendingCaptionHandoff(wrongAllowed), null);

    // Matching studio target list consumes exact payload once
    const consumed = consumePendingCaptionHandoff(entry.allowed);
    assert.ok(consumed, `Expected handoff for ${entry.target}`);
    assert.equal(consumed.target, entry.target);
    assert.equal(consumed.text, entry.text);
    assert.equal(consumePendingCaptionHandoff(entry.allowed), null, 'Handoff must be consumed only once');
  }
});

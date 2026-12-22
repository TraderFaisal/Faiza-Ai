import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FAIZA_THEME_COLORS,
  THEME_COLOR_CATEGORIES,
  THEME_MOOD_PRESETS,
  buildThemeCssVars,
  getNextThemeColor,
  getRandomThemeColor,
  getThemeColorMeta,
} from '../src/constants/themes.ts';
import { CHAT_PROMPT_TEMPLATES } from '../src/utils/promptTemplates.ts';
import { filterMessagesByQuery, formatConversationMarkdown } from '../src/utils/chatMarkdown.ts';
import type { ChatMessage } from '../src/types/faiza.ts';

test('FAIZA_THEME_COLORS defines 18 distinct theme palettes with dark & light contrast hex values', () => {
  assert.equal(FAIZA_THEME_COLORS.length, 18);
  const ids = new Set(FAIZA_THEME_COLORS.map((t) => t.id));
  assert.equal(ids.size, 18);

  const validCategories = new Set(
    THEME_COLOR_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id)
  );

  for (const theme of FAIZA_THEME_COLORS) {
    assert.match(theme.primaryHex, /^#[0-9A-Fa-f]{6}$/);
    assert.match(theme.secondaryHex, /^#[0-9A-Fa-f]{6}$/);
    assert.match(theme.lightPrimaryHex, /^#[0-9A-Fa-f]{6}$/);
    assert.match(theme.lightSecondaryHex, /^#[0-9A-Fa-f]{6}$/);
    assert.notEqual(theme.lightPrimaryHex, theme.primaryHex);
    assert.match(theme.contrastText, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(validCategories.has(theme.category), `Invalid category for ${theme.id}`);
  }
});

test('THEME_MOOD_PRESETS and shuffle/cycle helpers reference valid themes', () => {
  const validIds = new Set(FAIZA_THEME_COLORS.map((t) => t.id));
  assert.ok(THEME_MOOD_PRESETS.length >= 4);
  for (const preset of THEME_MOOD_PRESETS) {
    assert.ok(validIds.has(preset.accentColor), `Invalid preset accentColor: ${preset.accentColor}`);
    assert.ok(preset.theme === 'dark' || preset.theme === 'light');
  }

  for (let i = 0; i < 12; i += 1) {
    const picked = getRandomThemeColor('violet');
    assert.notEqual(picked.id, 'violet');
    assert.ok(validIds.has(picked.id));
  }

  const next = getNextThemeColor(FAIZA_THEME_COLORS[FAIZA_THEME_COLORS.length - 1].id);
  assert.equal(next.id, FAIZA_THEME_COLORS[0].id);
});

test('buildThemeCssVars generates contrast-adaptive CSS variables for dark and light modes', () => {
  const emerald = getThemeColorMeta('emerald');
  const darkVars = buildThemeCssVars('emerald', 'dark');
  const lightVars = buildThemeCssVars('emerald', 'light');

  assert.equal(darkVars['--faiza-accent'], emerald.primaryHex);
  assert.equal(darkVars['--faiza-accent-text'], emerald.primaryHex);
  assert.equal(lightVars['--faiza-accent-text'], emerald.lightPrimaryHex);
  assert.equal(lightVars['--faiza-accent-2-text'], emerald.lightSecondaryHex);
  assert.ok(darkVars['--faiza-accent-gradient'].includes(emerald.primaryHex));
});

test('CHAT_PROMPT_TEMPLATES handles both empty drafts and populated drafts', () => {
  assert.ok(CHAT_PROMPT_TEMPLATES.length >= 5);
  for (const tpl of CHAT_PROMPT_TEMPLATES) {
    const emptyResult = tpl.apply('   ');
    const filledResult = tpl.apply('Check this draft');
    assert.ok(emptyResult.length > 5);
    assert.ok(filledResult.includes('Check this draft'));
  }
});

test('formatConversationMarkdown and filterMessagesByQuery work accurately', () => {
  const sampleMessages: ChatMessage[] = [
    {
      id: 'm1',
      conversationId: 'c1',
      role: 'user',
      content: 'How does TypeScript strict mode work?',
      createdAt: '2026-01-01T10:00:00.000Z',
    },
    {
      id: 'm2',
      conversationId: 'c1',
      role: 'assistant',
      content: 'Strict mode enables stricter type checking.',
      createdAt: '2026-01-01T10:00:05.000Z',
    },
  ];

  const md = formatConversationMarkdown(sampleMessages, 'TS Discussion');
  assert.ok(md.includes('# TS Discussion'));
  assert.ok(md.includes('### You'));
  assert.ok(md.includes('### FAIZA'));
  assert.ok(md.includes('Strict mode enables stricter type checking.'));

  assert.equal(filterMessagesByQuery(sampleMessages, '').length, 2);
  const filtered = filterMessagesByQuery(sampleMessages, 'typescript');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'm1');
});

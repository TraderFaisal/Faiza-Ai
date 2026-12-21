import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendHandyHistory,
  DEFAULT_HANDY_SETTINGS,
  formatHotkeyLabel,
  HANDY_HISTORY_LIMIT,
  loadHandyHistory,
  loadHandySettings,
  matchesHotkey,
  matchesHotkeyReleaseKey,
  normalizeHotkey,
  parseHotkeyEvent,
  saveHandyHistory,
  saveHandySettings,
  type HandyDictationEntry,
} from '../src/services/voice/handyDictation.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('hotkey normalization, parsing, and matching support modifiers, Space, and Fn keys', () => {
  assert.equal(normalizeHotkey('alt+space'), 'Alt+Space');
  assert.equal(normalizeHotkey('shift+ctrl+d'), 'Ctrl+Shift+D');
  assert.equal(formatHotkeyLabel('ctrl+shift+space'), 'Ctrl + Shift + Space');

  const altSpace = {
    key: ' ',
    code: 'Space',
    ctrlKey: false,
    altKey: true,
    shiftKey: false,
    metaKey: false,
  };
  assert.equal(parseHotkeyEvent(altSpace), 'Alt+Space');
  assert.equal(matchesHotkey(altSpace, 'Alt+Space'), true);
  assert.equal(matchesHotkey(altSpace, 'Ctrl+Shift+Space'), false);

  const bareLetter = {
    key: 'a',
    code: 'KeyA',
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
  };
  assert.equal(parseHotkeyEvent(bareLetter), null);

  const f8 = {
    key: 'F8',
    code: 'F8',
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
  };
  assert.equal(parseHotkeyEvent(f8), 'F8');
  assert.equal(matchesHotkey(f8, 'f8'), true);

  assert.equal(
    matchesHotkeyReleaseKey(
      { key: 'Alt', code: 'AltLeft', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
      'Alt+Space'
    ),
    true
  );
  assert.equal(
    matchesHotkeyReleaseKey(
      { key: ' ', code: 'Space', ctrlKey: false, altKey: true, shiftKey: false, metaKey: false },
      'Alt+Space'
    ),
    true
  );
});

test('handy dictation settings persist cleanly and fall back safely on invalid storage', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadHandySettings(storage), DEFAULT_HANDY_SETTINGS);
  assert.deepEqual(loadHandySettings(null), DEFAULT_HANDY_SETTINGS);

  const custom = {
    ...DEFAULT_HANDY_SETTINGS,
    mode: 'hold' as const,
    hotkey: 'Ctrl+Shift+Space',
    language: 'Banglish' as const,
    autoSendToChat: true,
  };
  saveHandySettings(custom, storage);
  assert.deepEqual(loadHandySettings(storage), custom);

  storage.setItem('faiza_handy_settings_v1', '{broken-json');
  assert.deepEqual(loadHandySettings(storage), DEFAULT_HANDY_SETTINGS);

  storage.setItem(
    'faiza_handy_settings_v1',
    JSON.stringify({ mode: 'invalid', language: 'Klingon', hotkey: '   ' })
  );
  const sanitized = loadHandySettings(storage);
  assert.equal(sanitized.mode, DEFAULT_HANDY_SETTINGS.mode);
  assert.equal(sanitized.language, DEFAULT_HANDY_SETTINGS.language);
  assert.equal(sanitized.hotkey, DEFAULT_HANDY_SETTINGS.hotkey);
});

test('handy dictation history trims whitespace, deduplicates IDs, and caps at HANDY_HISTORY_LIMIT', () => {
  const storage = createMemoryStorage();
  let history: HandyDictationEntry[] = [];

  for (let i = 0; i < HANDY_HISTORY_LIMIT + 5; i++) {
    history = appendHandyHistory(history, {
      id: `entry-${i}`,
      text: `  Transcript ${i}  `,
      language: 'Bangla',
      mode: i % 2 === 0 ? 'toggle' : 'hold',
      durationSec: 2.6,
      createdAt: new Date(1700000000000 + i * 1000).toISOString(),
      inserted: true,
      copied: true,
    });
  }

  assert.equal(history.length, HANDY_HISTORY_LIMIT);
  assert.equal(history[0].text, `Transcript ${HANDY_HISTORY_LIMIT + 4}`);
  assert.equal(history[0].durationSec, 3);

  // Empty text is ignored
  const afterEmpty = appendHandyHistory(history, {
    id: 'empty',
    text: '   ',
    language: 'Auto',
    mode: 'toggle',
    durationSec: 0,
    createdAt: new Date().toISOString(),
    inserted: false,
    copied: false,
  });
  assert.equal(afterEmpty.length, HANDY_HISTORY_LIMIT);

  saveHandyHistory(history, storage);
  const loaded = loadHandyHistory(storage);
  assert.equal(loaded.length, HANDY_HISTORY_LIMIT);
  assert.equal(loaded[0].id, `entry-${HANDY_HISTORY_LIMIT + 4}`);
});

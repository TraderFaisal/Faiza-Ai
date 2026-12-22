import assert from 'node:assert/strict';
import test from 'node:test';
import {
  looksLikeDeviceControlCommand,
  parseYouTubeCommand,
} from '../src/services/automation/TaskPlanner.ts';
import {
  isYouTubePlayerActive,
  pickBestYouTubeVideoElement,
  pickYouTubeSearchSuggestion,
  pickYouTubeSearchTrigger,
} from '../src/services/automation/youtubeAutomation.ts';
import type { AccessibilityNodeItem, ScreenSnapshot } from '../src/services/automation/types.ts';

function makeNode(
  overrides: Partial<AccessibilityNodeItem> & {
    nodePath: string;
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
  }
): AccessibilityNodeItem {
  const left = overrides.left ?? 24;
  const right = overrides.right ?? 1056;
  const top = overrides.top ?? 400;
  const bottom = overrides.bottom ?? 700;
  return {
    nodePath: overrides.nodePath,
    text: overrides.text ?? '',
    contentDescription: overrides.contentDescription ?? '',
    viewId: overrides.viewId ?? '',
    className: overrides.className ?? 'android.view.ViewGroup',
    packageName: overrides.packageName ?? 'com.google.android.youtube',
    clickable: overrides.clickable ?? true,
    editable: overrides.editable ?? false,
    scrollable: overrides.scrollable ?? false,
    checked: overrides.checked ?? false,
    focused: overrides.focused ?? false,
    enabled: overrides.enabled ?? true,
    selected: overrides.selected ?? false,
    bounds: overrides.bounds ?? {
      left,
      top,
      right,
      bottom,
      centerX: Math.round((left + right) / 2),
      centerY: Math.round((top + bottom) / 2),
    },
  };
}

function makeSnapshot(elements: AccessibilityNodeItem[]): ScreenSnapshot {
  return {
    packageName: 'com.google.android.youtube',
    appName: 'YouTube',
    windowTitle: 'YouTube',
    generation: 5,
    screenWidth: 1080,
    screenHeight: 2400,
    elementCount: elements.length,
    elements,
  };
}

test('looksLikeDeviceControlCommand matches English, Banglish, and Bangla YouTube search/play commands', () => {
  const positives = [
    'Open YouTube and search Shape of You then play video',
    'Play Shape of You on YouTube',
    'Search trading tutorials on YouTube and play the first video',
    'YouTube khule arijit singh gaan search kore chalao',
    'youtube e lo-fi music search koro',
    'ইউটিউব খুলে বাংলা গান সার্চ করে চালাও',
    'ইউটিউবে কুরআন তেলাওয়াত চালাও',
  ];
  for (const cmd of positives) {
    assert.equal(looksLikeDeviceControlCommand(cmd), true, `Expected true for: ${cmd}`);
  }
});

test('parseYouTubeCommand extracts clean search query and autoPlay flag', () => {
  assert.equal(parseYouTubeCommand('Open YouTube'), null);
  assert.equal(parseYouTubeCommand('youtube kholo'), null);

  assert.deepEqual(
    parseYouTubeCommand('Open YouTube and search Shape of You then play video'),
    { query: 'Shape of You', autoPlay: true }
  );
  assert.deepEqual(
    parseYouTubeCommand('Open YouTube and search for trading tutorials'),
    { query: 'trading tutorials', autoPlay: false }
  );
  assert.deepEqual(
    parseYouTubeCommand('Play Arijit Singh songs on YouTube'),
    { query: 'Arijit Singh songs', autoPlay: true }
  );
  assert.deepEqual(
    parseYouTubeCommand('YouTube khule bangla gaan search kore chalao'),
    { query: 'bangla gaan', autoPlay: true }
  );
  assert.deepEqual(
    parseYouTubeCommand('ইউটিউব খুলে বাংলা গান সার্চ করে চালাও'),
    { query: 'বাংলা গান', autoPlay: true }
  );
  assert.deepEqual(
    parseYouTubeCommand('Hey FAIZA, search lo-fi beats on YouTube'),
    { query: 'lo-fi beats', autoPlay: false }
  );
});

test('pickYouTubeSearchTrigger selects toolbar Search button and skips Voice Search', () => {
  const snap = makeSnapshot([
    makeNode({
      nodePath: '0.1',
      contentDescription: 'Voice search',
      left: 880,
      right: 1020,
      top: 80,
      bottom: 180,
    }),
    makeNode({
      nodePath: '0.2',
      contentDescription: 'Search',
      viewId: 'com.google.android.youtube:id/menu_search',
      left: 740,
      right: 870,
      top: 80,
      bottom: 180,
    }),
  ]);
  const trigger = pickYouTubeSearchTrigger(snap);
  assert.equal(trigger?.nodePath, '0.2');
});

test('pickYouTubeSearchSuggestion ignores editable input box and picks suggestion row', () => {
  const snap = makeSnapshot([
    makeNode({
      nodePath: '0.1',
      text: 'shape of you',
      editable: true,
      top: 90,
      bottom: 200,
    }),
    makeNode({
      nodePath: '0.2',
      text: 'shape of you',
      viewId: 'com.google.android.youtube:id/search_query',
      top: 260,
      bottom: 360,
    }),
    makeNode({
      nodePath: '0.3',
      text: 'shape of you lyrics',
      top: 380,
      bottom: 480,
    }),
  ]);
  const suggestion = pickYouTubeSearchSuggestion(snap, 'shape of you');
  assert.equal(suggestion?.nodePath, '0.2');
});

test('pickBestYouTubeVideoElement clicks matching video card and skips header, chips, ads, nav, and excluded nodes', () => {
  const snap = makeSnapshot([
    makeNode({
      nodePath: '0.header',
      text: 'shape of you',
      top: 80,
      bottom: 190,
    }),
    makeNode({
      nodePath: '0.chip',
      text: 'All',
      top: 210,
      bottom: 290,
      left: 20,
      right: 180,
    }),
    makeNode({
      nodePath: '0.ad',
      contentDescription: 'Sponsored · Visit advertiser · Shape of You Merch',
      top: 320,
      bottom: 620,
    }),
    makeNode({
      nodePath: '0.video1',
      contentDescription: 'Ed Sheeran - Shape of You (Official Music Video) - 4 minutes, 23 seconds - 6B views - 8 years ago - play video',
      top: 660,
      bottom: 1220,
    }),
    makeNode({
      nodePath: '0.video2',
      contentDescription: 'Shape of You Acoustic Cover - 3 minutes, 40 seconds - 2M views - 5 years ago - play video',
      top: 1260,
      bottom: 1820,
    }),
    makeNode({
      nodePath: '0.nav',
      contentDescription: 'Home',
      top: 2220,
      bottom: 2380,
    }),
  ]);

  const first = pickBestYouTubeVideoElement(snap, 'Shape of You');
  assert.equal(first?.nodePath, '0.video1');

  const second = pickBestYouTubeVideoElement(snap, 'Shape of You', new Set(['0.video1']));
  assert.equal(second?.nodePath, '0.video2');
});

test('isYouTubePlayerActive distinguishes watch player screen from search results', () => {
  const resultsSnap = makeSnapshot([
    makeNode({
      nodePath: '0.v1',
      contentDescription: 'Lo-fi beats live - 12K watching - play video',
      top: 500,
      bottom: 1100,
    }),
  ]);
  assert.equal(isYouTubePlayerActive(resultsSnap), false);

  const playerSnap = makeSnapshot([
    makeNode({
      nodePath: '0.p1',
      viewId: 'com.google.android.youtube:id/player_view',
      top: 100,
      bottom: 700,
    }),
    makeNode({
      nodePath: '0.p2',
      contentDescription: 'Pause video',
      top: 350,
      bottom: 450,
    }),
  ]);
  assert.equal(isYouTubePlayerActive(playerSnap), true);
});

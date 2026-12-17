import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACHIEVEMENT_CATALOG,
  ALL_ARCADE_GAME_IDS,
  MULTIPLAYER_GAME_IDS,
  calculateLevelFromXp,
  getDailyChallengesForDate,
  getDhakaDateString,
  getMsUntilDhakaMidnight,
  getPreviousDhakaDateString,
  validateArcadeSubmission,
} from '../src/services/gaming/arcadeDefinitions.ts';
import {
  createInitialMatchState,
  isMultiplayerGameId,
  stepMultiplayerSimulation,
  stripWireMatchState,
  type PlayerInputState,
} from '../src/services/gaming/multiplayerServer.ts';
import { detectNokiaGameCommand } from '../src/utils/nokiaGameCommands.ts';

const IDLE_INPUT: PlayerInputState = {
  UP: false,
  DOWN: false,
  LEFT: false,
  RIGHT: false,
  ACTION: false,
  SECONDARY: false,
};

test('Arcade voice commands cover Gaming Companion and all 7 sections', () => {
  assert.deepEqual(detectNokiaGameCommand('Faiza, give me a gaming tip.'), {
    action: 'companion',
    companionCommand: 'tip',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, how is my score?'), {
    action: 'companion',
    companionCommand: 'score_check',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, help me win.'), {
    action: 'companion',
    companionCommand: 'help_win',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, explain this game.'), {
    action: 'companion',
    companionCommand: 'explain',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, stop commentary.'), {
    action: 'companion',
    companionCommand: 'stop_commentary',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, resume commentary.'), {
    action: 'companion',
    companionCommand: 'resume_commentary',
  });

  assert.deepEqual(detectNokiaGameCommand('Faiza, open leaderboard'), {
    action: 'open_section',
    sectionTab: 'leaderboard',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, start multiplayer mode'), {
    action: 'open_section',
    sectionTab: 'multiplayer',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, show my achievements'), {
    action: 'open_section',
    sectionTab: 'achievements',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, open daily challenges'), {
    action: 'open_section',
    sectionTab: 'daily',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, open gaming profile'), {
    action: 'open_section',
    sectionTab: 'profile',
  });
  assert.deepEqual(detectNokiaGameCommand('Faiza, open gaming companion'), {
    action: 'open_section',
    sectionTab: 'companion',
  });
});

test('Anti-cheat submission validation enforces rate ceilings and sanity bounds', () => {
  const valid = validateArcadeSubmission({
    gameId: 'snake',
    score: 260,
    durationSec: 45,
    difficulty: 'normal',
    won: false,
    levelsCleared: 0,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitizedScore, 260);

  const negative = validateArcadeSubmission({
    gameId: 'snake',
    score: -50,
    durationSec: 30,
    difficulty: 'normal',
    won: false,
    levelsCleared: 0,
  });
  assert.equal(negative.valid, false);

  const spike = validateArcadeSubmission({
    gameId: 'snake',
    score: 5000,
    durationSec: 3,
    difficulty: 'normal',
    won: true,
    levelsCleared: 1,
  });
  assert.equal(spike.valid, false);

  const insaneMax = validateArcadeSubmission({
    gameId: 'tetris',
    score: 9999999,
    durationSec: 3000,
    difficulty: 'hard',
    won: true,
    levelsCleared: 20,
  });
  assert.equal(insaneMax.valid, false);
});

test('Achievement catalog covers all 4 tiers cleanly with unique keys', () => {
  assert.equal(ACHIEVEMENT_CATALOG.length, 24);
  const keys = new Set(ACHIEVEMENT_CATALOG.map((a) => a.key));
  assert.equal(keys.size, ACHIEVEMENT_CATALOG.length);

  for (const tier of ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'SPECIAL'] as const) {
    assert.ok(ACHIEVEMENT_CATALOG.some((a) => a.category === tier));
  }

  const collector = ACHIEVEMENT_CATALOG.find((a) => a.key === 'achievement_collector');
  assert.ok(collector && collector.target < ACHIEVEMENT_CATALOG.length);
  assert.equal(ALL_ARCADE_GAME_IDS.length, 9);
});

test('Daily Challenge Asia/Dhaka UTC+6 rotation and level curve work accurately', () => {
  // 2026-06-15T18:30:00Z is 2026-06-16 00:30 UTC+6 in Asia/Dhaka
  const utcEvening = new Date('2026-06-15T18:30:00.000Z');
  const dhakaDate = getDhakaDateString(utcEvening);
  assert.equal(dhakaDate, '2026-06-16');
  assert.equal(getPreviousDhakaDateString(dhakaDate), '2026-06-15');

  const msLeft = getMsUntilDhakaMidnight(utcEvening);
  assert.ok(msLeft > 23 * 3600 * 1000 && msLeft <= 24 * 3600 * 1000);

  const missions = getDailyChallengesForDate(dhakaDate);
  assert.equal(missions.length, 3);
  assert.deepEqual(missions, getDailyChallengesForDate(dhakaDate));

  const lvl1 = calculateLevelFromXp(0);
  assert.equal(lvl1.level, 1);
  const lvl5 = calculateLevelFromXp(1400);
  assert.ok(lvl5.level >= 5);
});

test('Authoritative multiplayer simulation advances cleanly across all 4 MP games', () => {
  assert.equal(MULTIPLAYER_GAME_IDS.length, 4);
  assert.equal(isMultiplayerGameId('ping-pong'), true);
  assert.equal(isMultiplayerGameId('tetris'), false);

  for (const gameId of MULTIPLAYER_GAME_IDS) {
    let state = createInitialMatchState(gameId);
    assert.equal(state.gameId, gameId);
    assert.equal(state.finished, false);

    for (let i = 0; i < 45; i++) {
      state = stepMultiplayerSimulation(
        state,
        { ...IDLE_INPUT, UP: i % 2 === 0, RIGHT: i % 3 === 0 },
        { ...IDLE_INPUT, DOWN: i % 2 === 1, LEFT: i % 4 === 0 },
        33
      );
    }

    assert.ok(state.tick === 45);
    assert.ok(state.elapsedSec > 1);

    const stripped = stripWireMatchState(state);
    assert.equal(stripped.gameId, gameId);
    assert.equal(stripped.tick, state.tick);
    assert.equal('_pongVx' in stripped, false);
    assert.equal('_pongVy' in stripped, false);
    assert.equal('_ballVx' in stripped, false);
    assert.equal('_ballVy' in stripped, false);
    assert.equal('_p1NextDir' in stripped, false);
    assert.equal('_p2NextDir' in stripped, false);
  }
});

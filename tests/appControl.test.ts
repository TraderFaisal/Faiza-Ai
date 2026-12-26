import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  UNIVERSAL_FEATURE_REGISTRY,
  getFeatureById,
} from '../src/services/appControl/featureRegistry.ts';
import {
  UNIVERSAL_SETTINGS_REGISTRY,
  getSettingById,
  validateSettingValue,
} from '../src/services/appControl/settingsRegistry.ts';
import { parseAppControlCommand } from '../src/services/appControl/commandParser.ts';
import {
  executeParsedAppControlCommand,
  pushNavigationHistory,
  type AppControlHandlers,
} from '../src/services/appControl/actionExecutor.ts';
import type {
  AppControlContextState,
  ModalTargetId,
  SensitiveActionId,
  SettingsTabId,
} from '../src/types/appControl.ts';
import type { AppPage, AvatarVisualMode, UserPreferences } from '../src/types/faiza.ts';

function createInitialContext(): AppControlContextState {
  return {
    currentPage: 'hud',
    currentSettingsTab: null,
    lastActiveFeatureId: 'hud',
    lastActiveSettingId: null,
    history: [{ page: 'hud', label: 'Home HUD', timestamp: 1 }],
    historyIndex: 0,
  };
}

function createMockHandlers(overrides: Partial<AppControlHandlers> = {}) {
  const calls: {
    pages: AppPage[];
    avatars: AvatarVisualMode[];
    settingsNav: Array<{ tab: SettingsTabId; anchor?: string | null }>;
    prefPatches: Array<Partial<UserPreferences>>;
    providers: string[];
    modals: ModalTargetId[];
    sensitive: SensitiveActionId[];
  } = {
    pages: [],
    avatars: [],
    settingsNav: [],
    prefPatches: [],
    providers: [],
    modals: [],
    sensitive: [],
  };

  const prefs: Partial<UserPreferences> = {
    theme: 'dark',
    accentColor: 'violet',
    voiceSpeed: '0.96',
    voiceVolume: '0.80',
    reducedMotion: false,
    quietMode: false,
    language: 'Auto',
    model: 'gemini-3.5-flash-lite',
    ...overrides.preferences,
  };

  const handlers: AppControlHandlers = {
    preferences: prefs,
    featureFlags: {
      companionBehaviors: true,
      islamicMode: true,
      businessmanMode: true,
      screenVision: true,
      gmailIntegration: true,
      floatingCompanion: true,
      ...overrides.featureFlags,
    },
    isAdminUser: overrides.isAdminUser ?? true,
    isVerifiedFounder: overrides.isVerifiedFounder ?? true,
    setActivePage: overrides.setActivePage ?? ((p) => calls.pages.push(p)),
    setAvatarMode: overrides.setAvatarMode ?? ((m) => calls.avatars.push(m)),
    openSettingsTarget:
      overrides.openSettingsTarget ?? ((tab, anchor) => calls.settingsNav.push({ tab, anchor })),
    updatePreferences:
      overrides.updatePreferences ??
      (async (patch) => {
        Object.assign(prefs, patch);
        calls.prefPatches.push(patch);
      }),
    switchDefaultAiProvider:
      overrides.switchDefaultAiProvider ??
      (async (id) => {
        calls.providers.push(id);
      }),
    openModalTarget: overrides.openModalTarget ?? ((m) => calls.modals.push(m)),
    executeSensitiveAction:
      overrides.executeSensitiveAction ??
      (async (id) => {
        calls.sensitive.push(id);
        return { ok: true, message: `Executed ${id}` };
      }),
  };

  return { handlers, calls, prefs };
}

describe('FAIZA Universal App Control & Intelligent Navigation System', () => {
  it('registers all 26 real AppPages with English, Bengali, and Banglish metadata', () => {
    const expectedPages: AppPage[] = [
      'hud', 'ultron', 'doctor', 'research', 'skydive', 'agents', 'companion',
      'islamic', 'business', 'savage', 'nokia-games', 'retro-sms', 'poster-studio',
      'tools', 'browser', 'vision', 'device', 'mobile-control', 'designlab',
      'tasks', 'memory', 'personality', 'billing', 'userpanel', 'settings', 'admin',
    ];
    for (const page of expectedPages) {
      const entry = UNIVERSAL_FEATURE_REGISTRY.find(
        (f) =>
          (f.navigationMethod === 'setActivePage' || f.navigationMethod === 'activateMode') &&
          f.target === page
      );
      assert.ok(entry, `Missing registered page: ${page}`);
      assert.ok(entry.englishName.length > 0);
      assert.ok(entry.bengaliName.length > 0);
      assert.ok(entry.banglishAliases.length > 0);
    }
    assert.ok(UNIVERSAL_SETTINGS_REGISTRY.length >= 20);
  });

  it('executes English navigation commands accurately', async () => {
    const { handlers, calls } = createMockHandlers();
    let ctx = createInitialContext();

    const commands: Array<[string, AppPage]> = [
      ['Hey FAIZA, open Poster Studio.', 'poster-studio'],
      ['Go to Trading Vision.', 'vision'],
      ['Open Brain Memory.', 'memory'],
      ['Switch to Girlfriend Mode.', 'companion'],
      ['Open Doctor FAIZA.', 'doctor'],
      ['FAIZA, open your Settings.', 'settings'],
    ];

    for (const [text, expectedPage] of commands) {
      const parsed = parseAppControlCommand(text, ctx);
      assert.equal(parsed.matched, true, `Should match "${text}"`);
      const res = await executeParsedAppControlCommand(parsed, ctx, handlers);
      assert.equal(res.status, 'success', `Should succeed for "${text}"`);
      ctx = res.nextContext;
      assert.equal(ctx.currentPage, expectedPage, `Expected page ${expectedPage} for "${text}"`);
    }

    assert.ok(calls.avatars.includes('girlfriend'));
    assert.ok(calls.avatars.includes('doctor'));
  });

  it('understands Bengali and Banglish navigation and settings commands', async () => {
    const { handlers, calls } = createMockHandlers();
    let ctx = createInitialContext();

    // Banglish nav
    const p1 = parseAppControlCommand('Hey FAIZA, amar poster studio te niye jao.', ctx);
    assert.equal(p1.matched, true);
    assert.equal(p1.targetFeatureId, 'poster_studio');
    const r1 = await executeParsedAppControlCommand(p1, ctx, handlers);
    assert.equal(r1.status, 'success');
    assert.match(r1.message, /ঠিক আছে/);
    ctx = r1.nextContext;

    // Banglish theme color change
    const p2 = parseAppControlCommand('FAIZA, theme green kore dao.', ctx);
    assert.equal(p2.matched, true);
    assert.equal(p2.settingId, 'accent_color');
    assert.equal(p2.value, 'emerald');
    const r2 = await executeParsedAppControlCommand(p2, ctx, handlers);
    assert.equal(r2.status, 'success');
    assert.deepEqual(calls.prefPatches[0], { accentColor: 'emerald' });
    ctx = r2.nextContext;

    // Bengali navigation
    const p3 = parseAppControlCommand('ভয়েস সেটিংস খোলো', ctx);
    assert.equal(p3.matched, true);
    const r3 = await executeParsedAppControlCommand(p3, ctx, handlers);
    assert.equal(r3.status, 'success');
    assert.equal(calls.settingsNav[0].tab, 'VOICE');
    ctx = r3.nextContext;

    // Bengali back navigation
    const p4 = parseAppControlCommand('পিছনে যাও', ctx);
    assert.equal(p4.intent, 'navigate_back');
    const r4 = await executeParsedAppControlCommand(p4, ctx, handlers);
    assert.equal(r4.status, 'success');
    assert.equal(r4.nextContext.currentPage, 'poster-studio');
  });

  it('updates real settings and switches default AI provider to DeepSeek', async () => {
    const { handlers, calls } = createMockHandlers();
    let ctx = createInitialContext();

    // AI provider switch
    const pProvider = parseAppControlCommand('Change my AI model to DeepSeek.', ctx);
    assert.equal(pProvider.intent, 'switch_ai_provider');
    assert.equal(pProvider.providerId, 'deepseek');
    const rProvider = await executeParsedAppControlCommand(pProvider, ctx, handlers);
    assert.equal(rProvider.status, 'success');
    assert.deepEqual(calls.providers, ['deepseek']);
    ctx = rProvider.nextContext;

    // Disable background animation (reducedMotion = true!)
    const pAnim = parseAppControlCommand('Disable background animation.', ctx);
    assert.equal(pAnim.settingId, 'reduced_motion');
    assert.equal(pAnim.value, true);
    const rAnim = await executeParsedAppControlCommand(pAnim, ctx, handlers);
    assert.equal(rAnim.status, 'success');
    assert.equal(handlers.preferences.reducedMotion, true);
    ctx = rAnim.nextContext;

    // Increase voice speed
    const pSpeed = parseAppControlCommand('Increase voice speed.', ctx);
    assert.equal(pSpeed.intent, 'adjust_setting');
    assert.equal(pSpeed.settingId, 'voice_speed');
    const rSpeed = await executeParsedAppControlCommand(pSpeed, ctx, handlers);
    assert.equal(rSpeed.status, 'success');
    assert.ok(Number(handlers.preferences.voiceSpeed) > 0.96);
    ctx = rSpeed.nextContext;

    // Invalid value rejected cleanly
    const speedDef = getSettingById('voice_speed')!;
    assert.equal(validateSettingValue(speedDef, 'not-a-number').valid, false);
    const accentDef = getSettingById('accent_color')!;
    assert.equal(validateSettingValue(accentDef, 'invisible-rainbow').valid, false);
  });

  it('reports failure honestly if settings persistence throws', async () => {
    const { handlers } = createMockHandlers({
      updatePreferences: async () => {
        throw new Error('Database connection lost');
      },
    });
    const parsed = parseAppControlCommand('FAIZA, theme green kore dao', createInitialContext());
    const res = await executeParsedAppControlCommand(parsed, createInitialContext(), handlers);
    assert.equal(res.status, 'error');
    assert.match(res.message, /Database connection lost/);
  });

  it('supports deep-linked nested settings navigation and history back/forward/home', async () => {
    const { handlers, calls } = createMockHandlers();
    let ctx = createInitialContext();

    // Nested deep link
    const pDeep = parseAppControlCommand('Open Settings > Voice > Voice Speed.', ctx);
    assert.equal(pDeep.matched, true);
    const rDeep = await executeParsedAppControlCommand(pDeep, ctx, handlers);
    assert.equal(rDeep.status, 'success');
    assert.deepEqual(calls.settingsNav[0], { tab: 'VOICE', anchor: 'settings-voice-speed' });
    ctx = rDeep.nextContext;

    // Show all AI provider settings
    const pProv = parseAppControlCommand('Show me all AI provider settings.', ctx);
    assert.equal(pProv.matched, true);
    const rProv = await executeParsedAppControlCommand(pProv, ctx, handlers);
    assert.equal(rProv.status, 'success');
    assert.deepEqual(calls.settingsNav[1], { tab: 'AI_MODEL', anchor: 'settings-ai-providers' });
    ctx = rProv.nextContext;

    // Back
    const rBack = await executeParsedAppControlCommand(
      parseAppControlCommand('Return to the previous page.', ctx),
      ctx,
      handlers
    );
    assert.equal(rBack.status, 'success');
    assert.deepEqual(calls.settingsNav[2], { tab: 'VOICE', anchor: 'settings-voice-speed' });
    ctx = rBack.nextContext;

    // Forward
    const rFwd = await executeParsedAppControlCommand(
      parseAppControlCommand('Go forward', ctx),
      ctx,
      handlers
    );
    assert.equal(rFwd.status, 'success');
    assert.deepEqual(calls.settingsNav[3], { tab: 'AI_MODEL', anchor: 'settings-ai-providers' });
    ctx = rFwd.nextContext;

    // Home
    const rHome = await executeParsedAppControlCommand(
      parseAppControlCommand('Go back to Home.', ctx),
      ctx,
      handlers
    );
    assert.equal(rHome.status, 'success');
    assert.equal(rHome.nextContext.currentPage, 'hud');

    // Back with empty history
    const rEmpty = await executeParsedAppControlCommand(
      parseAppControlCommand('go back', createInitialContext()),
      createInitialContext(),
      handlers
    );
    assert.equal(rEmpty.status, 'error');
  });

  it('handles context-aware follow-up commands accurately and clarifies when missing context', async () => {
    const { handlers } = createMockHandlers();
    let ctx = createInitialContext();

    // Without context -> ask clarification instead of guessing
    const pNoCtx = parseAppControlCommand('Increase it.', ctx);
    assert.equal(pNoCtx.intent, 'clarify');

    // Deep-link into Voice Speed sets lastActiveSettingId = 'voice_speed'
    const rDeep = await executeParsedAppControlCommand(
      parseAppControlCommand('Open Settings > Voice > Voice Speed', ctx),
      ctx,
      handlers
    );
    ctx = rDeep.nextContext;
    assert.equal(ctx.lastActiveSettingId, 'voice_speed');

    const prevSpeed = Number(handlers.preferences.voiceSpeed);
    const rInc = await executeParsedAppControlCommand(
      parseAppControlCommand('Increase it.', ctx),
      ctx,
      handlers
    );
    assert.equal(rInc.status, 'success');
    assert.ok(Number(handlers.preferences.voiceSpeed) > prevSpeed);

    // Boolean context: "Turn it off" after disabling animation
    const rAnim = await executeParsedAppControlCommand(
      parseAppControlCommand('Disable background animation', ctx),
      ctx,
      handlers
    );
    ctx = rAnim.nextContext;
    assert.equal(ctx.lastActiveSettingId, 'reduced_motion');
    const rOff = await executeParsedAppControlCommand(
      parseAppControlCommand('Turn it off', ctx),
      ctx,
      handlers
    );
    assert.equal(rOff.status, 'success');
  });

  it('blocks unauthorized or paused features honestly and never invents Photo Studio route', async () => {
    const { handlers } = createMockHandlers({
      isAdminUser: false,
      isVerifiedFounder: false,
      featureFlags: { screenVision: false },
    });
    const ctx = createInitialContext();

    // Admin blocked
    const rAdmin = await executeParsedAppControlCommand(
      parseAppControlCommand('Open Admin Panel', ctx),
      ctx,
      handlers
    );
    assert.equal(rAdmin.status, 'error');
    assert.match(rAdmin.message, /administrator/i);

    // Paused feature blocked
    const rVision = await executeParsedAppControlCommand(
      parseAppControlCommand('Open Screen Vision', ctx),
      ctx,
      handlers
    );
    assert.equal(rVision.status, 'error');
    assert.match(rVision.message, /paused/i);

    // Photo Studio honestly clarifies Poster Studio alternative
    const pPhoto = parseAppControlCommand('Take me to Photo Studio.', ctx);
    assert.equal(pPhoto.intent, 'clarify');
    assert.equal(pPhoto.clarificationOptions?.[0]?.featureId, 'poster_studio');
    assert.equal(getFeatureById('photo_studio_alias')?.availability, 'not_implemented');
  });

  it('enforces confirmation before sensitive actions and ignores informational questions', async () => {
    const { handlers, calls } = createMockHandlers();
    const ctx = createInitialContext();

    // Informational questions MUST fall through to normal AI chat
    assert.equal(parseAppControlCommand('What is DeepSeek?', ctx).matched, false);
    assert.equal(parseAppControlCommand('How does Poster Studio work?', ctx).matched, false);
    assert.equal(parseAppControlCommand('Explain trading strategy?', ctx).matched, false);

    // Ambiguous commands ask clarification
    assert.equal(parseAppControlCommand('Open studio', ctx).intent, 'clarify');
    assert.equal(parseAppControlCommand('Open mode', ctx).intent, 'clarify');

    // Unknown feature returns honest error
    const rUnknown = await executeParsedAppControlCommand(
      parseAppControlCommand('Open Mars Teleportation Room', ctx),
      ctx,
      handlers
    );
    assert.equal(rUnknown.status, 'error');
    assert.match(rUnknown.message, /couldn't find/i);

    // Sensitive action requires confirmation first
    const pLogout = parseAppControlCommand('logout', ctx);
    assert.equal(pLogout.intent, 'sensitive_action');
    const rConfirm = await executeParsedAppControlCommand(pLogout, ctx, handlers);
    assert.equal(rConfirm.status, 'confirm');
    assert.equal(calls.sensitive.length, 0);

    // Only executes after explicit confirmation
    const rConfirmed = await executeParsedAppControlCommand(pLogout, ctx, handlers, {
      confirmedSensitiveAction: true,
    });
    assert.equal(rConfirmed.status, 'success');
    assert.deepEqual(calls.sensitive, ['logout']);

    // History helper stays bounded
    let bounded = createInitialContext();
    for (let i = 0; i < 40; i += 1) {
      bounded = pushNavigationHistory(bounded, {
        page: i % 2 === 0 ? 'tasks' : 'memory',
        label: `Step ${i}`,
      });
    }
    assert.ok(bounded.history.length <= 30);
  });
});

import { Type } from '@google/genai';
import {
  getTextFallbackChain,
  isModelNotFoundError,
  isTransientModelFallbackError,
  markModelUnsupported,
  runWithGeminiFailover,
  sanitizeGeminiError,
  withRetryAndTimeout,
} from './gemini/serverClient.ts';

export type AutomationIntentType =
  | 'launch_app'
  | 'send_whatsapp_message'
  | 'youtube_search_play'
  | 'browser_search'
  | 'chrome_search'
  | 'keyboard_edit'
  | 'calculator_compute'
  | 'screen_explain'
  | 'ui_interact'
  | 'navigate_system'
  | 'settings_open'
  | 'unsupported_or_question';

export interface PlannedStepItem {
  actionType: string;
  description: string;
  target: string;
  requiresConfirmation: boolean;
}

export interface AutomationPlanResult {
  isDeviceTask: boolean;
  intentType: AutomationIntentType;
  taskTitle: string;
  targetApp: string;
  spokenAck: string;
  requiresConfirmation: boolean;
  contactQuery?: string;
  messageText?: string;
  searchQuery?: string;
  autoPlay?: boolean;
  mathExpression?: string;
  keyboardMode?:
    | 'type'
    | 'append'
    | 'replace'
    | 'clear'
    | 'delete_last_word'
    | 'newline'
    | 'select_all'
    | 'copy'
    | 'paste';
  draftOnly?: boolean;
  scrollDirection?: 'up' | 'down' | 'left' | 'right';
  systemAction?:
    | 'back'
    | 'home'
    | 'recents'
    | 'notifications'
    | 'wifi'
    | 'bluetooth'
    | 'display'
    | 'accessibility'
    | 'sound'
    | 'battery'
    | 'apps';
  elementTarget?: string;
  screenQuestion?: string;
  steps: PlannedStepItem[];
}

export interface NextUiStepDecision {
  action:
    | 'tap_element'
    | 'tap_coordinates'
    | 'long_press'
    | 'double_tap'
    | 'drag'
    | 'type_text'
    | 'scroll'
    | 'press_back'
    | 'press_home'
    | 'open_recents'
    | 'open_notifications'
    | 'launch_app'
    | 'wait'
    | 'ask_confirmation'
    | 'complete'
    | 'fail';
  selector?: {
    nodePath?: string;
    text?: string;
    contentDescription?: string;
    viewId?: string;
  };
  normalizedX?: number;
  normalizedY?: number;
  endNormalizedX?: number;
  endNormalizedY?: number;
  appToLaunch?: string;
  textToType?: string;
  submitAfterType?: boolean;
  direction?: 'up' | 'down' | 'left' | 'right';
  reason: string;
  verificationNote: string;
}

export async function planNaturalLanguageTask(
  userId: number,
  payload: {
    command: string;
    foregroundApp?: { packageName?: string; appName?: string };
    installedApps?: Array<{ appName: string; packageName: string }>;
    screenElements?: Array<{
      nodePath?: string;
      text?: string;
      contentDescription?: string;
      viewId?: string;
      clickable?: boolean;
      editable?: boolean;
    }>;
  }
): Promise<{ success: boolean; plan?: AutomationPlanResult; error?: string; status?: number }> {
  const command = (payload.command || '').trim().slice(0, 800);
  if (!command) {
    return { success: false, status: 400, error: 'Command text is required.' };
  }

  const installedSummary = (payload.installedApps || [])
    .slice(0, 60)
    .map((a) => `${a.appName} (${a.packageName})`)
    .join(', ');

  const visibleSummary = (payload.screenElements || [])
    .slice(0, 45)
    .map((el) => {
      const label = el.text || el.contentDescription || el.viewId || '';
      const flags = [
        el.clickable ? 'clickable' : '',
        el.editable ? 'editable' : '',
      ]
        .filter(Boolean)
        .join(',');
      return label ? `[${el.nodePath || '?'}] ${label}${flags ? ` (${flags})` : ''}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const promptText = `You are FAIZA AI Android Autonomous Task Planner.
Understand the user's natural-language command in English, Bengali (বাংলা), or Banglish (Bengali written in Latin script).
Convert the command into a structured, realistic Android automation plan.

Rules:
- For WhatsApp messages (e.g. "WhatsApp e Ujjal ke Hi bolo", "উজ্জ্বলকে WhatsApp-এ Hi পাঠিয়ে দাও", "Send Hi to Ujjal on WhatsApp"):
  intentType = "send_whatsapp_message", targetApp = "WhatsApp", requiresConfirmation = true, extract contactQuery and messageText.
- For opening any app ("Open WhatsApp", "WhatsApp kholo", "YouTube open koro"):
  intentType = "launch_app", targetApp = exact app name.
- For YouTube search/play ("Open YouTube and search for trading tutorials", "YouTube e lo-fi search koro", "Open YouTube and search Shape of You then play video", "Play arijit singh on YouTube"):
  intentType = "youtube_search_play", targetApp = "YouTube", extract clean searchQuery (without trailing "then play video" / "search koro"), and set autoPlay = true when the user wants to click/play/watch a video.
- For Calculator calculation ("Open calculator and calculate 150 multiplied by 25", "150 * 25 calculate koro"):
  intentType = "calculator_compute", targetApp = "Calculator", extract mathExpression cleanly using digits and +-*/().
- For scrolling or UI clicking/typing on the current screen ("Scroll down", "Back", "Tap Search", "Settings e Display te jao"):
  use "navigate_system" (for back, home, recents, notifications, wifi, bluetooth, display, accessibility, sound) or "ui_interact" (for clicking/typing/scrolling) or "settings_open".
- For reading/explaining active screen ("এই স্ক্রিনটা দেখে আমাকে বুঝিয়ে বলো", "What's on my screen?", "Read this screen"):
  intentType = "screen_explain", screenQuestion = user's request.
- spokenAck should be a short natural 1-sentence confirmation in the same language as the user (Bangla, Banglish, or English).
- Never invent private contact phone numbers. Only output contactQuery.

User Command: "${command}"
Foreground App: ${payload.foregroundApp?.appName || payload.foregroundApp?.packageName || 'Unknown'}
Installed App Sample: ${installedSummary || 'Not provided'}
Visible Screen Elements:
${visibleSummary || 'None captured yet'}`;

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const resp = await runWithGeminiFailover(userId, async ({ ai }) => {
      let lastErr: unknown = null;
      for (const model of chain) {
        try {
          return await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: promptText,
                config: {
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      isDeviceTask: { type: Type.BOOLEAN },
                      intentType: { type: Type.STRING },
                      taskTitle: { type: Type.STRING },
                      targetApp: { type: Type.STRING },
                      spokenAck: { type: Type.STRING },
                      requiresConfirmation: { type: Type.BOOLEAN },
                      contactQuery: { type: Type.STRING },
                      messageText: { type: Type.STRING },
                      searchQuery: { type: Type.STRING },
                      autoPlay: { type: Type.BOOLEAN },
                      mathExpression: { type: Type.STRING },
                      scrollDirection: { type: Type.STRING },
                      systemAction: { type: Type.STRING },
                      elementTarget: { type: Type.STRING },
                      screenQuestion: { type: Type.STRING },
                      steps: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            actionType: { type: Type.STRING },
                            description: { type: Type.STRING },
                            target: { type: Type.STRING },
                            requiresConfirmation: { type: Type.BOOLEAN },
                          },
                          required: ['actionType', 'description', 'target', 'requiresConfirmation'],
                        },
                      },
                    },
                    required: [
                      'isDeviceTask',
                      'intentType',
                      'taskTitle',
                      'targetApp',
                      'spokenAck',
                      'requiresConfirmation',
                      'steps',
                    ],
                  },
                },
              }),
            { timeoutMs: 20000, maxRetries: 1 }
          );
        } catch (err) {
          lastErr = err;
          if (isModelNotFoundError(err)) {
            markModelUnsupported(model);
            continue;
          }
          if (isTransientModelFallbackError(err)) {
            continue;
          }
          throw err;
        }
      }
      throw lastErr;
    });

    const parsed = JSON.parse((resp.text || '{}').trim()) as Partial<AutomationPlanResult>;
    const validIntentTypes: AutomationIntentType[] = [
      'launch_app',
      'send_whatsapp_message',
      'youtube_search_play',
      'browser_search',
      'calculator_compute',
      'screen_explain',
      'ui_interact',
      'navigate_system',
      'settings_open',
      'unsupported_or_question',
    ];
    const intentType = validIntentTypes.includes(parsed.intentType as AutomationIntentType)
      ? (parsed.intentType as AutomationIntentType)
      : 'unsupported_or_question';

    const plan: AutomationPlanResult = {
      isDeviceTask: Boolean(parsed.isDeviceTask) && intentType !== 'unsupported_or_question',
      intentType,
      taskTitle: String(parsed.taskTitle || command.slice(0, 60)),
      targetApp: String(parsed.targetApp || 'Android'),
      spokenAck: String(parsed.spokenAck || 'Checking your Android device now.'),
      requiresConfirmation:
        Boolean(parsed.requiresConfirmation) || intentType === 'send_whatsapp_message',
      contactQuery: parsed.contactQuery ? String(parsed.contactQuery).trim() : undefined,
      messageText: parsed.messageText ? String(parsed.messageText).trim() : undefined,
      searchQuery: parsed.searchQuery ? String(parsed.searchQuery).trim() : undefined,
      autoPlay: Boolean(parsed.autoPlay),
      mathExpression: parsed.mathExpression ? String(parsed.mathExpression).trim() : undefined,
      scrollDirection:
        parsed.scrollDirection === 'up' ||
        parsed.scrollDirection === 'down' ||
        parsed.scrollDirection === 'left' ||
        parsed.scrollDirection === 'right'
          ? parsed.scrollDirection
          : undefined,
      systemAction: parsed.systemAction as AutomationPlanResult['systemAction'],
      elementTarget: parsed.elementTarget ? String(parsed.elementTarget).trim() : undefined,
      screenQuestion: parsed.screenQuestion ? String(parsed.screenQuestion).trim() : undefined,
      steps: Array.isArray(parsed.steps)
        ? parsed.steps.slice(0, 12).map((s) => ({
            actionType: String(s?.actionType || 'inspect_screen'),
            description: String(s?.description || 'Inspect screen'),
            target: String(s?.target || ''),
            requiresConfirmation: Boolean(s?.requiresConfirmation),
          }))
        : [],
    };

    return { success: true, plan };
  } catch (err) {
    const clean = sanitizeGeminiError(err);
    return { success: false, status: clean.status, error: clean.message };
  }
}

export async function decideNextUiStep(
  userId: number,
  payload: {
    goal: string;
    stepIndex: number;
    previousActions: string[];
    foregroundApp?: { packageName?: string; appName?: string };
    elements: Array<{
      nodePath: string;
      text?: string;
      contentDescription?: string;
      viewId?: string;
      className?: string;
      clickable?: boolean;
      editable?: boolean;
      scrollable?: boolean;
      focused?: boolean;
    }>;
    screenshotBase64?: string;
  }
): Promise<{ success: boolean; decision?: NextUiStepDecision; error?: string; status?: number }> {
  const goal = (payload.goal || '').trim().slice(0, 500);
  if (!goal) {
    return { success: false, status: 400, error: 'Automation goal is required.' };
  }

  const trimmedElements = (payload.elements || []).slice(0, 80).map((e) => ({
    nodePath: e.nodePath,
    text: (e.text || '').slice(0, 90),
    desc: (e.contentDescription || '').slice(0, 90),
    viewId: e.viewId || '',
    clickable: Boolean(e.clickable),
    editable: Boolean(e.editable),
    scrollable: Boolean(e.scrollable),
    focused: Boolean(e.focused),
  }));

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (payload.screenshotBase64) {
    const cleanB64 = payload.screenshotBase64
      .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
      .trim();
    if (cleanB64 && cleanB64.length < 6 * 1024 * 1024) {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: cleanB64,
        },
      });
    }
  }

  parts.push({
    text: `You are FAIZA's Android Perception-Action UI Control Agent.
Goal: "${goal}"
Step #: ${payload.stepIndex}
Foreground App: ${payload.foregroundApp?.appName || 'Unknown'} (${payload.foregroundApp?.packageName || ''})
Previous Actions Taken: ${(payload.previousActions || []).slice(-6).join(' -> ') || 'None'}

Accessible UI Nodes on Current Screen:
${JSON.stringify(trimmedElements)}

CRITICAL EXECUTION RULE:
Whenever an action is needed, emit the REAL executable action immediately. Never describe an intended click without outputting the action.

Choose the single safest next atomic action:
- Use "tap_element" with exact nodePath, viewId, text, or contentDescription from the accessible nodes above (preferred).
- Use "tap_coordinates" with normalizedX and normalizedY in [0..1000] (relative to screenshot width/height) ONLY when a visible target has no usable accessible node.
- Use "long_press" with selector (or normalizedX/normalizedY) for context menus or long-press interactions.
- Use "double_tap" with normalizedX/normalizedY for double-tap gestures.
- Use "drag" with normalizedX, normalizedY, endNormalizedX, endNormalizedY in [0..1000].
- Use "type_text" with selector for an editable node + textToType (+ submitAfterType true if searching).
- Use "scroll" ("down", "up", "left", or "right") if the target isn't visible yet.
- Use "launch_app" with appToLaunch to open/switch apps.
- Use "press_back", "press_home", "open_recents", or "open_notifications" for system navigation.
- Use "ask_confirmation" BEFORE sending any message, deleting, purchasing, posting publicly, or modifying security settings.
- Use "complete" ONLY when fresh visible UI evidence confirms the goal is satisfied.
- Use "fail" if the goal cannot be completed safely (e.g., protected screen, missing target after retries).`,
  });

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const resp = await runWithGeminiFailover(userId, async ({ ai }) => {
      let lastErr: unknown = null;
      for (const model of chain) {
        try {
          return await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: [{ role: 'user', parts }],
                config: {
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      action: { type: Type.STRING },
                      selector: {
                        type: Type.OBJECT,
                        properties: {
                          nodePath: { type: Type.STRING },
                          text: { type: Type.STRING },
                          contentDescription: { type: Type.STRING },
                          viewId: { type: Type.STRING },
                        },
                      },
                      textToType: { type: Type.STRING },
                      submitAfterType: { type: Type.BOOLEAN },
                      direction: { type: Type.STRING },
                      normalizedX: { type: Type.NUMBER },
                      normalizedY: { type: Type.NUMBER },
                      endNormalizedX: { type: Type.NUMBER },
                      endNormalizedY: { type: Type.NUMBER },
                      appToLaunch: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      verificationNote: { type: Type.STRING },
                    },
                    required: ['action', 'reason', 'verificationNote'],
                  },
                },
              }),
            { timeoutMs: 22000, maxRetries: 1 }
          );
        } catch (err) {
          lastErr = err;
          if (isModelNotFoundError(err)) {
            markModelUnsupported(model);
            continue;
          }
          if (isTransientModelFallbackError(err)) {
            continue;
          }
          throw err;
        }
      }
      throw lastErr;
    });

    const parsed = JSON.parse((resp.text || '{}').trim()) as Partial<NextUiStepDecision>;
    const allowedActions: NextUiStepDecision['action'][] = [
      'tap_element',
      'tap_coordinates',
      'long_press',
      'double_tap',
      'drag',
      'type_text',
      'scroll',
      'press_back',
      'press_home',
      'open_recents',
      'open_notifications',
      'launch_app',
      'wait',
      'ask_confirmation',
      'complete',
      'fail',
    ];
    const action = allowedActions.includes(parsed.action as NextUiStepDecision['action'])
      ? (parsed.action as NextUiStepDecision['action'])
      : 'fail';

    const decision: NextUiStepDecision = {
      action,
      selector: parsed.selector
        ? {
            nodePath: parsed.selector.nodePath || undefined,
            text: parsed.selector.text || undefined,
            contentDescription: parsed.selector.contentDescription || undefined,
            viewId: parsed.selector.viewId || undefined,
          }
        : undefined,
      normalizedX: typeof parsed.normalizedX === 'number' && Number.isFinite(parsed.normalizedX) ? parsed.normalizedX : undefined,
      normalizedY: typeof parsed.normalizedY === 'number' && Number.isFinite(parsed.normalizedY) ? parsed.normalizedY : undefined,
      endNormalizedX: typeof parsed.endNormalizedX === 'number' && Number.isFinite(parsed.endNormalizedX) ? parsed.endNormalizedX : undefined,
      endNormalizedY: typeof parsed.endNormalizedY === 'number' && Number.isFinite(parsed.endNormalizedY) ? parsed.endNormalizedY : undefined,
      appToLaunch: typeof parsed.appToLaunch === 'string' && parsed.appToLaunch.trim() ? parsed.appToLaunch.trim() : undefined,
      textToType: typeof parsed.textToType === 'string' ? parsed.textToType : undefined,
      submitAfterType: Boolean(parsed.submitAfterType),
      direction:
        parsed.direction === 'up' ||
        parsed.direction === 'down' ||
        parsed.direction === 'left' ||
        parsed.direction === 'right'
          ? parsed.direction
          : 'down',
      reason: String(parsed.reason || 'Evaluated current screen.'),
      verificationNote: String(parsed.verificationNote || ''),
    };

    return { success: true, decision };
  } catch (err) {
    const clean = sanitizeGeminiError(err);
    return { success: false, status: clean.status, error: clean.message };
  }
}

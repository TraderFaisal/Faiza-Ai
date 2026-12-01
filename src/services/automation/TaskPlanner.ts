import { apiClient } from '../apiClient.ts';
import type { AutomationIntentType, AutomationPlanResult } from '../automationPlannerService.ts';
import { AppLauncher } from './AppLauncher.ts';
import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';

function sanitizeMathExpr(raw: string): string {
  return raw
    .replace(/multiplied\s+by|into|times|গুণ/gi, '*')
    .replace(/divided\s+by|divide\s+by|ভাগ/gi, '/')
    .replace(/plus|যোগ/gi, '+')
    .replace(/minus|বিয়োগ|বিয়োগ/gi, '-')
    .replace(/[^0-9+\-*/().%\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function looksLikeDeviceControlCommand(text: string): boolean {
  const clean = text.trim().toLowerCase();
  if (!clean) return false;

  // Explicit system/navigation/device/app keywords across English, Bangla, and Banglish
  const patterns = [
    /\b(open|launch|start)\s+(whatsapp|youtube|yt|chrome|calculator|calc|settings|camera|telegram|maps|gmail|spotify|facebook|instagram)\b/i,
    /\b(whatsapp|youtube|yt|chrome|calculator|calc|settings)\b.*\b(kholo|khulo|open|bolo|pathao|search|calculate|kore dao|koro)\b/i,
    /(হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ|ইউটিউব|ক্যালকুলেটর|সেটিংস|স্ক্রিনটা|স্ক্রিন)/,
    /(পাঠিয়ে দাও|পাঠিয়ে দাও|পাঠাও|খোলো|খুলে|সার্চ করো|দেখে.*বুঝিয়ে|দেখে.*বলো)/,
    /^(scroll\s+(up|down|left|right)|go\s+back|back|go\s+home|notifications|recents|scroll\s+koro|back\s+koro)$/i,
    /\b(tap|click|press)\s+(on\s+)?["']?[\w\s]{2,30}["']?$/i,
    /\b(what('?s| is)\s+on\s+(my\s+)?screen|read\s+(my\s+)?screen|explain\s+(this\s+)?screen)\b/i,
    /\b(send|write)\s+.+\s+(to|on)\s+whatsapp\b/i,
    /\bwhatsapp\s+(to|e|te)\s+.+\s+(bolo|likho|send|message)\b/i,
  ];
  return patterns.some((rx) => rx.test(clean));
}

function tryFastDeterministicPlan(command: string): AutomationPlanResult | null {
  const raw = command.trim();
  const lower = raw.toLowerCase();

  // 1. Navigation / scroll / back / home
  if (/^(back|go\s+back|back\s+koro|পিছনে যাও|ব্যাক)$/i.test(lower)) {
    return {
      isDeviceTask: true,
      intentType: 'navigate_system',
      taskTitle: 'Navigate Back',
      targetApp: 'Android',
      spokenAck: 'Going back.',
      requiresConfirmation: false,
      systemAction: 'back',
      steps: [
        {
          actionType: 'press_back',
          description: 'Press Android Back button',
          target: 'back',
          requiresConfirmation: false,
        },
      ],
    };
  }

  if (/^(home|go\s+home|হোম এ যাও)$/i.test(lower)) {
    return {
      isDeviceTask: true,
      intentType: 'navigate_system',
      taskTitle: 'Go Home',
      targetApp: 'Android',
      spokenAck: 'Going to Home screen.',
      requiresConfirmation: false,
      systemAction: 'home',
      steps: [
        {
          actionType: 'press_home',
          description: 'Press Android Home button',
          target: 'home',
          requiresConfirmation: false,
        },
      ],
    };
  }

  const scrollMatch = lower.match(
    /^(?:scroll|swipe)\s+(down|up|left|right)(?:\s+koro)?$/i
  );
  if (scrollMatch) {
    const dir = scrollMatch[1].toLowerCase() as 'up' | 'down' | 'left' | 'right';
    return {
      isDeviceTask: true,
      intentType: 'ui_interact',
      taskTitle: `Scroll ${dir}`,
      targetApp: 'Current App',
      spokenAck: `Scrolling ${dir}.`,
      requiresConfirmation: false,
      scrollDirection: dir,
      steps: [
        {
          actionType: 'scroll',
          description: `Scroll screen ${dir}`,
          target: dir,
          requiresConfirmation: false,
        },
      ],
    };
  }

  // 2. Screen read / explain (English + Bangla)
  if (
    /\b(what('?s| is)\s+on\s+(my\s+)?screen|read\s+(my\s+)?screen|explain\s+(this\s+)?screen)\b/i.test(
      lower
    ) ||
    /(স্ক্রিনটা\s*দেখে|স্ক্রিনে\s*কি|স্ক্রিন\s*বুঝিয়ে|স্ক্রিন\s*বুঝিয়ে)/.test(raw)
  ) {
    return {
      isDeviceTask: true,
      intentType: 'screen_explain',
      taskTitle: 'Analyze Active Screen',
      targetApp: 'Screen Vision',
      spokenAck: 'স্ক্রিনটা দেখছি...',
      requiresConfirmation: false,
      screenQuestion: raw,
      steps: [
        {
          actionType: 'capture_and_explain_screen',
          description: 'Capture active UI tree / screen and explain it',
          target: raw,
          requiresConfirmation: false,
        },
      ],
    };
  }

  // 3. WhatsApp messaging (English / Banglish / Bangla)
  // Banglish: "WhatsApp e Ujjal ke Hi bolo"
  const waBanglish = raw.match(
    /whatsapp\s*(?:e|te|-এ|-তে)?\s+(.+?)\s+(?:ke|কে)\s+["“']?(.+?)["”']?\s+(?:bolo|likho|pathao|pathiye\s+dao|পাঠাও|পাঠিয়ে\s+দাও|পাঠিয়ে\s+দাও|বলো|লিখো)$/i
  );
  if (waBanglish) {
    const contactQuery = waBanglish[1].trim();
    const messageText = waBanglish[2].trim();
    return {
      isDeviceTask: true,
      intentType: 'send_whatsapp_message',
      taskTitle: `WhatsApp message to ${contactQuery}`,
      targetApp: 'WhatsApp',
      spokenAck: `Opening WhatsApp to prepare "${messageText}" for ${contactQuery}.`,
      requiresConfirmation: true,
      contactQuery,
      messageText,
      steps: [
        { actionType: 'check_whatsapp', description: 'Verify WhatsApp installed', target: 'WhatsApp', requiresConfirmation: false },
        { actionType: 'resolve_contact', description: `Resolve contact "${contactQuery}" on device`, target: contactQuery, requiresConfirmation: false },
        { actionType: 'open_chat_and_draft', description: `Open chat and prepare "${messageText}"`, target: messageText, requiresConfirmation: false },
        { actionType: 'confirm_send', description: 'Ask confirmation before tapping Send', target: contactQuery, requiresConfirmation: true },
        { actionType: 'verify_sent', description: 'Verify message sent in WhatsApp chat', target: 'WhatsApp', requiresConfirmation: false },
      ],
    };
  }

  // Bangla: "উজ্জ্বলকে WhatsApp-এ Hi পাঠিয়ে দাও"
  const waBangla = raw.match(
    /^(.+?)(?:কে|ke)\s+(?:whatsapp|হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ)(?:-এ|-তে|\s*এ|\s*তে|\s+on|\s+e|\s+te)?\s+["“']?(.+?)["”']?\s*(?:পাঠিয়ে\s+দাও|পাঠিয়ে\s+দাও|পাঠাও|বলো|লিখো|send\s*করে\s*দাও)$/i
  );
  if (waBangla) {
    const contactQuery = waBangla[1].trim();
    const messageText = waBangla[2].trim();
    return {
      isDeviceTask: true,
      intentType: 'send_whatsapp_message',
      taskTitle: `WhatsApp message to ${contactQuery}`,
      targetApp: 'WhatsApp',
      spokenAck: `${contactQuery}-এর জন্য WhatsApp মেসেজ প্রস্তুত করছি।`,
      requiresConfirmation: true,
      contactQuery,
      messageText,
      steps: [
        { actionType: 'check_whatsapp', description: 'Verify WhatsApp installed', target: 'WhatsApp', requiresConfirmation: false },
        { actionType: 'resolve_contact', description: `Resolve contact "${contactQuery}" on device`, target: contactQuery, requiresConfirmation: false },
        { actionType: 'open_chat_and_draft', description: `Open chat and prepare "${messageText}"`, target: messageText, requiresConfirmation: false },
        { actionType: 'confirm_send', description: 'Ask confirmation before tapping Send', target: contactQuery, requiresConfirmation: true },
        { actionType: 'verify_sent', description: 'Verify message sent in WhatsApp chat', target: 'WhatsApp', requiresConfirmation: false },
      ],
    };
  }

  // English: "Send Hi to Ujjal on WhatsApp" / "Message Ujjal on WhatsApp saying Hi"
  const waEnglish =
    raw.match(
      /^(?:send|message|text)\s+["“']?(.+?)["”']?\s+to\s+(.+?)\s+(?:on|via|in)\s+whatsapp$/i
    ) ||
    raw.match(
      /^(?:send|write)\s+(?:a\s+)?(?:whatsapp\s+)?message\s+to\s+(.+?)\s+(?:saying|with|:)\s*["“']?(.+?)["”']?(?:\s+on\s+whatsapp)?$/i
    );
  if (waEnglish) {
    const isSecondPattern = /message\s+to\s+/i.test(raw);
    const contactQuery = (isSecondPattern ? waEnglish[1] : waEnglish[2]).trim();
    const messageText = (isSecondPattern ? waEnglish[2] : waEnglish[1]).trim();
    return {
      isDeviceTask: true,
      intentType: 'send_whatsapp_message',
      taskTitle: `WhatsApp message to ${contactQuery}`,
      targetApp: 'WhatsApp',
      spokenAck: `Preparing WhatsApp message "${messageText}" for ${contactQuery}.`,
      requiresConfirmation: true,
      contactQuery,
      messageText,
      steps: [
        { actionType: 'check_whatsapp', description: 'Verify WhatsApp installed', target: 'WhatsApp', requiresConfirmation: false },
        { actionType: 'resolve_contact', description: `Resolve contact "${contactQuery}" on device`, target: contactQuery, requiresConfirmation: false },
        { actionType: 'open_chat_and_draft', description: `Open chat and prepare "${messageText}"`, target: messageText, requiresConfirmation: false },
        { actionType: 'confirm_send', description: 'Ask confirmation before tapping Send', target: contactQuery, requiresConfirmation: true },
        { actionType: 'verify_sent', description: 'Verify message sent in WhatsApp chat', target: 'WhatsApp', requiresConfirmation: false },
      ],
    };
  }

  // 4. YouTube search
  const ytMatch = raw.match(
    /(?:open\s+)?youtube(?:\s+and|\s+kore|\s+খুলে|\s*এ|\s*e)?\s+(?:search\s+(?:for\s+)?|play\s+|find\s+)?(.+?)(?:\s+search\s+koro|\s+সার্চ\s+করো)?$/i
  );
  if (
    ytMatch &&
    /youtube|ইউটিউব/i.test(raw) &&
    !/^(open\s+youtube|youtube\s+(kholo|khulo|open\s+koro))$/i.test(lower)
  ) {
    const query = ytMatch[1].trim();
    if (query.length > 1) {
      return {
        isDeviceTask: true,
        intentType: 'youtube_search_play',
        taskTitle: `YouTube: ${query}`,
        targetApp: 'YouTube',
        spokenAck: `Opening YouTube to search for "${query}".`,
        requiresConfirmation: false,
        searchQuery: query,
        steps: [
          { actionType: 'launch_app', description: 'Open YouTube app', target: 'YouTube', requiresConfirmation: false },
          { actionType: 'tap_search', description: 'Tap YouTube search button', target: 'Search', requiresConfirmation: false },
          { actionType: 'type_query', description: `Search "${query}"`, target: query, requiresConfirmation: false },
          { actionType: 'verify_results', description: 'Verify YouTube search results loaded', target: 'YouTube', requiresConfirmation: false },
        ],
      };
    }
  }

  // 5. Calculator compute
  if (/calculator|calc|ক্যালকুলেটর/i.test(raw) && /\d/.test(raw)) {
    const mathExpr = sanitizeMathExpr(raw);
    if (mathExpr && /\d/.test(mathExpr)) {
      return {
        isDeviceTask: true,
        intentType: 'calculator_compute',
        taskTitle: `Calculate ${mathExpr}`,
        targetApp: 'Calculator',
        spokenAck: `Opening Calculator for ${mathExpr}.`,
        requiresConfirmation: false,
        mathExpression: mathExpr,
        steps: [
          { actionType: 'launch_app', description: 'Open Calculator app', target: 'Calculator', requiresConfirmation: false },
          { actionType: 'enter_calculation', description: `Compute ${mathExpr}`, target: mathExpr, requiresConfirmation: false },
          { actionType: 'verify_result', description: 'Read calculated result on screen', target: 'Calculator', requiresConfirmation: false },
        ],
      };
    }
  }

  // 6. Simple Launch App ("Open WhatsApp", "WhatsApp kholo", "WhatsApp open koro")
  const simpleLaunch =
    raw.match(/^(?:open|launch|start)\s+([a-zA-Z0-9\s._-]{2,32})$/i) ||
    raw.match(/^([a-zA-Z0-9\s._-]{2,28})\s+(?:kholo|khulo|open\s+koro|open\s+kor)$/i);
  if (simpleLaunch) {
    const appName = simpleLaunch[1].trim();
    return {
      isDeviceTask: true,
      intentType: 'launch_app',
      taskTitle: `Open ${appName}`,
      targetApp: appName,
      spokenAck: `Opening ${appName}.`,
      requiresConfirmation: false,
      steps: [
        {
          actionType: 'launch_app',
          description: `Launch ${appName}`,
          target: appName,
          requiresConfirmation: false,
        },
        {
          actionType: 'verify_foreground',
          description: `Verify ${appName} opened`,
          target: appName,
          requiresConfirmation: false,
        },
      ],
    };
  }

  return null;
}

export const TaskPlanner = {
  async plan(command: string): Promise<AutomationPlanResult> {
    const fast = tryFastDeterministicPlan(command);
    if (fast) return fast;

    // Fallback to backend Gemini NLU planner with live context
    const [fg, apps, snap] = await Promise.all([
      DeviceAutomationBridge.getForegroundApp().catch(() => undefined),
      AppLauncher.listInstalledApps().catch(() => []),
      DeviceAutomationBridge.getScreenSnapshot(false).catch(() => null),
    ]);

    try {
      const res = await apiClient.planAutomationCommand({
        command,
        foregroundApp: fg ? { packageName: fg.packageName, appName: fg.appName } : undefined,
        installedApps: apps.slice(0, 50),
        screenElements: snap?.elements.slice(0, 40).map((e) => ({
          nodePath: e.nodePath,
          text: e.text,
          contentDescription: e.contentDescription,
          viewId: e.viewId,
          clickable: e.clickable,
          editable: e.editable,
        })),
      });
      return {
        ...res.plan,
        intentType: res.plan.intentType as AutomationIntentType,
      };
    } catch {
      return {
        isDeviceTask: false,
        intentType: 'unsupported_or_question',
        taskTitle: command.slice(0, 60),
        targetApp: 'Android',
        spokenAck: 'Checking your request.',
        requiresConfirmation: false,
        steps: [],
      };
    }
  },
};

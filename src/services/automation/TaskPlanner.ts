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

function stripWakeWordPrefix(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:hey\s+faiza|hi\s+faiza|ok\s+faiza|faiza|হে\s*ফাইজা|ফাইজা)[,\s!.:;-]+/i, '')
    .trim();
}

function normalizeBanglaAppAlias(name: string): string {
  const clean = name.trim();
  const lower = clean.toLowerCase();
  if (/হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ|^wa$|^wp$/i.test(clean)) return 'WhatsApp';
  if (/ইউটিউব|^yt$/i.test(clean)) return 'YouTube';
  if (/ক্রোম|browser/i.test(clean)) return 'Chrome';
  if (/ক্যালকুলেটর|^calc$/i.test(clean)) return 'Calculator';
  if (/সেটিংস|settings/i.test(clean)) return 'Settings';
  if (/ক্যামেরা|camera/i.test(clean)) return 'Camera';
  if (/ম্যাপস|maps/i.test(clean)) return 'Maps';
  if (lower === 'gmail') return 'Gmail';
  return clean;
}

export function looksLikeDeviceControlCommand(text: string): boolean {
  const clean = stripWakeWordPrefix(text).toLowerCase();
  if (!clean) return false;

  const patterns = [
    /\b(open|launch|start)\s+(whatsapp|youtube|yt|chrome|calculator|calc|settings|camera|telegram|maps|gmail|spotify|facebook|instagram)\b/i,
    /\b(whatsapp|youtube|yt|chrome|calculator|calc|settings)\b.*\b(kholo|khulo|khule|open|bolo|pathao|search|play|chalao|chaliye|bajao|click|calculate|kore dao|koro)\b/i,
    /\b(play|search|find|watch)\s+.+\s+(on|in)\s+(youtube|yt)\b/i,
    /(হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ|ইউটিউব|ক্রোম|ক্যালকুলেটর|সেটিংস|স্ক্রিনটা|স্ক্রিন)/,
    /(পাঠিয়ে দাও|পাঠিয়ে দাও|পাঠাও|খোলো|খুলে|সার্চ করো|সার্চ করে|চালাও|চালিয়ে|চালিয়ে|দেখে.*বুঝিয়ে|দেখে.*বলো|লিখে দাও|মুছে|নতুন করে লিখো)/,
    /^(scroll\s+(up|down|left|right)|go\s+back|back|go\s+home|recent\s*apps?|recents|open\s+notifications?|notifications?|scroll\s+koro|back\s+koro)$/i,
    /\b(tap|click|press|long\s+press)\s+(on\s+)?(the\s+)?["']?[\w\u0980-\u09FF\s]{2,36}["']?$/i,
    /ক্লিক\s*করো|ট্যাপ\s*করো|প্রেস\s*করো/,
    /\b(what('?s| is)\s+on\s+(my\s+)?screen|read\s+(my\s+)?screen|explain\s+(this\s+)?screen)\b/i,
    /\b(send|write|message|text)\s+.+\s+(to|on|via|in)\s+(whatsapp(\s+business)?|telegram|messenger|imo|signal|sms)\b/i,
    /\b(send|write)\s+(a\s+)?message\s+to\s+.+\s+(saying|with|:)\s+.+/i,
    /\bwhatsapp\s+(to|e|te)\s+.+\s+(bolo|likho|send|message)\b/i,
    /\b(type|write|replace|delete|clear|copy|paste|select all)\b.*\b(text|message|field|input|box)?\b/i,
    /\b(wifi|bluetooth|display|accessibility|sound|battery)\s+settings?\b/i,
  ];
  return patterns.some((rx) => rx.test(clean));
}

export function parseYouTubeCommand(
  rawInput: string
): { query: string; autoPlay: boolean } | null {
  const raw = stripWakeWordPrefix(rawInput).trim();
  if (!raw || !/(youtube|\byt\b|ইউটিউব)/i.test(raw)) return null;

  const lower = raw.toLowerCase();
  // Pure "open youtube" should route to simple launch_app instead of search
  if (
    /^(?:open|launch|start)\s+(?:the\s+)?(?:youtube|yt)$/i.test(lower) ||
    /^(?:youtube|yt|ইউটিউব)\s*(?:kholo|khulo|open\s+koro|খোলো|খুলে\s*দাও|চালু\s*করো)?$/i.test(raw)
  ) {
    return null;
  }

  const hasTrailingPlay =
    /(?:\b(?:then|and|tarpor|pore)\s+)?(?:(?:click|tap)\s+(?:and\s+)?(?:play|open|watch)?\s*(?:the\s+)?(?:first|top|a|any)?\s*(?:video|song|result)?|(?:play|watch)\s*(?:the\s+)?(?:first|top|a|any)?\s*(?:video|song|result)?|play\s+koro|chalao|chaliye\s+dao|bajao|bajiye\s+dao|ক্লিক\s+করে\s+চালাও|চালিয়ে\s+দাও|চালিয়ে\s+দাও|চালাও|বাজাও)\s*$/i.test(
      raw
    );
  const startsWithPlay =
    /^(?:play|watch)\s+/i.test(raw) ||
    /\b(?:open|launch)\s+(?:youtube|yt)\s+(?:and\s+)?(?:play|watch)\s+/i.test(raw);
  const autoPlay = Boolean(hasTrailingPlay || startsWithPlay);

  let query = raw;

  // Pattern A: "play/search X on/in YouTube ..."
  const onYtMatch = raw.match(
    /^(?:play|watch|search(?:\s+for)?|find)\s+(.+?)\s+(?:on|in)\s+(?:youtube|yt)(?:\s+.*)?$/i
  );
  if (onYtMatch) {
    query = onYtMatch[1];
  } else {
    // Pattern B: "open youtube and search X then play video" / "youtube khule X search kore chalao" / "ইউটিউবে X সার্চ করে চালাও"
    query = query
      .replace(
        /^(?:open|launch|start)?\s*(?:the\s+)?(?:youtube|yt|ইউটিউব)(?:\s*(?:app|অ্যাপ))?(?:\s*(?:and|then|kore|khule|open\s+kore|khulo|kholo|e|te|on|in|খুলে|খোলো|এ|-এ|তে|-তে|ে))*\s*/i,
        ''
      )
      .replace(
        /^(?:(?:please|plz)\s+)?(?:search(?:\s+for)?|find|play|watch|look\s+up|সার্চ(?:\s+করো)?|খুঁজো)\s+/i,
        ''
      );
  }

  // Remove trailing play / click / search instructions so query stays clean
  query = query
    .replace(
      /\s*(?:[,.;]?\s*(?:and|then|tarpor|pore|করে|তারপর))?\s*(?:(?:click|tap)\s+(?:on\s+)?(?:the\s+)?(?:first|top|a|any)?\s*(?:video|song|result)(?:\s+to\s+play)?|(?:and|then)\s+play(?:\s+(?:it|video|the\s+video|first\s+video|the\s+first\s+video|song))?|play\s+(?:the\s+)?(?:first|top|a|any)?\s*(?:video|song|result)|search\s+(?:kore|koro)(?:\s+(?:play\s+koro|chalao|chaliye\s+dao))?|play\s+koro|chalao|chaliye\s+dao|bajao|bajiye\s+dao|সার্চ\s+করে\s+চালাও|ক্লিক\s+করে\s+চালাও|চালিয়ে\s+দাও|চালিয়ে\s+দাও|সার্চ\s+করো|চালাও|বাজাও)\s*$/i,
      ''
    )
    .replace(/^["“']+|["”']+$/g, '')
    .replace(/\s+(?:on|in)\s+(?:youtube|yt)$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (query.length < 2) return null;
  if (/^(?:video|song|music|something|anything|search|play|click)$/i.test(query)) return null;

  return { query, autoPlay };
}

function tryFastDeterministicPlan(command: string): AutomationPlanResult | null {
  const raw = stripWakeWordPrefix(command);
  if (!raw) return null;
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

  if (/^(recents?|recent\s+apps|open\s+recents?|রিসেন্ট\s*অ্যাপ)$/i.test(lower)) {
    return {
      isDeviceTask: true,
      intentType: 'navigate_system',
      taskTitle: 'Open Recent Apps',
      targetApp: 'Android',
      spokenAck: 'Opening recent apps.',
      requiresConfirmation: false,
      systemAction: 'recents',
      steps: [
        {
          actionType: 'open_recents',
          description: 'Open Android Recent Apps switcher',
          target: 'recents',
          requiresConfirmation: false,
        },
      ],
    };
  }

  if (/^(notifications?|open\s+notifications?|নোটিফিকেশন\s*খোলো)$/i.test(lower)) {
    return {
      isDeviceTask: true,
      intentType: 'navigate_system',
      taskTitle: 'Open Notifications',
      targetApp: 'Android',
      spokenAck: 'Opening notification shade.',
      requiresConfirmation: false,
      systemAction: 'notifications',
      steps: [
        {
          actionType: 'open_notifications',
          description: 'Pull down Android notification shade',
          target: 'notifications',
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

  // 1b. Direct deterministic UI tap / click / press ("click Search", "tap OK", "Search এ ক্লিক করো")
  const tapMatch =
    raw.match(/^(?:tap|click|press)\s+(?:on\s+)?(?:the\s+)?["“']?([a-zA-Z0-9\u0980-\u09FF\s._-]{2,36}?)["”']?(?:\s+button)?$/i) ||
    raw.match(/^["“']?([a-zA-Z0-9\u0980-\u09FF\s._-]{2,32}?)["”']?\s*(?:-এ|-তে|এ|তে)?\s*(?:ক্লিক|ট্যাপ|প্রেস)\s*করো$/i);
  if (tapMatch) {
    const targetLabel = tapMatch[1].trim();
    if (targetLabel && !/^(back|home|recents)$/i.test(targetLabel)) {
      return {
        isDeviceTask: true,
        intentType: 'ui_interact',
        taskTitle: `Tap "${targetLabel}"`,
        targetApp: 'Current App',
        spokenAck: `Tapping "${targetLabel}".`,
        requiresConfirmation: /\b(send|delete|remove|buy|pay|purchase|confirm|transfer|uninstall)\b/i.test(targetLabel),
        elementTarget: targetLabel,
        steps: [
          {
            actionType: 'locate_target',
            description: `Locate "${targetLabel}" on screen`,
            target: targetLabel,
            requiresConfirmation: false,
          },
          {
            actionType: 'tap_element',
            description: `Click "${targetLabel}" & verify UI change`,
            target: targetLabel,
            requiresConfirmation: /\b(send|delete|remove|buy|pay|purchase|confirm|transfer|uninstall)\b/i.test(targetLabel),
          },
        ],
      };
    }
  }

  // 1c. Direct simple type ("type Hello", "write good morning")
  const simpleTypeMatch = raw.match(/^(?:type|write)\s+["“']?(.+?)["”']?$/i);
  if (simpleTypeMatch && !/whatsapp|message\s+to/i.test(raw)) {
    const textVal = simpleTypeMatch[1].trim();
    if (textVal.length > 0 && textVal.length <= 200) {
      return {
        isDeviceTask: true,
        intentType: 'keyboard_edit',
        taskTitle: `Type "${textVal.slice(0, 32)}"`,
        targetApp: 'Active Input',
        spokenAck: `Typing "${textVal.slice(0, 40)}".`,
        requiresConfirmation: false,
        keyboardMode: 'type',
        messageText: textVal,
        steps: [
          { actionType: 'inspect_input', description: 'Find active editable text input', target: 'Active Input', requiresConfirmation: false },
          { actionType: 'keyboard_edit', description: `Enter "${textVal.slice(0, 32)}" & verify`, target: textVal, requiresConfirmation: false },
        ],
      };
    }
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

  // English multi-app: "Send Hi to Ujjal on Telegram/WhatsApp/Messenger/IMO/Signal/SMS"
  // or "Send a message to Ujjal saying Hi [on Telegram]"
  const normalizeMessagingApp = (rawApp?: string): string => {
    const a = (rawApp || '').trim().toLowerCase();
    if (!a || a === 'whatsapp' || a === 'wa') return 'WhatsApp';
    if (a.includes('business') || a === 'w4b') return 'WhatsApp Business';
    if (a.includes('telegram') || a === 'tg') return 'Telegram';
    if (a.includes('messenger') || a.includes('fb')) return 'Messenger';
    if (a === 'imo') return 'IMO';
    if (a.includes('signal')) return 'Signal';
    if (a === 'sms' || a.includes('text')) return 'SMS';
    return 'WhatsApp';
  };

  const msgOnApp = raw.match(
    /^(?:send|message|text)\s+["“']?(.+?)["”']?\s+to\s+(.+?)\s+(?:on|via|in)\s+(whatsapp\s+business|whatsapp|wa\s+business|telegram|messenger|imo|signal|sms)$/i
  );
  const msgSaying = raw.match(
    /^(?:send|write)\s+(?:a\s+)?(?:(whatsapp\s+business|whatsapp|telegram|messenger|imo|signal|sms)\s+)?message\s+to\s+(.+?)\s+(?:saying|with|:)\s*["“']?(.+?)["”']?(?:\s+(?:on|via|in)\s+(whatsapp\s+business|whatsapp|telegram|messenger|imo|signal|sms))?$/i
  );
  if (msgSaying || msgOnApp) {
    const targetApp = normalizeMessagingApp(
      msgSaying ? msgSaying[4] || msgSaying[1] : msgOnApp![3]
    );
    const contactQuery = (msgSaying ? msgSaying[2] : msgOnApp![2]).trim();
    const messageText = (msgSaying ? msgSaying[3] : msgOnApp![1]).trim();
    return {
      isDeviceTask: true,
      intentType: 'send_whatsapp_message',
      taskTitle: `${targetApp} message to ${contactQuery}`,
      targetApp,
      spokenAck: `Preparing ${targetApp} message "${messageText}" for ${contactQuery}.`,
      requiresConfirmation: true,
      contactQuery,
      messageText,
      steps: [
        { actionType: 'check_app', description: `Verify ${targetApp} installed / supported`, target: targetApp, requiresConfirmation: false },
        { actionType: 'resolve_contact', description: `Resolve contact "${contactQuery}" on device`, target: contactQuery, requiresConfirmation: false },
        { actionType: 'open_chat_and_draft', description: `Prepare "${messageText}" in ${targetApp}`, target: messageText, requiresConfirmation: false },
        { actionType: 'confirm_send', description: 'Ask confirmation before sending', target: contactQuery, requiresConfirmation: true },
        { actionType: 'verify_sent', description: `Verify message sent in ${targetApp}`, target: targetApp, requiresConfirmation: false },
      ],
    };
  }

  // 4. YouTube search (+ optional click to play first matching video)
  const ytParsed = parseYouTubeCommand(raw);
  if (ytParsed) {
    const { query, autoPlay } = ytParsed;
    const steps: AutomationPlanResult['steps'] = [
      { actionType: 'launch_app', description: `Open YouTube & search "${query}"`, target: 'YouTube', requiresConfirmation: false },
      { actionType: 'verify_results', description: 'Verify YouTube search results loaded', target: query, requiresConfirmation: false },
    ];
    if (autoPlay) {
      steps.push({
        actionType: 'click_video',
        description: `Click best matching video for "${query}"`,
        target: query,
        requiresConfirmation: false,
      });
    }
    return {
      isDeviceTask: true,
      intentType: 'youtube_search_play',
      taskTitle: autoPlay ? `YouTube Play: ${query}` : `YouTube: ${query}`,
      targetApp: 'YouTube',
      spokenAck: autoPlay
        ? `Opening YouTube to search and play "${query}".`
        : `Opening YouTube to search for "${query}".`,
      requiresConfirmation: false,
      searchQuery: query,
      autoPlay,
      steps,
    };
  }

  // 4b. Chrome / Google Search ("Chrome খুলে Google-এ সার্চ করো", "Open Chrome and search ...", "Search ... on Chrome")
  const chromeMatch =
    raw.match(/^(?:open\s+)?chrome(?:\s+and|\s+kore|\s+খুলে|\s*এ|\s*e)?\s*(?:google(?:-এ|-e|\s+e|\s+on)?\s*)?(?:search(?:\s+for)?\s+|সার্চ\s+করো\s*)?(.*)$/i) ||
    raw.match(/^(?:search(?:\s+for)?\s+)(.+?)\s+(?:on|in)\s+chrome$/i);
  if (chromeMatch && /(chrome|ক্রোম)/i.test(raw) && /(search|সার্চ|google|গুগল)/i.test(raw)) {
    const query = (chromeMatch[1] || '')
      .replace(/^(search\s+for|search|সার্চ\s+করো|google-এ|google\s+e)/i, '')
      .replace(/(সার্চ\s+করো|search\s+koro)$/i, '')
      .trim();
    return {
      isDeviceTask: true,
      intentType: 'chrome_search',
      taskTitle: query ? `Chrome Search: ${query}` : 'Open Chrome & Google Search',
      targetApp: 'Chrome',
      spokenAck: query ? `ঠিক আছে, Chrome-এ "${query}" সার্চ করছি।` : 'ঠিক আছে, Chrome ও Google খুলছি।',
      requiresConfirmation: false,
      searchQuery: query,
      steps: [
        { actionType: 'launch_app', description: 'Open Chrome browser', target: 'Chrome', requiresConfirmation: false },
        { actionType: 'chrome_search', description: query ? `Search "${query}" on Google` : 'Open Google homepage', target: query || 'Google', requiresConfirmation: false },
      ],
    };
  }

  // 4c. Keyboard & Active Input Control ("আগের লেখাটা মুছে নতুন করে লিখো", "এই মেসেজটা লিখে পাঠানোর আগে আমাকে দেখাও", "Type ...", "Delete text")
  if (/(আগের\s*লেখাটা\s*মুছে|নতুন\s*করে\s*লিখো|লিখে\s*পাঠানোর\s*আগে|আগে\s*আমাকে\s*দেখাও|clear\s+text|delete\s+(?:the\s+)?text|replace\s+text|select\s+all|copy\s+text|paste\s+text)/i.test(raw)) {
    const draftOnly = /(পাঠানোর\s*আগে|আগে\s*আমাকে\s*দেখাও|before\s+sending|show\s+me\s+first|draft)/i.test(raw);
    const isClear = /(clear\s+text|delete\s+(?:the\s+)?text|সব\s*মুছে)/i.test(raw) && !/নতুন\s*করে\s*লিখো/i.test(raw);
    const isCopy = /\bcopy\b/i.test(lower);
    const isPaste = /\bpaste\b/i.test(lower);
    const isSelectAll = /\bselect\s+all\b/i.test(lower);
    const replaceExtract =
      raw.match(/(?:নতুন\s*করে\s*লিখো|replace\s+(?:text\s+)?with|type|write)[:\s]+["“']?(.+?)["”']?$/i) ||
      raw.match(/^["“'](.+?)["”']$/);
    const textToType = replaceExtract ? replaceExtract[1].trim() : '';
    const keyboardMode = isCopy
      ? 'copy'
      : isPaste
        ? 'paste'
        : isSelectAll
          ? 'select_all'
          : isClear
            ? 'clear'
            : 'replace';

    return {
      isDeviceTask: true,
      intentType: 'keyboard_edit',
      taskTitle: draftOnly ? 'Draft Message for Review' : `Keyboard: ${keyboardMode}`,
      targetApp: 'Active Input',
      spokenAck: draftOnly
        ? 'মেসেজ লিখে দিচ্ছি, পাঠানোর আগে আপনাকে দেখাব।'
        : 'অ্যাক্টিভ ইনপুট ফিল্ডে লেখা আপডেট করছি।',
      requiresConfirmation: draftOnly,
      keyboardMode,
      messageText: textToType,
      draftOnly,
      steps: [
        { actionType: 'inspect_input', description: 'Detect focused editable input field', target: 'Active Input', requiresConfirmation: false },
        { actionType: 'keyboard_edit', description: `Apply ${keyboardMode} and verify readback`, target: textToType || keyboardMode, requiresConfirmation: draftOnly },
      ],
    };
  }

  // Bangla quick draft/type: "উজ্জ্বলকে Hi লিখে দাও" (when WhatsApp isn't explicitly mentioned, still support drafting or WhatsApp!)
  const banglaDraft = raw.match(/^(.+?)(?:কে|ke)\s+["“']?(.+?)["”']?\s+(?:লিখে\s+দাও|likhe\s+dao)$/i);
  if (banglaDraft && !/whatsapp|হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ/i.test(raw)) {
    const contactQuery = banglaDraft[1].trim();
    const messageText = banglaDraft[2].trim();
    return {
      isDeviceTask: true,
      intentType: 'send_whatsapp_message',
      taskTitle: `Message draft to ${contactQuery}`,
      targetApp: 'WhatsApp',
      spokenAck: `ঠিক আছে জান, ${contactQuery}-এর জন্য "${messageText}" প্রস্তুত করছি।`,
      requiresConfirmation: true,
      contactQuery,
      messageText,
      draftOnly: true,
      steps: [
        { actionType: 'check_whatsapp', description: 'Verify WhatsApp installed', target: 'WhatsApp', requiresConfirmation: false },
        { actionType: 'resolve_contact', description: `Resolve contact "${contactQuery}" on device`, target: contactQuery, requiresConfirmation: false },
        { actionType: 'open_chat_and_draft', description: `Open chat and prepare "${messageText}"`, target: messageText, requiresConfirmation: false },
        { actionType: 'confirm_send', description: 'Show draft & ask confirmation before Send', target: contactQuery, requiresConfirmation: true },
        { actionType: 'verify_sent', description: 'Verify message sent if confirmed', target: 'WhatsApp', requiresConfirmation: false },
      ],
    };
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

  // 5b. Deep Android Settings ("Open Wi-Fi settings", "Display settings kholo", "Battery settings")
  const settingsMatch = lower.match(/^(?:open\s+)?(wifi|wi-fi|bluetooth|display|accessibility|sound|battery|apps)\s+settings?(?:\s+kholo|\s+open)?$/i);
  if (settingsMatch) {
    const key = settingsMatch[1].replace('wi-fi', 'wifi').toLowerCase() as NonNullable<AutomationPlanResult['systemAction']>;
    return {
      isDeviceTask: true,
      intentType: 'settings_open',
      taskTitle: `Open ${key.toUpperCase()} Settings`,
      targetApp: 'Settings',
      spokenAck: `Opening Android ${key} settings.`,
      requiresConfirmation: false,
      systemAction: key,
      steps: [
        { actionType: 'open_settings', description: `Open Android ${key} settings screen`, target: key, requiresConfirmation: false },
      ],
    };
  }

  // 6. Simple Launch App ("Open WhatsApp", "WhatsApp kholo", "WhatsApp খুলে দাও", "Chrome খোলো")
  const simpleLaunch =
    raw.match(/^(?:open|launch|start)\s+([a-zA-Z0-9\u0980-\u09FF\s._-]{2,32})$/i) ||
    raw.match(/^([a-zA-Z0-9\u0980-\u09FF\s._-]{2,28})\s+(?:kholo|khulo|open\s+koro|open\s+kor|খুলে\s*দাও|খোলো|চালু\s*করো)$/i);
  if (simpleLaunch) {
    const appName = normalizeBanglaAppAlias(simpleLaunch[1]);
    return {
      isDeviceTask: true,
      intentType: 'launch_app',
      taskTitle: `Open ${appName}`,
      targetApp: appName,
      spokenAck: `ঠিক আছে জান, ${appName} খুলছি।`,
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

export function planDeterministic(command: string): AutomationPlanResult | null {
  return tryFastDeterministicPlan(command);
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

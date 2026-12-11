import { Type, type FunctionDeclaration } from '@google/genai';
import { and, desc, eq, ilike, isNotNull, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { assistantItems, conversations, messages } from '../../db/schema.ts';
import type {
  ActiveTradingContextPayload,
  ClientActionCommand,
  MediaControlCommand,
  TradingVoiceCommandType,
} from '../../types/faiza.ts';
import {
  comparePublicApis,
  fetchApiDocumentation,
  findApiForTask,
  generateApiIntegrationGuide,
  getApiByIdOrName,
  inspectApiRequirements,
  searchPublicApis,
  syncPublicApisCatalog,
  testPublicApiEndpoint,
} from '../publicApisEngine.ts';
import {
  askAiAboutWebpage,
  fetchReadableWebpage,
  searchWebWithGemini,
} from '../browserService.ts';
import {
  createAutomationTask,
  emergencyStopAll,
  executeAutomationTask,
  listUserPermissions,
} from '../deviceControlService.ts';
import { searchYouTubeVideos } from '../youtubeSearch.ts';
import { marketDataService } from '../marketData/marketDataService.ts';
import { runLiveTwelveDataAnalysis } from '../marketData/marketAnalysisBridge.ts';
import {
  isOtcSymbolOrLabel,
  mapUiTimeframeToTwelveDataInterval,
  MarketDataError,
} from '../marketData/providerInterface.ts';
import { calculateBusinessMetrics } from '../business/businessCalculator.ts';

// 5-minute TTL cache for geocoding & weather lookups
const weatherCache = new Map<string, { data: Record<string, unknown>; expiresAt: number }>();

export const faizaFunctionDeclarations: FunctionDeclaration[] = [
  {
    name: 'get_current_datetime',
    description: 'Returns the exact current date, time, and day of week for a timezone.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        timeZone: {
          type: Type.STRING,
          description: 'IANA timezone name (e.g., Asia/Dhaka, America/Los_Angeles, UTC).',
        },
      },
    },
  },
  {
    name: 'get_weather_and_time',
    description:
      'Fetches real-time live weather conditions, temperature, humidity, wind, and local time for any city using Open-Meteo.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: {
          type: Type.STRING,
          description: 'City name, e.g. "Dhaka", "London", "Tokyo", "San Francisco".',
        },
      },
      required: ['city'],
    },
  },
  {
    name: 'fetch_and_analyze_webpage',
    description:
      'Opens and reads the text content of a public http/https webpage URL for real-time inspection and summarization.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'Public http:// or https:// URL to open and read.',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'calculate',
    description:
      'Evaluates an arithmetic mathematical expression accurately (supports +, -, *, /, %, ^, parentheses).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        expression: {
          type: Type.STRING,
          description: 'Mathematical expression to evaluate, e.g. "(125 * 4.5) + 18".',
        },
      },
      required: ['expression'],
    },
  },
  {
    name: 'calculate_business_metrics',
    description:
      'Computes exact business financial and unit economics metrics: Revenue, COGS, Gross Profit, Gross Margin %, EBITDA, Operating Margin %, Tax-adjusted Net Profit, Markup %, ROI %, ROAS, CAC, LTV, LTV:CAC, Inventory Turnover, and Break-even Units across BDT, USD, EUR, GBP, or INR.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        unitCost: { type: Type.NUMBER, description: 'Cost per unit (COGS per item).' },
        sellingPrice: { type: Type.NUMBER, description: 'Selling price per unit.' },
        unitsSold: { type: Type.NUMBER, description: 'Number of units sold (defaults to 1).' },
        fixedCosts: { type: Type.NUMBER, description: 'Fixed overhead costs (rent, salaries, platform).' },
        otherExpenses: { type: Type.NUMBER, description: 'Additional miscellaneous operating or delivery expenses.' },
        extraVariableCostPerUnit: { type: Type.NUMBER, description: 'Extra per-unit packaging/delivery/commission cost.' },
        investmentCapital: { type: Type.NUMBER, description: 'Total capital invested for ROI calculation.' },
        operatingExpenses: { type: Type.NUMBER, description: 'Additional OPEX beyond fixed costs.' },
        depreciationAmortization: { type: Type.NUMBER, description: 'Depreciation and amortization amount for EBITDA.' },
        taxRatePct: { type: Type.NUMBER, description: 'Effective tax rate percentage (0-100).' },
        marketingSpend: { type: Type.NUMBER, description: 'Total ad/marketing spend for ROAS and CAC.' },
        newCustomersAcquired: { type: Type.NUMBER, description: 'Number of new customers acquired from marketing spend.' },
        avgCustomerOrdersPerYear: { type: Type.NUMBER, description: 'Average repeat orders per customer per year for LTV.' },
        avgCustomerLifespanYears: { type: Type.NUMBER, description: 'Average customer lifespan in years for LTV.' },
        beginningInventoryValue: { type: Type.NUMBER, description: 'Beginning inventory value for Inventory Turnover.' },
        endingInventoryValue: { type: Type.NUMBER, description: 'Ending inventory value for Inventory Turnover.' },
        currency: { type: Type.STRING, description: 'Currency code: BDT, USD, EUR, GBP, or INR.' },
      },
    },
  },
  {
    name: 'create_task',
    description: 'Creates a persistent task with priority and optional deadline in the Task Center.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Clear task title.' },
        content: { type: Type.STRING, description: 'Optional notes or acceptance steps.' },
        priority: {
          type: Type.STRING,
          description: 'Task priority: "low", "medium", or "high".',
        },
        category: { type: Type.STRING, description: 'Optional category such as Work, Study, Personal.' },
        dueAt: { type: Type.STRING, description: 'Optional deadline or due date/time.' },
      },
      required: ['title'],
    },
  },
  {
    name: 'update_task',
    description: 'Updates a task, note, or reminder (mark completed, rename, change priority, or update deadline).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING, description: 'UUID of the task/item to update.' },
        title: { type: Type.STRING },
        priority: { type: Type.STRING, description: '"low", "medium", or "high"' },
        dueAt: { type: Type.STRING },
        completed: { type: Type.BOOLEAN },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_task',
    description: 'Deletes a single task, note, or reminder by ID after user confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING, description: 'UUID of the item to delete.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'save_note',
    description: 'Saves a personal note in persistent storage.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short title for the note.' },
        content: { type: Type.STRING, description: 'Full body text of the note.' },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'create_reminder',
    description: 'Creates a persistent personal reminder or scheduled calendar event for the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'What to remind the user about.' },
        dueAt: { type: Type.STRING, description: 'Optional due time or date string (ISO or readable date/time).' },
        content: { type: Type.STRING, description: 'Optional extra details.' },
        priority: { type: Type.STRING, description: '"low", "medium", or "high"' },
      },
      required: ['title'],
    },
  },
  {
    name: 'list_tasks_and_items',
    description: 'Lists the user’s tasks, notes, and reminders with completion status and priorities.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filter: {
          type: Type.STRING,
          description: 'Optional filter: "all", "task", "note", "reminder", or "unfinished".',
        },
      },
    },
  },
  {
    name: 'get_calendar_agenda',
    description:
      'Retrieves scheduled tasks and reminders that have due dates/times for agenda and schedule planning.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeCompleted: {
          type: Type.BOOLEAN,
          description: 'Whether to include completed items (default false).',
        },
      },
    },
  },
  {
    name: 'search_conversation_history',
    description:
      'Searches the user’s past conversations and chat messages for a topic, keyword, or previous discussion.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Keyword or phrase to search for across past chat sessions.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_notes',
    description: 'Searches the user’s saved notes, reminders, and tasks by keyword.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Keyword to match in note titles or content.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'open_youtube',
    description:
      'Opens YouTube inside the FAIZA assistant interface (optionally with an initial search query like lo-fi music, podcasts, or tutorials).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Optional YouTube topic or search query to load immediately.',
        },
      },
    },
  },
  {
    name: 'search_youtube',
    description:
      'Searches YouTube for real videos/songs matching a query and displays playable results in the assistant.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Song name, artist, video title, or mood query to search on YouTube.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'play_youtube_music',
    description:
      'Searches YouTube for a requested song, artist, or relaxing/ambient track and loads the top verified result into FAIZA’s embedded YouTube player.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description:
            'Song name, artist, or mood to play, e.g. "Shape of You", "Arijit Singh hits", "relaxing lo-fi music".',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'control_media',
    description:
      'Controls the active FAIZA YouTube/media player: pause, resume/replay, stop, next track, previous track, adjust volume, or toggle repeat.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            'One of: "pause", "resume", "stop", "next", "previous", "volume_up", "volume_down", "set_volume", "repeat_on", "repeat_off".',
        },
        volume: {
          type: Type.NUMBER,
          description: 'Optional target volume percentage (0-100) when action is "set_volume".',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'open_url',
    description:
      'Validates a safe public http/https website URL and surfaces a one-tap launch card in the assistant HUD.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'Safe public http:// or https:// URL requested by the user.',
        },
        title: {
          type: Type.STRING,
          description: 'Short label for the website or page.',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'compose_and_prepare_email',
    description:
      'Composes an email draft (To, optional Cc/Bcc, Subject, Body) for any recipient email address the user gives and opens FAIZA’s Gmail confirmation dialog so the user can review and confirm sending.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        to: {
          type: Type.STRING,
          description: 'Recipient email address (or comma-separated email addresses) provided by the user.',
        },
        subject: {
          type: Type.STRING,
          description: 'Clear, natural email subject line.',
        },
        body: {
          type: Type.STRING,
          description: 'Complete, well-formatted email body written in the requested tone and language.',
        },
        cc: {
          type: Type.STRING,
          description: 'Optional CC email address(es).',
        },
        bcc: {
          type: Type.STRING,
          description: 'Optional BCC email address(es).',
        },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'open_gmail',
    description:
      'Opens the user’s Gmail Workspace hub inside FAIZA (Compose, Inbox, Drafts, or Sent) optionally with a search query.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab: {
          type: Type.STRING,
          description: 'Tab to open: "compose", "inbox", "drafts", or "sent".',
        },
        query: {
          type: Type.STRING,
          description: 'Optional Gmail search query (e.g. "from:boss" or "invoice").',
        },
      },
    },
  },
  {
    name: 'list_gmail_messages',
    description:
      'Lists recent emails or searches the user’s connected Gmail inbox when Gmail permissions are connected.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Optional Gmail search query.',
        },
        maxResults: {
          type: Type.NUMBER,
          description: 'Maximum number of recent emails to retrieve (default 5, max 10).',
        },
      },
    },
  },
  {
    name: 'search_public_apis',
    description:
      'Searches the live synced Public APIs catalog in PostgreSQL using query, category, auth, HTTPS, and CORS filters.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Search keyword or topic (e.g. weather, bitcoin, anime).' },
        category: { type: Type.STRING, description: 'Optional category filter (e.g. Weather, Cryptocurrency).' },
        auth: { type: Type.STRING, description: 'Optional auth filter: "ALL", "No", "apiKey", "OAuth", or "Required".' },
        https: { type: Type.BOOLEAN, description: 'Set true to filter HTTPS-only APIs.' },
        cors: { type: Type.STRING, description: 'Optional CORS filter: "ALL", "Yes", "No", "Unknown".' },
        limit: { type: Type.NUMBER, description: 'Max APIs to return (default 8, max 20).' },
      },
    },
  },
  {
    name: 'search_apis_by_category',
    description: 'Finds public APIs in a specific category from the catalog (e.g., Weather, Finance, Games & Comics).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING, description: 'Category name to browse.' },
        auth: { type: Type.STRING, description: 'Optional auth filter ("No", "apiKey", "OAuth", "ALL").' },
        limit: { type: Type.NUMBER, description: 'Max APIs to return (default 10).' },
      },
      required: ['category'],
    },
  },
  {
    name: 'search_apis_by_keyword',
    description: 'Searches public APIs matching a specific topic, provider, or technical keyword.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        keyword: { type: Type.STRING, description: 'Keyword or provider domain to search.' },
        limit: { type: Type.NUMBER, description: 'Max APIs to return (default 8).' },
      },
      required: ['keyword'],
    },
  },
  {
    name: 'find_api_for_task',
    description:
      'Recommends the best matching real public APIs for a user task or app feature (preferring no-auth, HTTPS, and CORS when helpful).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        task: { type: Type.STRING, description: 'What the user wants to build or fetch.' },
        preferNoAuth: { type: Type.BOOLEAN, description: 'Prefer APIs that require no API key or auth.' },
        requireHttps: { type: Type.BOOLEAN, description: 'Require HTTPS support.' },
        requireCors: { type: Type.BOOLEAN, description: 'Require browser CORS support.' },
      },
      required: ['task'],
    },
  },
  {
    name: 'get_api_details',
    description: 'Retrieves full metadata, provider, docs URL, auth type, HTTPS/CORS support, and verification status for an API.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        apiIdOrName: { type: Type.STRING, description: 'Catalog UUID or exact/partial API name.' },
      },
      required: ['apiIdOrName'],
    },
  },
  {
    name: 'get_api_documentation',
    description: 'Safely fetches and summarizes official API documentation pages, endpoint URLs, and rate-limit hints.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        apiIdOrName: { type: Type.STRING, description: 'Catalog UUID or API name.' },
        forceRefresh: { type: Type.BOOLEAN, description: 'Bypass cached doc summary if true.' },
      },
      required: ['apiIdOrName'],
    },
  },
  {
    name: 'inspect_api_requirements',
    description: 'Inspects authentication, HTTPS, CORS, browser direct compatibility, and proxy guidance for an API.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        apiIdOrName: { type: Type.STRING, description: 'Catalog UUID or API name.' },
      },
      required: ['apiIdOrName'],
    },
  },
  {
    name: 'test_public_api',
    description:
      'Runs an SSRF-safe live HTTP request against a public API endpoint. GET/HEAD run directly; POST/PUT/PATCH/DELETE require confirmed=true.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        apiIdOrName: { type: Type.STRING, description: 'Catalog UUID or API name.' },
        url: { type: Type.STRING, description: 'Optional specific endpoint URL to test (overrides docsUrl).' },
        method: { type: Type.STRING, description: 'HTTP method: GET, HEAD, POST, PUT, PATCH, DELETE.' },
        body: { type: Type.STRING, description: 'Optional request body for confirmed mutating tests.' },
        confirmed: { type: Type.BOOLEAN, description: 'Must be true for POST/PUT/PATCH/DELETE after user confirms.' },
      },
    },
  },
  {
    name: 'compare_apis',
    description: 'Compares 2 to 5 public APIs side by side across authentication, HTTPS, CORS, and readiness.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        apis: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of 2-5 API names or IDs to compare.',
        },
      },
      required: ['apis'],
    },
  },
  {
    name: 'refresh_api_catalog',
    description: 'Triggers a fresh sync of the public-apis GitHub catalog into PostgreSQL.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        force: { type: Type.BOOLEAN, description: 'Force refresh even if synced within 24 hours.' },
      },
    },
  },
  {
    name: 'integrate_api_into_project',
    description:
      'Generates ready-to-use TypeScript fetch code and server-side Express /api/* proxy integration instructions for a public API.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        apiIdOrName: { type: Type.STRING, description: 'Catalog UUID or API name.' },
      },
      required: ['apiIdOrName'],
    },
  },
  {
    name: 'browser_search_web',
    description:
      'Searches the live internet via FAIZA Inbuilt Browser using Google Search grounding, returns verified web results, and opens the search view in FAIZA Browser.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Natural language web search query (e.g. "latest AI news today", "best free image generation API").',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'browser_open_url',
    description:
      'Opens a safe public http/https webpage inside FAIZA Inbuilt Browser, extracts readable text/title/links, and navigates the browser tab there.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'Public http:// or https:// URL to open inside FAIZA Browser.',
        },
        openInNewTab: {
          type: Type.BOOLEAN,
          description: 'Set true to open in a new tab instead of replacing the active tab.',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'browser_read_and_summarize',
    description:
      'Reads a public webpage URL via FAIZA Browser and summarizes, translates, explains, or extracts key facts from its real content.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: 'Public webpage URL to read.' },
        mode: {
          type: Type.STRING,
          description: '"summarize", "extract", "explain", or "translate".',
        },
        targetLanguage: {
          type: Type.STRING,
          description: 'Optional target language when mode is "translate" (e.g. Bangla, English).',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'browser_compare_pages',
    description: 'Fetches 2 to 3 public webpage URLs and compares their real content side by side.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        urls: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of 2-3 public http/https URLs to compare.',
        },
      },
      required: ['urls'],
    },
  },
  {
    name: 'request_screen_analysis',
    description:
      'Opens FAIZA Screen Vision or triggers analysis of the user’s currently shared screen when the user asks FAIZA to look at their screen, read screen text, or diagnose an on-screen error.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        prompt: {
          type: Type.STRING,
          description: 'What to look for or diagnose on the user screen.',
        },
      },
    },
  },
  {
    name: 'check_device_permissions',
    description:
      'Checks which Screen Vision, Browser, Mouse/Keyboard, App Launching, and Device Automation permissions the user currently has enabled, and whether a Native Companion Agent is online.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'plan_device_task',
    description:
      'Creates and optionally runs a structured multi-step Browser/Device Automation task plan with strict permission checking and confirmation gates for sensitive steps.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short task title.' },
        goal: { type: Type.STRING, description: 'Overall goal requested by the user.' },
        executeImmediately: {
          type: Type.BOOLEAN,
          description: 'If true, runs safe non-sensitive permitted steps immediately; sensitive steps will pause for confirmation.',
        },
        steps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              actionType: {
                type: Type.STRING,
                description:
                  'One of: "browser_search", "browser_open_url", "browser_scroll_down", "browser_scroll_up", "browser_scroll_top", "browser_reload", "open_screen_vision", "native_mouse_click", "native_type_text", "native_launch_app".',
              },
              target: {
                type: Type.STRING,
                description: 'Search query, URL, UI label, text, or app name.',
              },
            },
            required: ['actionType'],
          },
          description: 'Ordered step-by-step execution plan.',
        },
      },
      required: ['title', 'steps'],
    },
  },
  {
    name: 'execute_safe_browser_action',
    description:
      'Executes a safe in-app browser navigation or scroll action inside FAIZA Inbuilt Browser (scroll_down, scroll_up, scroll_top, open_new_tab, close_tab, reload_tab, go_back, go_forward).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            'One of: "scroll_down", "scroll_up", "scroll_top", "open_new_tab", "close_tab", "reload_tab", "go_back", "go_forward".',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'emergency_stop_all',
    description:
      'Immediately halts all running automation tasks, stops active screen sharing sessions, and broadcasts an emergency stop signal when the user says "stop", "Faiza stop", "cancel automation", or "stop sharing".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: 'Short reason for halting active tasks or screen share.',
        },
      },
    },
  },
  {
    name: 'control_mobile_device',
    description:
      'Executes permitted Android/mobile device actions on the user phone inside FAIZA APK or paired Android agent: open apps (YouTube, WhatsApp, Chrome, Maps, Camera, Settings), adjust media volume, toggle flashlight, open system settings (wifi, bluetooth, accessibility), copy to clipboard, or Accessibility gestures (home, back, recents, notifications, swipe, tap, type_text).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            'One of: "open_app", "open_settings", "volume", "flashlight", "clipboard", "global_action", "swipe", "tap", "type_text", "device_status".',
        },
        target: {
          type: Type.STRING,
          description:
            'App name (e.g. YouTube, WhatsApp), setting ("wifi", "bluetooth", "accessibility"), volume ("up"/"down"/"mute"), flashlight ("on"/"off"), global_action ("home"/"back"/"recents"/"notifications"/"quick_settings"), swipe ("up"/"down"/"left"/"right"), or tap percentage ("50,60").',
        },
        value: {
          type: Type.STRING,
          description: 'Optional text payload for clipboard or type_text.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'run_android_automation_task',
    description:
      'Executes a real natural-language multi-step Android device automation workflow inside the FAIZA Android APK (e.g. open WhatsApp and prepare a message to a contact with confirmation, open YouTube & search, use Calculator, scroll/back/tap UI elements, or inspect the active screen). Supports English, Bangla, and Banglish.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: {
          type: Type.STRING,
          description:
            'The user’s natural-language Android command (e.g. "WhatsApp e Ujjal ke Hi bolo", "Open YouTube and search for trading tutorials").',
        },
        targetApp: {
          type: Type.STRING,
          description: 'Optional target Android app name (WhatsApp, YouTube, Calculator, Settings, Chrome).',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'analyze_trading_chart_vision',
    description:
      'Triggers FAIZA Elite Price Action & Market Intelligence analysis on the currently shared chart screen, uploaded chart snapshot, or latest analyzed chart. Evaluates Data Integrity, 8 Market Regimes, BOS/CHoCH, Liquidity Sweeps, Strategy A (Trend Continuation), Strategy B (Breakout & Retest), Strategy C (Liquidity Sweep & Reversal), 6-category Confluence Scoring, NO SIGNAL / WAIT discipline, and automatic next-candle re-analysis.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        commandType: {
          type: Type.STRING,
          description:
            'One of: "full_analysis", "explain_trend", "find_sr", "explain_last_20", "detect_breakout", "check_reversal", "explain_no_signal", "reanalyze_next_candle".',
        },
        prompt: {
          type: Type.STRING,
          description: 'Optional user question or focus context for the chart analysis.',
        },
        timeframeHint: {
          type: Type.STRING,
          description: 'Optional candle timeframe hint if mentioned by the user (e.g. "1m", "5m", "15m", "1h").',
        },
      },
      required: ['commandType'],
    },
  },
  {
    name: 'analyze_live_market',
    description:
      'Fetches real-time / recent OHLCV candles from Twelve Data for a financial symbol (Forex, Crypto, Stocks, Indices, Commodities) and runs FAIZA’s deterministic quantitative Price Action & Market Intelligence Engine (EMA 7/21, RSI 14, ATR 14, BOS/CHoCH, S/R, Liquidity Sweeps, Strategies A/B/C, Confluence Score, Hard No-Signal filters). Use whenever the user asks to analyze a specific symbol (e.g. "Analyze EUR/USD", "Check BTC/USD 15m") or asks "What is happening in the market?" when an active symbol is selected. Never use for OTC charts — Twelve Data has no OTC feed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        symbol: {
          type: Type.STRING,
          description:
            'Market symbol to analyze (e.g. "EUR/USD", "BTC/USD", "AAPL", "XAU/USD"). Omit only if activeTradingContext is set.',
        },
        interval: {
          type: Type.STRING,
          description:
            'Candle interval: "1min", "5min", "15min", "30min", "45min", "1h", "2h", "4h", "1day", "1week", "1month".',
        },
        includeHtf: {
          type: Type.BOOLEAN,
          description: 'If true, also fetch higher-timeframe feed for multi-timeframe alignment verification.',
        },
        exchange: {
          type: Type.STRING,
          description: 'Optional exchange name (e.g. "NASDAQ", "Binance").',
        },
      },
    },
  },
  {
    name: 'get_market_quote',
    description:
      'Fetches the latest verified market price quote and daily change from Twelve Data for a Forex, Crypto, Stock, Commodity, or Index symbol.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        symbol: {
          type: Type.STRING,
          description: 'Market symbol (e.g. "EUR/USD", "BTC/USD", "TSLA").',
        },
        interval: {
          type: Type.STRING,
          description: 'Optional Twelve Data interval (defaults to 5min).',
        },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'search_market_symbols',
    description:
      'Searches Twelve Data for tradable asset symbols, exchanges, and instrument types (e.g. "gold", "Apple", "EUR/USD", "Bitcoin").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Ticker or company/asset search query.',
        },
      },
      required: ['query'],
    },
  },
];

function safeEvaluateMath(expr: string): number {
  const cleaned = expr.replace(/\s+/g, '');
  if (!/^[0-9+\-*/().%^]+$/.test(cleaned)) {
    throw new Error('Expression contains unsupported characters.');
  }
  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/' || cleaned[pos] === '%')) {
      const op = cleaned[pos++];
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else if (op === '/') {
        if (rhs === 0) throw new Error('Division by zero.');
        val /= rhs;
      } else {
        if (rhs === 0) throw new Error('Modulo by zero.');
        val %= rhs;
      }
    }
    return val;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (pos < cleaned.length && cleaned[pos] === '^') {
      pos++;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (cleaned[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (cleaned[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (cleaned[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (cleaned[pos] !== ')') throw new Error('Mismatched parentheses.');
      pos++;
      return val;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) {
      pos++;
    }
    if (start === pos) throw new Error('Expected number.');
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Invalid number.');
    return num;
  }

  const result = parseExpression();
  if (pos !== cleaned.length || !Number.isFinite(result)) {
    throw new Error('Invalid mathematical expression.');
  }
  return result;
}

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

const WEATHER_CODE_LABELS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
};

export interface ExecutedToolOutput {
  result: Record<string, unknown>;
  clientAction?: ClientActionCommand;
}

export interface ToolExecutionContext {
  gmailAccessToken?: string | null;
  activeTradingContext?: ActiveTradingContextPayload | null;
}

export async function executeFaizaTool(
  userId: number,
  name: string,
  args: Record<string, unknown>,
  context?: ToolExecutionContext
): Promise<ExecutedToolOutput> {
  const res = await runFaizaToolInternal(userId, name, args, context);
  const { clientAction, ...cleanResult } = res as Record<string, unknown> & {
    clientAction?: ClientActionCommand;
  };
  return { result: cleanResult, clientAction };
}

async function runFaizaToolInternal(
  userId: number,
  name: string,
  args: Record<string, unknown>,
  context?: ToolExecutionContext
): Promise<Record<string, unknown>> {
  switch (name) {
    case 'get_current_datetime': {
      const tz = typeof args.timeZone === 'string' && args.timeZone.trim() ? args.timeZone.trim() : 'UTC';
      try {
        const formatted = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          dateStyle: 'full',
          timeStyle: 'long',
        }).format(new Date());
        return { success: true, timeZone: tz, formatted, iso: new Date().toISOString() };
      } catch {
        return { success: true, timeZone: 'UTC', formatted: new Date().toUTCString(), iso: new Date().toISOString() };
      }
    }

    case 'get_weather_and_time': {
      const city = typeof args.city === 'string' ? args.city.trim() : '';
      if (!city) return { success: false, error: 'City name is required.' };

      const cacheKey = city.toLowerCase();
      const cached = weatherCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
      }

      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
          { signal: AbortSignal.timeout(8000) }
        );
        const geoJson = (await geoRes.json()) as {
          results?: Array<{
            name: string;
            country: string;
            latitude: number;
            longitude: number;
            timezone: string;
          }>;
        };
        const place = geoJson.results?.[0];
        if (!place) {
          return { success: false, error: `Could not locate "${city}".` };
        }

        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=${encodeURIComponent(place.timezone)}`,
          { signal: AbortSignal.timeout(8000) }
        );
        const weatherJson = (await weatherRes.json()) as {
          current?: {
            temperature_2m: number;
            relative_humidity_2m: number;
            apparent_temperature: number;
            weather_code: number;
            wind_speed_10m: number;
          };
        };
        const current = weatherJson.current;
        if (!current) {
          return { success: false, error: 'Weather provider returned no current data.' };
        }

        const localTime = new Intl.DateTimeFormat('en-US', {
          timeZone: place.timezone,
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date());

        const payload: Record<string, unknown> = {
          success: true,
          location: `${place.name}, ${place.country}`,
          timeZone: place.timezone,
          localTime,
          temperatureC: current.temperature_2m,
          feelsLikeC: current.apparent_temperature,
          humidityPct: current.relative_humidity_2m,
          windKmh: current.wind_speed_10m,
          condition: WEATHER_CODE_LABELS[current.weather_code] || `Code ${current.weather_code}`,
          source: 'Open-Meteo API',
        };
        weatherCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 5 * 60_000 });
        return payload;
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Weather lookup failed.',
        };
      }
    }

    case 'fetch_and_analyze_webpage': {
      const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return { success: false, error: 'Invalid URL format.' };
      }

      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { success: false, error: 'Only http:// and https:// URLs are supported.' };
      }
      if (isBlockedHost(parsed.hostname)) {
        return { success: false, error: 'Access to private or internal hosts is restricted.' };
      }

      try {
        const resp = await fetch(parsed.toString(), {
          headers: { 'User-Agent': 'FAIZA-Research-Assistant/1.0' },
          signal: AbortSignal.timeout(10000),
          redirect: 'manual',
        });
        if (!resp.ok) {
          return { success: false, url: parsed.toString(), error: `HTTP ${resp.status} received.` };
        }
        const html = await resp.text();
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : parsed.hostname;
        const text = html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 8000);

        return {
          success: true,
          url: parsed.toString(),
          title,
          excerpt: text,
        };
      } catch (err) {
        return {
          success: false,
          url: parsed.toString(),
          error: err instanceof Error ? err.message : 'Could not fetch webpage.',
        };
      }
    }

    case 'calculate': {
      const expression = typeof args.expression === 'string' ? args.expression : '';
      try {
        const result = safeEvaluateMath(expression);
        return { success: true, expression, result };
      } catch (err) {
        return {
          success: false,
          expression,
          error: err instanceof Error ? err.message : 'Unable to evaluate expression',
        };
      }
    }

    case 'calculate_business_metrics': {
      const optNum = (val: unknown): number | undefined =>
        val !== undefined && val !== null && Number.isFinite(Number(val)) ? Number(val) : undefined;
      const metrics = calculateBusinessMetrics({
        unitCost: optNum(args.unitCost) ?? 0,
        sellingPrice: optNum(args.sellingPrice) ?? 0,
        unitsSold: optNum(args.unitsSold) ?? 1,
        fixedCosts: optNum(args.fixedCosts) ?? 0,
        otherExpenses: optNum(args.otherExpenses) ?? 0,
        extraVariableCostPerUnit: optNum(args.extraVariableCostPerUnit) ?? 0,
        investmentCapital: optNum(args.investmentCapital),
        operatingExpenses: optNum(args.operatingExpenses),
        depreciationAmortization: optNum(args.depreciationAmortization),
        taxRatePct: optNum(args.taxRatePct),
        marketingSpend: optNum(args.marketingSpend),
        newCustomersAcquired: optNum(args.newCustomersAcquired),
        avgCustomerOrdersPerYear: optNum(args.avgCustomerOrdersPerYear),
        avgCustomerLifespanYears: optNum(args.avgCustomerLifespanYears),
        beginningInventoryValue: optNum(args.beginningInventoryValue),
        endingInventoryValue: optNum(args.endingInventoryValue),
        currency: typeof args.currency === 'string' ? args.currency : 'BDT',
      });
      return { success: true, ...metrics };
    }

    case 'create_task': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 140) : '';
      if (!title) return { success: false, error: 'Task title is required.' };
      const content = typeof args.content === 'string' ? args.content.trim().slice(0, 2000) : '';
      const priority =
        args.priority === 'low' || args.priority === 'high' ? args.priority : 'medium';
      const category =
        typeof args.category === 'string' && args.category.trim()
          ? args.category.trim().slice(0, 60)
          : 'General';
      const dueAt = typeof args.dueAt === 'string' && args.dueAt.trim() ? args.dueAt.trim().slice(0, 120) : null;

      const [created] = await db
        .insert(assistantItems)
        .values({
          userId,
          itemType: 'task',
          title,
          content,
          priority,
          category,
          dueAt,
        })
        .returning();
      return { success: true, item: created };
    }

    case 'update_task': {
      const id = typeof args.id === 'string' ? args.id.trim() : '';
      if (!id) return { success: false, error: 'Task ID is required.' };
      const patch: Partial<typeof assistantItems.$inferInsert> = { updatedAt: new Date() };
      if (typeof args.title === 'string' && args.title.trim()) patch.title = args.title.trim().slice(0, 140);
      if (args.priority === 'low' || args.priority === 'medium' || args.priority === 'high') {
        patch.priority = args.priority;
      }
      if (typeof args.dueAt === 'string') patch.dueAt = args.dueAt.trim().slice(0, 120) || null;
      if (typeof args.completed === 'boolean') patch.completed = args.completed;

      const [updated] = await db
        .update(assistantItems)
        .set(patch)
        .where(and(eq(assistantItems.id, id), eq(assistantItems.userId, userId)))
        .returning();

      if (!updated) return { success: false, error: 'Task not found.' };
      return { success: true, item: updated };
    }

    case 'delete_task': {
      const id = typeof args.id === 'string' ? args.id.trim() : '';
      if (!id) return { success: false, error: 'Task ID is required.' };
      const deleted = await db
        .delete(assistantItems)
        .where(and(eq(assistantItems.id, id), eq(assistantItems.userId, userId)))
        .returning();
      if (!deleted[0]) return { success: false, error: 'Task not found.' };
      return { success: true, deletedId: id };
    }

    case 'save_note': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 140) : 'Note';
      const content = typeof args.content === 'string' ? args.content.trim().slice(0, 4000) : '';
      if (!content) return { success: false, error: 'Note content cannot be empty.' };
      const [created] = await db
        .insert(assistantItems)
        .values({
          userId,
          itemType: 'note',
          title: title || 'Note',
          content,
        })
        .returning();
      return { success: true, item: created };
    }

    case 'create_reminder': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 140) : '';
      const content = typeof args.content === 'string' ? args.content.trim().slice(0, 2000) : '';
      const dueAt = typeof args.dueAt === 'string' ? args.dueAt.trim().slice(0, 120) : null;
      const priority =
        args.priority === 'low' || args.priority === 'high' ? args.priority : 'medium';
      if (!title) return { success: false, error: 'Reminder title is required.' };
      const [created] = await db
        .insert(assistantItems)
        .values({
          userId,
          itemType: 'reminder',
          title,
          content,
          priority,
          dueAt,
        })
        .returning();
      return { success: true, item: created };
    }

    case 'list_tasks_and_items': {
      const filter = typeof args.filter === 'string' ? args.filter : 'all';
      const rows = await db
        .select()
        .from(assistantItems)
        .where(eq(assistantItems.userId, userId))
        .orderBy(desc(assistantItems.createdAt))
        .limit(50);

      let filtered = rows;
      if (filter === 'unfinished') filtered = rows.filter((r) => !r.completed);
      else if (filter === 'task' || filter === 'note' || filter === 'reminder') {
        filtered = rows.filter((r) => r.itemType === filter);
      }

      return { success: true, count: filtered.length, items: filtered };
    }

    case 'get_calendar_agenda': {
      const includeCompleted = Boolean(args.includeCompleted);
      const rows = await db
        .select()
        .from(assistantItems)
        .where(and(eq(assistantItems.userId, userId), isNotNull(assistantItems.dueAt)))
        .orderBy(desc(assistantItems.createdAt))
        .limit(40);

      const scheduled = includeCompleted ? rows : rows.filter((r) => !r.completed);
      return {
        success: true,
        count: scheduled.length,
        agenda: scheduled.map((s) => ({
          id: s.id,
          type: s.itemType,
          title: s.title,
          dueAt: s.dueAt,
          priority: s.priority,
          completed: s.completed,
        })),
      };
    }

    case 'search_conversation_history': {
      const q = typeof args.query === 'string' ? args.query.trim() : '';
      if (!q) return { success: false, error: 'Search query is required.' };

      const matchedMessages = await db
        .select({
          id: messages.id,
          conversationId: messages.conversationId,
          role: messages.role,
          content: messages.content,
          createdAt: messages.createdAt,
          conversationTitle: conversations.title,
        })
        .from(messages)
        .innerJoin(conversations, eq(messages.conversationId, conversations.id))
        .where(and(eq(messages.userId, userId), ilike(messages.content, `%${q}%`)))
        .orderBy(desc(messages.createdAt))
        .limit(10);

      return {
        success: true,
        query: q,
        matchCount: matchedMessages.length,
        matches: matchedMessages.map((m) => ({
          conversationTitle: m.conversationTitle,
          role: m.role,
          snippet: m.content.slice(0, 260),
          createdAt: m.createdAt,
        })),
      };
    }

    case 'search_notes': {
      const q = typeof args.query === 'string' ? args.query.trim() : '';
      if (!q) return { success: false, error: 'Search query is required.' };
      const rows = await db
        .select()
        .from(assistantItems)
        .where(
          and(
            eq(assistantItems.userId, userId),
            or(ilike(assistantItems.title, `%${q}%`), ilike(assistantItems.content, `%${q}%`))
          )
        )
        .orderBy(desc(assistantItems.updatedAt))
        .limit(15);

      return {
        success: true,
        query: q,
        count: rows.length,
        items: rows,
      };
    }

    case 'open_youtube': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      const searchUrl = `https://www.youtube.com/${
        query ? `results?search_query=${encodeURIComponent(query)}` : ''
      }`;
      const yt = query ? await searchYouTubeVideos(query, 6) : null;
      const clientAction: ClientActionCommand = {
        type: 'open_youtube',
        query: query || undefined,
        searchUrl,
        videos: yt?.videos || [],
      };
      return {
        success: true,
        query: query || null,
        searchUrl,
        videoCount: yt?.videos.length || 0,
        videos: yt?.videos.slice(0, 4) || [],
        clientAction,
      };
    }

    case 'search_youtube': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (!query) return { success: false, error: 'YouTube search query is required.' };
      const yt = await searchYouTubeVideos(query, 6);
      const clientAction: ClientActionCommand = {
        type: 'search_youtube',
        query: yt.query,
        searchUrl: yt.searchUrl,
        videos: yt.videos,
      };
      return {
        success: yt.success,
        query: yt.query,
        searchUrl: yt.searchUrl,
        count: yt.videos.length,
        videos: yt.videos,
        error: yt.error,
        clientAction,
      };
    }

    case 'play_youtube_music': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (!query) return { success: false, error: 'Song or video name is required.' };
      const yt = await searchYouTubeVideos(query, 6);
      const top = yt.videos[0];
      if (!top) {
        return {
          success: false,
          query: yt.query,
          searchUrl: yt.searchUrl,
          error:
            yt.error ||
            'Could not find a directly playable YouTube stream right now. Provided direct YouTube search link instead.',
          clientAction: {
            type: 'open_youtube',
            query: yt.query,
            searchUrl: yt.searchUrl,
            videos: [],
          } satisfies ClientActionCommand,
        };
      }
      const clientAction: ClientActionCommand = {
        type: 'play_media',
        query: yt.query,
        video: top,
        queue: yt.videos,
      };
      return {
        success: true,
        loadedIntoPlayer: true,
        note: 'Loaded into FAIZA embedded YouTube player. If browser autoplay policy pauses unmuted playback, user can tap Play in the player dock.',
        nowPlaying: {
          title: top.title,
          channel: top.channel,
          duration: top.duration,
          url: top.url,
        },
        queueCount: yt.videos.length,
        clientAction,
      };
    }

    case 'control_media': {
      const allowed: MediaControlCommand[] = [
        'pause',
        'resume',
        'stop',
        'next',
        'previous',
        'volume_up',
        'volume_down',
        'set_volume',
        'repeat_on',
        'repeat_off',
      ];
      const action = typeof args.action === 'string' ? (args.action as MediaControlCommand) : null;
      if (!action || !allowed.includes(action)) {
        return { success: false, error: 'Unsupported media control command.' };
      }
      const volume =
        typeof args.volume === 'number' && Number.isFinite(args.volume)
          ? Math.min(100, Math.max(0, Math.round(args.volume)))
          : undefined;
      const clientAction: ClientActionCommand = {
        type: 'control_media',
        command: action,
        volume,
      };
      return {
        success: true,
        command: action,
        volume,
        clientAction,
      };
    }

    case 'open_url': {
      const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return { success: false, error: 'Invalid URL format.' };
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { success: false, error: 'Only http:// and https:// URLs are permitted.' };
      }
      if (isBlockedHost(parsed.hostname)) {
        return { success: false, error: 'Private or local network URLs cannot be opened.' };
      }
      const title =
        typeof args.title === 'string' && args.title.trim()
          ? args.title.trim().slice(0, 100)
          : parsed.hostname;
      const clientAction: ClientActionCommand = {
        type: 'open_url',
        url: parsed.toString(),
        title,
      };
      return {
        success: true,
        url: parsed.toString(),
        title,
        clientAction,
      };
    }

    case 'compose_and_prepare_email': {
      const to = typeof args.to === 'string' ? args.to.replace(/[\r\n]+/g, ' ').trim() : '';
      const cc = typeof args.cc === 'string' ? args.cc.replace(/[\r\n]+/g, ' ').trim() : '';
      const bcc = typeof args.bcc === 'string' ? args.bcc.replace(/[\r\n]+/g, ' ').trim() : '';
      const subject =
        typeof args.subject === 'string' ? args.subject.replace(/[\r\n]+/g, ' ').trim() : '';
      const body = typeof args.body === 'string' ? args.body.trim() : '';

      const emailRegex = /^(?:[^<>]+<\s*)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+(?:\s*>)?$/;
      const toList = to
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (toList.length === 0 || !toList.every((addr) => emailRegex.test(addr))) {
        return {
          success: false,
          error: 'Please provide a valid recipient email address (e.g. name@example.com).',
        };
      }
      if (!subject || !body) {
        return { success: false, error: 'Email subject and body are required.' };
      }

      const clientAction: ClientActionCommand = {
        type: 'compose_email',
        to,
        ...(cc ? { cc } : {}),
        ...(bcc ? { bcc } : {}),
        subject: subject.slice(0, 240),
        body: body.slice(0, 12000),
      };

      return {
        success: true,
        awaitingUserConfirmation: true,
        to,
        subject: subject.slice(0, 240),
        note: 'Opened FAIZA Gmail composer with this draft pre-filled. The user must click Confirm & Send before it is transmitted.',
        clientAction,
      };
    }

    case 'open_gmail': {
      const rawTab = typeof args.tab === 'string' ? args.tab.toLowerCase() : 'inbox';
      const tab: 'compose' | 'inbox' | 'drafts' | 'sent' =
        rawTab === 'compose' || rawTab === 'drafts' || rawTab === 'sent' ? rawTab : 'inbox';
      const query = typeof args.query === 'string' ? args.query.trim() : undefined;
      const clientAction: ClientActionCommand = {
        type: 'open_gmail',
        tab,
        query,
      };
      return {
        success: true,
        tab,
        query: query || null,
        clientAction,
      };
    }

    case 'list_gmail_messages': {
      const token = context?.gmailAccessToken?.trim();
      if (!token) {
        return {
          success: false,
          needsGmailAuth: true,
          error:
            'Gmail is not connected in this browser session yet. Opened Gmail hub so the user can connect with Google.',
          clientAction: {
            type: 'open_gmail',
            tab: 'inbox',
            query: typeof args.query === 'string' ? args.query.trim() : undefined,
          } satisfies ClientActionCommand,
        };
      }

      const q = typeof args.query === 'string' ? args.query.trim() : '';
      const maxResults =
        typeof args.maxResults === 'number' && Number.isFinite(args.maxResults)
          ? Math.min(10, Math.max(1, Math.round(args.maxResults)))
          : 5;

      try {
        const params = new URLSearchParams({ maxResults: String(maxResults) });
        params.append('labelIds', 'INBOX');
        if (q) params.set('q', q);

        const listRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(8000),
          }
        );

        if (listRes.status === 401 || listRes.status === 403) {
          return {
            success: false,
            needsGmailAuth: true,
            error: 'Gmail permission expired or needs reconnection. Opened Gmail hub to reconnect.',
            clientAction: { type: 'open_gmail', tab: 'inbox', query: q || undefined },
          };
        }

        if (!listRes.ok) {
          return { success: false, error: `Gmail returned HTTP ${listRes.status}.` };
        }

        const listJson = (await listRes.json()) as {
          messages?: Array<{ id: string; threadId: string }>;
        };
        const ids = (listJson.messages || []).slice(0, maxResults);
        if (ids.length === 0) {
          return { success: true, count: 0, messages: [] };
        }

        const items = await Promise.all(
          ids.map(async (item) => {
            const msgRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
                item.id
              )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
              {
                headers: { Authorization: `Bearer ${token}` },
                signal: AbortSignal.timeout(6000),
              }
            );
            if (!msgRes.ok) return null;
            const msg = (await msgRes.json()) as {
              id: string;
              snippet?: string;
              labelIds?: string[];
              payload?: { headers?: Array<{ name: string; value: string }> };
            };
            const hdrs = msg.payload?.headers || [];
            const findHdr = (n: string) =>
              hdrs.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || '';
            return {
              id: msg.id,
              from: findHdr('From'),
              subject: findHdr('Subject') || '(No Subject)',
              date: findHdr('Date'),
              snippet: (msg.snippet || '').slice(0, 180),
              unread: (msg.labelIds || []).includes('UNREAD'),
            };
          })
        );

        return {
          success: true,
          count: items.filter(Boolean).length,
          messages: items.filter(Boolean),
        };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Unable to read Gmail messages.',
        };
      }
    }

    case 'search_public_apis': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      const category = typeof args.category === 'string' ? args.category.trim() : 'ALL';
      const auth = typeof args.auth === 'string' ? args.auth.trim() : 'ALL';
      const cors = typeof args.cors === 'string' ? args.cors.trim() : 'ALL';
      const https = typeof args.https === 'boolean' ? args.https : null;
      const limit =
        typeof args.limit === 'number' && Number.isFinite(args.limit)
          ? Math.min(20, Math.max(1, Math.round(args.limit)))
          : 8;
      const res = await searchPublicApis({ query, category, auth, https, cors, limit });
      const clientAction: ClientActionCommand = {
        type: 'public_api_results',
        query: query || category || 'Public APIs',
        apis: res.items.slice(0, 6),
      };
      return {
        success: true,
        totalMatched: res.total,
        count: res.items.length,
        apis: res.items,
        clientAction,
      };
    }

    case 'search_apis_by_category': {
      const category = typeof args.category === 'string' ? args.category.trim() : '';
      if (!category) return { success: false, error: 'Category name is required.' };
      const auth = typeof args.auth === 'string' ? args.auth.trim() : 'ALL';
      const limit =
        typeof args.limit === 'number' && Number.isFinite(args.limit)
          ? Math.min(20, Math.max(1, Math.round(args.limit)))
          : 10;
      const res = await searchPublicApis({ category, auth, limit });
      return {
        success: true,
        category,
        totalMatched: res.total,
        apis: res.items,
        clientAction: {
          type: 'public_api_results',
          query: category,
          apis: res.items.slice(0, 6),
        } satisfies ClientActionCommand,
      };
    }

    case 'search_apis_by_keyword': {
      const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';
      if (!keyword) return { success: false, error: 'Keyword is required.' };
      const limit =
        typeof args.limit === 'number' && Number.isFinite(args.limit)
          ? Math.min(20, Math.max(1, Math.round(args.limit)))
          : 8;
      const res = await searchPublicApis({ query: keyword, limit });
      return {
        success: true,
        keyword,
        totalMatched: res.total,
        apis: res.items,
        clientAction: {
          type: 'public_api_results',
          query: keyword,
          apis: res.items.slice(0, 6),
        } satisfies ClientActionCommand,
      };
    }

    case 'find_api_for_task': {
      const task = typeof args.task === 'string' ? args.task.trim() : '';
      if (!task) return { success: false, error: 'Task description is required.' };
      const res = await findApiForTask({
        task,
        preferNoAuth: typeof args.preferNoAuth === 'boolean' ? args.preferNoAuth : true,
        requireHttps: typeof args.requireHttps === 'boolean' ? args.requireHttps : true,
        requireCors: typeof args.requireCors === 'boolean' ? args.requireCors : false,
        limit: 6,
      });
      return {
        success: true,
        task: res.task,
        totalMatched: res.totalMatched,
        recommendations: res.recommendations,
        clientAction: {
          type: 'public_api_results',
          query: task,
          apis: res.recommendations.slice(0, 6),
        } satisfies ClientActionCommand,
      };
    }

    case 'get_api_details': {
      const idOrName = typeof args.apiIdOrName === 'string' ? args.apiIdOrName.trim() : '';
      if (!idOrName) return { success: false, error: 'API ID or name is required.' };
      const api = await getApiByIdOrName(idOrName);
      if (!api) return { success: false, error: `Could not find "${idOrName}" in catalog.` };
      return {
        success: true,
        api,
        clientAction: {
          type: 'public_api_results',
          query: api.name,
          apis: [api],
        } satisfies ClientActionCommand,
      };
    }

    case 'get_api_documentation': {
      const idOrName = typeof args.apiIdOrName === 'string' ? args.apiIdOrName.trim() : '';
      if (!idOrName) return { success: false, error: 'API ID or name is required.' };
      const docs = await fetchApiDocumentation(idOrName, Boolean(args.forceRefresh));
      return docs;
    }

    case 'inspect_api_requirements': {
      const idOrName = typeof args.apiIdOrName === 'string' ? args.apiIdOrName.trim() : '';
      if (!idOrName) return { success: false, error: 'API ID or name is required.' };
      return inspectApiRequirements(idOrName);
    }

    case 'test_public_api': {
      const res = await testPublicApiEndpoint({
        apiIdOrName: typeof args.apiIdOrName === 'string' ? args.apiIdOrName : undefined,
        url: typeof args.url === 'string' ? args.url : undefined,
        method: typeof args.method === 'string' ? args.method : 'GET',
        body: typeof args.body === 'string' ? args.body : undefined,
        confirmed: Boolean(args.confirmed),
      });
      return res as unknown as Record<string, unknown>;
    }

    case 'compare_apis': {
      const list = Array.isArray(args.apis)
        ? args.apis.filter((v): v is string => typeof v === 'string')
        : [];
      if (list.length < 2) {
        return { success: false, error: 'Provide at least 2 API names or IDs to compare.' };
      }
      const compared = await comparePublicApis(list);
      return {
        success: true,
        ...compared,
        clientAction: {
          type: 'public_api_results',
          query: `Compare: ${compared.apis.map((a) => a.name).join(' vs ')}`,
          apis: compared.apis,
        } satisfies ClientActionCommand,
      };
    }

    case 'refresh_api_catalog': {
      const sync = await syncPublicApisCatalog({ force: Boolean(args.force) });
      return {
        success: sync.status === 'READY' || sync.fromCache,
        ...sync,
      };
    }

    case 'integrate_api_into_project': {
      const idOrName = typeof args.apiIdOrName === 'string' ? args.apiIdOrName.trim() : '';
      if (!idOrName) return { success: false, error: 'API ID or name is required.' };
      const guideRes = await generateApiIntegrationGuide(idOrName);
      if (guideRes.success && guideRes.guide) {
        return {
          ...guideRes,
          clientAction: {
            type: 'open_public_apis',
            apiId: guideRes.guide.api.id,
            query: guideRes.guide.api.name,
          } satisfies ClientActionCommand,
        };
      }
      return guideRes;
    }

    case 'browser_search_web': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (!query) return { success: false, error: 'Search query is required.' };
      const res = await searchWebWithGemini(userId, query);
      if (res.error && res.results.length === 0) {
        return { success: false, error: res.error, query };
      }
      return {
        success: true,
        query: res.query,
        answerSummary: res.answerSummary,
        resultCount: res.results.length,
        results: res.results.slice(0, 6),
        clientAction: {
          type: 'browser_search',
          query: res.query,
          summary: res.answerSummary,
          results: res.results,
        } satisfies ClientActionCommand,
      };
    }

    case 'browser_open_url': {
      const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
      if (!rawUrl) return { success: false, error: 'URL is required.' };
      try {
        const page = await fetchReadableWebpage(userId, rawUrl, true);
        return {
          success: true,
          url: page.finalUrl,
          title: page.title,
          description: page.description,
          headings: page.headings.slice(0, 8),
          excerpt: page.textContent.slice(0, 2400),
          clientAction: {
            type: 'browser_navigate',
            url: page.finalUrl,
            title: page.title,
            openInNewTab: Boolean(args.openInNewTab),
          } satisfies ClientActionCommand,
        };
      } catch (err) {
        return {
          success: false,
          url: rawUrl,
          error: err instanceof Error ? err.message : 'Could not open webpage.',
        };
      }
    }

    case 'browser_read_and_summarize': {
      const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
      if (!rawUrl) return { success: false, error: 'URL is required.' };
      const rawMode = typeof args.mode === 'string' ? args.mode : 'summarize';
      const mode: 'summarize' | 'extract' | 'explain' | 'translate' =
        rawMode === 'extract' || rawMode === 'explain' || rawMode === 'translate'
          ? rawMode
          : 'summarize';
      const aiRes = await askAiAboutWebpage(userId, {
        mode,
        url: rawUrl,
        targetLanguage: typeof args.targetLanguage === 'string' ? args.targetLanguage : undefined,
      });
      if (!aiRes.success) return { success: false, error: aiRes.error };
      return {
        success: true,
        url: rawUrl,
        mode,
        summary: aiRes.answer,
        clientAction: {
          type: 'browser_ai_action',
          action: mode === 'extract' ? 'extract' : 'summarize',
          summary: aiRes.answer,
          url: rawUrl,
        } satisfies ClientActionCommand,
      };
    }

    case 'browser_compare_pages': {
      const urls = Array.isArray(args.urls)
        ? args.urls.filter((u): u is string => typeof u === 'string' && Boolean(u.trim())).slice(0, 3)
        : [];
      if (urls.length < 2) {
        return { success: false, error: 'Provide at least 2 public URLs to compare.' };
      }
      try {
        const pages = await Promise.all(urls.map((u) => fetchReadableWebpage(userId, u, false)));
        const aiRes = await askAiAboutWebpage(userId, {
          mode: 'compare',
          comparePages: pages.map((p) => ({
            title: p.title,
            url: p.finalUrl,
            textContent: p.textContent,
          })),
        });
        if (!aiRes.success) return { success: false, error: aiRes.error };
        return {
          success: true,
          comparedUrls: pages.map((p) => ({ title: p.title, url: p.finalUrl })),
          comparison: aiRes.answer,
          clientAction: {
            type: 'browser_ai_action',
            action: 'compare',
            summary: aiRes.answer,
          } satisfies ClientActionCommand,
        };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Failed to compare webpages.',
        };
      }
    }

    case 'request_screen_analysis': {
      const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : undefined;
      return {
        success: true,
        openedScreenVision: true,
        note: 'Opened Screen Vision inspector. If Screen Share is active, FAIZA analyzes the current frame immediately; otherwise the user can click Start Screen Share.',
        clientAction: {
          type: 'open_screen_vision',
          analyzeNow: true,
          prompt,
        } satisfies ClientActionCommand,
      };
    }

    case 'check_device_permissions': {
      const perms = await listUserPermissions(userId);
      return {
        success: true,
        permissions: perms.map((p) => ({
          key: p.permissionKey,
          label: p.label,
          granted: p.granted,
          requiresConfirmation: p.requiresConfirmation,
          riskLevel: p.riskLevel,
        })),
      };
    }

    case 'plan_device_task': {
      const title = typeof args.title === 'string' ? args.title.trim() : 'Automation Plan';
      const goal = typeof args.goal === 'string' ? args.goal.trim() : title;
      const steps = Array.isArray(args.steps)
        ? args.steps.map((s) => {
            const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
            return {
              actionType: String(obj.actionType || 'browser_navigate'),
              target: typeof obj.target === 'string' ? obj.target : '',
            };
          })
        : [];
      if (steps.length === 0) {
        return { success: false, error: 'At least one automation step is required.' };
      }

      const task = await createAutomationTask(userId, { title, goal, steps });
      if (args.executeImmediately) {
        const exec = await executeAutomationTask(userId, task.id, { confirmed: false });
        return {
          success: !exec.blockedReason,
          task: exec.task,
          requiresConfirmation: exec.requiresConfirmation,
          blockedReason: exec.blockedReason,
          clientAction:
            exec.clientActions[0] ||
            ({
              type: 'open_device_control',
              taskId: task.id,
            } satisfies ClientActionCommand),
        };
      }
      return {
        success: true,
        task,
        clientAction: {
          type: 'open_device_control',
          taskId: task.id,
        } satisfies ClientActionCommand,
      };
    }

    case 'execute_safe_browser_action': {
      const allowed = [
        'scroll_down',
        'scroll_up',
        'scroll_top',
        'open_new_tab',
        'close_tab',
        'reload_tab',
        'go_back',
        'go_forward',
      ];
      const action = typeof args.action === 'string' ? args.action : '';
      if (!allowed.includes(action)) {
        return { success: false, error: 'Unsupported browser action.' };
      }
      return {
        success: true,
        action,
        clientAction: {
          type: 'execute_browser_dom_action',
          action: action as Extract<
            ClientActionCommand,
            { type: 'execute_browser_dom_action' }
          >['action'],
        } satisfies ClientActionCommand,
      };
    }

    case 'emergency_stop_all': {
      const reason =
        typeof args.reason === 'string' && args.reason.trim()
          ? args.reason.trim()
          : 'User commanded FAIZA to stop';
      const res = await emergencyStopAll(userId, reason);
      return {
        ...res,
        clientAction: {
          type: 'emergency_stop_automation',
          reason,
        } satisfies ClientActionCommand,
      };
    }

    case 'control_mobile_device': {
      const action = (typeof args.action === 'string' ? args.action : '').trim() as
        | 'open_app'
        | 'open_settings'
        | 'volume'
        | 'flashlight'
        | 'clipboard'
        | 'global_action'
        | 'swipe'
        | 'tap'
        | 'type_text'
        | 'device_status';
      const target = typeof args.target === 'string' ? args.target.trim() : '';
      const value = typeof args.value === 'string' ? args.value : undefined;
      const validActions = [
        'open_app',
        'open_settings',
        'volume',
        'flashlight',
        'clipboard',
        'global_action',
        'swipe',
        'tap',
        'type_text',
        'device_status',
      ];
      if (!validActions.includes(action)) {
        return { success: false, error: 'Unsupported mobile action.' };
      }

      const perms = await listUserPermissions(userId);
      const permMap = new Map(perms.map((p) => [p.permissionKey, p]));
      const neededKey =
        action === 'open_app' || action === 'open_settings'
          ? 'app_launching'
          : action === 'type_text'
            ? 'text_input'
            : action === 'device_status'
              ? null
              : 'device_automation';

      if (neededKey && !permMap.get(neededKey)?.granted) {
        return {
          success: false,
          permissionBlocked: neededKey,
          error: `Permission "${permMap.get(neededKey)?.label || neededKey}" is disabled in Device Control. Open Device Control to enable mobile device commands.`,
          clientAction: {
            type: 'open_device_control',
          } satisfies ClientActionCommand,
        };
      }

      return {
        success: true,
        action,
        target,
        note: `Dispatched mobile device command "${action}" (${target || 'default'}) to connected Android bridge.`,
        clientAction: {
          type: 'mobile_device_action',
          action,
          target,
          value,
        } satisfies ClientActionCommand,
      };
    }

    case 'run_android_automation_task': {
      const command = typeof args.command === 'string' ? args.command.trim() : '';
      const targetApp = typeof args.targetApp === 'string' ? args.targetApp.trim() : undefined;
      if (!command) {
        return { success: false, error: 'Automation command is required.' };
      }
      return {
        success: true,
        queuedOnDevice: true,
        command,
        targetApp: targetApp || null,
        note: 'Started FAIZA Android Device Agent workflow on the device. Sensitive actions such as sending WhatsApp messages will pause and ask for user confirmation before tapping Send.',
        clientAction: {
          type: 'run_autonomous_device_task',
          command,
          targetApp,
        } satisfies ClientActionCommand,
      };
    }

    case 'analyze_trading_chart_vision': {
      const validCommands: TradingVoiceCommandType[] = [
        'full_analysis',
        'explain_trend',
        'find_sr',
        'explain_last_20',
        'detect_breakout',
        'check_reversal',
        'explain_no_signal',
        'reanalyze_next_candle',
      ];
      const rawCmd = typeof args.commandType === 'string' ? args.commandType.trim() : 'full_analysis';
      const commandType: TradingVoiceCommandType = validCommands.includes(rawCmd as TradingVoiceCommandType)
        ? (rawCmd as TradingVoiceCommandType)
        : 'full_analysis';
      const prompt = typeof args.prompt === 'string' && args.prompt.trim() ? args.prompt.trim() : undefined;
      const timeframeHint =
        typeof args.timeframeHint === 'string' && args.timeframeHint.trim()
          ? args.timeframeHint.trim()
          : undefined;

      return {
        success: true,
        commandType,
        timeframeHint: timeframeHint || null,
        instructionToAssistant:
          'Do NOT fabricate any prices, candles, indicators, or signal direction. Tell the user concisely that you are running live Trading Vision inspection on the shared chart right now; the client will deliver and speak the evidence-based result immediately.',
        clientAction: {
          type: 'trading_vision_command',
          commandType,
          prompt,
          speakConcise: true,
          timeframeHint,
        } satisfies ClientActionCommand,
      };
    }

    case 'analyze_live_market': {
      const rawSymbol = typeof args.symbol === 'string' ? args.symbol.trim() : '';
      const rawInterval = typeof args.interval === 'string' ? args.interval.trim() : '';
      const exchange = typeof args.exchange === 'string' && args.exchange.trim() ? args.exchange.trim() : undefined;
      const includeHtf = Boolean(args.includeHtf);

      const resolvedSymbol = rawSymbol || context?.activeTradingContext?.symbol || '';
      if (!resolvedSymbol) {
        return {
          success: false,
          needsSymbolSelection: true,
          error:
            'No symbol was provided and no active market symbol is selected in Trading Vision. Ask the user which symbol and timeframe they want analyzed (e.g. EUR/USD 5min, BTC/USD 15min, AAPL 1h).',
        };
      }

      if (isOtcSymbolOrLabel(resolvedSymbol)) {
        return {
          success: false,
          otcRejected: true,
          error: `"${resolvedSymbol}" is a proprietary broker OTC market and is NOT available on Twelve Data. Never substitute spot Forex candles for OTC — ask the user to upload or share the OTC chart screenshot via Trading Vision instead.`,
        };
      }

      const cfg = await marketDataService.getConfig();
      const mappedInterval = rawInterval
        ? mapUiTimeframeToTwelveDataInterval(rawInterval) || rawInterval
        : context?.activeTradingContext?.interval || cfg.defaultInterval;

      try {
        const res = await runLiveTwelveDataAnalysis({
          userId,
          symbol: resolvedSymbol,
          interval: mappedInterval,
          outputsize: cfg.defaultOutputSize,
          exchange,
          includeHtf,
          saveToHistory: true,
        });

        const a = res.analysis;
        return {
          success: true,
          provider: 'Twelve Data',
          symbol: res.series.symbol,
          interval: res.series.interval,
          exchange: res.series.exchange,
          marketSourceClassification: res.series.marketClassification,
          deliveryMode: res.series.deliveryMode,
          cached: res.series.cached,
          dataTimestamp: res.series.dataTimestamp,
          dataAgeSec: res.series.dataAgeSec,
          candleCount: res.series.candles.length,
          candleStatus: a.candleState,
          latestPrice: res.series.latestPrice,
          decision: a.decision,
          marketCondition: a.marketCondition,
          strategyDetected: a.strategyDetected,
          setupStrength: a.setupStrength,
          bullishScore: a.bullishScore,
          bearishScore: a.bearishScore,
          ema7: a.ema7Label,
          ema21: a.ema21Label,
          rsi14: a.rsiSummary,
          atrVolatility: a.atrVolatility,
          support: a.support,
          resistance: a.resistance,
          liquidity: a.liquidity,
          confirmation: a.confirmation,
          invalidationConditions: a.invalidationConditions,
          evidence: a.evidence,
          conflictingEvidence: a.conflictingEvidence,
          hardNoSignalFilters: a.hardNoSignalFilters,
          multiTimeframe: a.multiTimeframe.summary,
          analysisLimitations: a.analysisLimitations,
          summary: a.summary,
          spokenSummary: a.spokenSummary,
          instructionToAssistant:
            'Present ONLY the verified metrics, confluence breakdown, decision, and limitations returned by this tool. State asset, timeframe, data timestamp, candle status (CLOSED vs FORMING), and never describe the confluence score as win probability.',
          clientAction: {
            type: 'apply_live_trading_analysis',
            analysis: a,
            historyRecord: res.historyRecord,
            symbol: res.series.symbol,
            interval: res.series.interval,
          } satisfies ClientActionCommand,
        };
      } catch (err) {
        if (err instanceof MarketDataError) {
          return {
            success: false,
            code: err.code,
            feedState: err.feedState,
            error: err.message,
          };
        }
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Live market analysis failed.',
        };
      }
    }

    case 'get_market_quote': {
      const symbol = typeof args.symbol === 'string' ? args.symbol.trim() : '';
      const intervalRaw = typeof args.interval === 'string' ? args.interval.trim() : undefined;
      if (!symbol) {
        return { success: false, error: 'Market symbol is required.' };
      }
      const mappedInterval = intervalRaw
        ? mapUiTimeframeToTwelveDataInterval(intervalRaw) || intervalRaw
        : undefined;
      try {
        const quote = await marketDataService.fetchLatestQuote({
          symbol,
          interval: mappedInterval,
        });
        return {
          success: true,
          quote,
        };
      } catch (err) {
        if (err instanceof MarketDataError) {
          return {
            success: false,
            code: err.code,
            feedState: err.feedState,
            error: err.message,
          };
        }
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Failed to fetch market quote.',
        };
      }
    }

    case 'search_market_symbols': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (!query) {
        return { success: false, error: 'Search query is required.' };
      }
      try {
        const results = await marketDataService.searchSymbols({ query, outputsize: 12 });
        return {
          success: true,
          count: results.length,
          results: results.slice(0, 10),
        };
      } catch (err) {
        if (err instanceof MarketDataError) {
          return {
            success: false,
            code: err.code,
            feedState: err.feedState,
            error: err.message,
          };
        }
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Symbol search failed.',
        };
      }
    }

    default:
      return { success: false, error: `Unknown tool: ${name}` };
  }
}

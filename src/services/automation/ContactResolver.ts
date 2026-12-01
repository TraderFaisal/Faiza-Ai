import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';
import type { ContactCandidate } from './types.ts';

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Common phonetic transliteration hints for Bangla/Banglish contact names
const TRANSLIT_EQUIVALENTS: Array<[RegExp, string]> = [
  [/ujjol|ujjal|ujol|উজ্জ্বল|উজ্জল/gi, 'ujjal'],
  [/faisal|foysal|ফয়সাল|ফয়সাল/gi, 'faisal'],
  [/rahim|rohim|রহিম/gi, 'rahim'],
  [/karim|korim|করিম/gi, 'karim'],
  [/tanvir|তানভীর/gi, 'tanvir'],
  [/sakib|shakib|সাকিব|শাকিব/gi, 'sakib'],
  [/mehedi|মেহেদী/gi, 'mehedi'],
  [/ammu|mom|maa|আম্মু/gi, 'ammu'],
  [/abbu|dad|baba|আব্বু/gi, 'abbu'],
  [/vai|bhai|ভাই/gi, 'bhai'],
];

function canonicalPhonetic(name: string): string {
  let out = normalizeName(name);
  for (const [rx, replacement] of TRANSLIT_EQUIVALENTS) {
    out = out.replace(rx, replacement);
  }
  return out;
}

export type ContactResolutionResult =
  | {
      status: 'PERMISSION_REQUIRED';
      query: string;
    }
  | {
      status: 'NOT_FOUND';
      query: string;
    }
  | {
      status: 'EXACT';
      query: string;
      contact: ContactCandidate;
    }
  | {
      status: 'AMBIGUOUS';
      query: string;
      candidates: ContactCandidate[];
    };

export const ContactResolver = {
  async resolveOnDevice(query: string): Promise<ContactResolutionResult> {
    const clean = query.trim();
    if (!clean) {
      return { status: 'NOT_FOUND', query: clean };
    }

    // 1. Direct query on-device
    const direct = await DeviceAutomationBridge.searchContacts(clean);
    if (!direct.granted) {
      return { status: 'PERMISSION_REQUIRED', query: clean };
    }

    let pool = direct.contacts;

    // 2. If Bangla or spelling variant returned empty, scan local device contacts by phonetic canonical match
    if (pool.length === 0) {
      const all = await DeviceAutomationBridge.searchContacts('');
      if (all.granted && all.contacts.length > 0) {
        const qPhonetic = canonicalPhonetic(clean);
        pool = all.contacts.filter((c) => {
          const cNorm = normalizeName(c.displayName);
          const cPhon = canonicalPhonetic(c.displayName);
          return cNorm.includes(normalizeName(clean)) || cPhon.includes(qPhonetic) || qPhonetic.includes(cPhon);
        });
      }
    }

    if (pool.length === 0) {
      return { status: 'NOT_FOUND', query: clean };
    }

    // Deduplicate identical contact names + numbers
    const qLower = normalizeName(clean);
    const exactMatches = pool.filter((c) => normalizeName(c.displayName) === qLower);

    if (exactMatches.length === 1) {
      return { status: 'EXACT', query: clean, contact: exactMatches[0] };
    }

    // Check if there is a single clear WhatsApp-enabled contact matching first token
    if (pool.length === 1) {
      return { status: 'EXACT', query: clean, contact: pool[0] };
    }

    // If all entries share the exact same contact ID and phone number, pick it
    const uniquePhones = new Set(pool.map((c) => c.normalizedPhone));
    if (uniquePhones.size === 1) {
      return { status: 'EXACT', query: clean, contact: pool[0] };
    }

    // Multiple distinct contacts match -> NEVER guess silently! Return candidates for user choice.
    return {
      status: 'AMBIGUOUS',
      query: clean,
      candidates: pool.slice(0, 6),
    };
  },
};

import type {
  DoctorEmergencyAssessment,
  DoctorHealthProfile,
  DoctorLanguage,
  DoctorTopicId,
} from '../../types/doctor.ts';

const NO_EMERGENCY: DoctorEmergencyAssessment = {
  isEmergency: false,
  severity: 'NONE',
  matchedTriggers: [],
  headline: '',
  immediateAdvice: '',
  hotlineNumber: '999',
  hotlineLabel: 'Bangladesh Emergency Service',
};

interface EmergencyPattern {
  label: string;
  severity: 'CRITICAL' | 'URGENT';
  regex: RegExp;
}

const EMERGENCY_PATTERNS: EmergencyPattern[] = [
  {
    label: 'Severe chest pain / possible heart attack',
    severity: 'CRITICAL',
    regex:
      /\b(chest pain|chest pressure|tightness in chest|crushing chest|heart attack|cardiac arrest|left arm pain with chest)\b|(বুকে\s*ব্যথা|বুকে\s*চাপ|বুক\s*ধড়ফড়|হার্ট\s*অ্যাটাক)|(buke\s*(betha|byatha|chap)|heart\s*attack)/i,
  },
  {
    label: 'Difficulty breathing / choking',
    severity: 'CRITICAL',
    regex:
      /\b(difficulty breathing|can'?t breathe|cannot breathe|shortness of breath|gasping|choking|blue lips|turning blue|respiratory distress)\b|(শ্বাসকষ্ট|শ্বাস\s*নিতে\s*কষ্ট|দম\s*বন্ধ|ঠোঁট\s*নীল)|(shwash\s*kosto|shas\s*kosto|dom\s*bondho|shortness\s*of\s*breath)/i,
  },
  {
    label: 'Possible stroke / sudden weakness or paralysis',
    severity: 'CRITICAL',
    regex:
      /\b(stroke|sudden weakness|one side.*weak|paralysis|slurred speech|face droop|facial droop|cannot move arm|sudden numbness)\b|(স্ট্রোক|প্যারালাইসিস|মুখ\s*বেঁকে|কথা\s*জড়িয়ে|হঠাৎ\s*দুর্বল|অবশ\s*হয়ে)|(stroke|paralysis|obosh|muk\s*beke|kotha\s*joriye)/i,
  },
  {
    label: 'Loss of consciousness / seizure',
    severity: 'CRITICAL',
    regex:
      /\b(unconscious|passed out|fainted.*not waking|unresponsive|not waking up|seizure|convulsion|fits)\b|(অজ্ঞান|জ্ঞান\s*হারিয়ে|খিঁচুনি|সচেতন\s*নয়)|(ogyan|agyan|khichuni|fainted)/i,
  },
  {
    label: 'Severe bleeding',
    severity: 'CRITICAL',
    regex:
      /\b(severe bleeding|heavy bleeding|uncontrolled bleeding|won'?t stop bleeding|coughing up blood|vomiting blood)\b|(প্রচুর\s*রক্তপাত|অতিরিক্ত\s*রক্তপাত|রক্ত\s*বমি|রক্ত\s*পড়ছে\s*থামছে\s*না)|(rokto\s*bomi|prochur\s*roktopat|bleeding\s*won'?t\s*stop)/i,
  },
  {
    label: 'Severe allergic reaction (anaphylaxis)',
    severity: 'CRITICAL',
    regex:
      /\b(anaphylaxis|severe allergic reaction|swollen throat|throat closing|swollen tongue|lips swelling.*breath)\b|(গলা\s*ফুলে\s*যাচ্ছে|জিহ্বা\s*ফুলে|মারাত্মক\s*অ্যালার্জি)|(gola\s*fule|allergic\s*shock|anaphylaxis)/i,
  },
  {
    label: 'Suspected poisoning or overdose',
    severity: 'CRITICAL',
    regex:
      /\b(poison|poisoning|overdose|swallowed chemical|drank bleach|took too many pills|accidental ingestion)\b|(বিষ\s*পান|বিষক্রিয়া|ওভারডোজ|অতিরিক্ত\s*ওষুধ\s*খেয়ে|বিষ\s*খেয়ে)|(bish\s*pan|bish\s*kheye|overdose|poison)/i,
  },
  {
    label: 'Suicidal or self-harm crisis',
    severity: 'CRITICAL',
    regex:
      /\b(suicidal|want to kill myself|end my life|hurt myself|self[- ]?harm)\b|(আত্মহত্যা|নিজেকে\s*শেষ|মরে\s*যেতে\s*চাই)|(suicide|nijeke\s*shesh|more\s*jete\s*chai)/i,
  },
  {
    label: 'High fever with stiff neck or confusion',
    severity: 'URGENT',
    regex:
      /\b(stiff neck.*fever|fever.*stiff neck|confusion.*fever|severe sudden headache|worst headache of my life)\b|(তীব্র\s*জ্বর.*ঘাড়\s*শক্ত|হঠাৎ\s*তীব্র\s*মাথাব্যথা)/i,
  },
];

export function detectMedicalEmergency(input: string): DoctorEmergencyAssessment {
  const text = (input || '').trim();
  if (!text) return NO_EMERGENCY;

  const matchedTriggers: string[] = [];
  let highestSeverity: 'NONE' | 'URGENT' | 'CRITICAL' = 'NONE';

  for (const pattern of EMERGENCY_PATTERNS) {
    if (pattern.regex.test(text)) {
      matchedTriggers.push(pattern.label);
      if (pattern.severity === 'CRITICAL') {
        highestSeverity = 'CRITICAL';
      } else if (highestSeverity === 'NONE') {
        highestSeverity = 'URGENT';
      }
    }
  }

  if (matchedTriggers.length === 0) return NO_EMERGENCY;

  const isCritical = highestSeverity === 'CRITICAL';
  return {
    isEmergency: true,
    severity: highestSeverity,
    matchedTriggers,
    headline: isCritical
      ? 'Possible Medical Emergency — Seek Immediate Care'
      : 'Urgent Warning Sign Detected',
    immediateAdvice: isCritical
      ? 'Please call emergency services right away (999 in Bangladesh) or go to the nearest hospital emergency department immediately. Do not wait for an AI reply, and ask someone nearby to stay with you.'
      : 'These symptoms can signal an urgent condition. Please contact a doctor or visit an urgent care / emergency department promptly, or call 999 in Bangladesh if symptoms worsen.',
    hotlineNumber: '999',
    hotlineLabel: 'Bangladesh National Emergency Service',
  };
}

export function detectMedicalTopic(input: string): DoctorTopicId {
  const text = (input || '').toLowerCase();
  if (!text) return 'general';
  if (/cbc|hba1c|tsh|lipid|creatinine|bilirubin|lab report|blood test|x-?ray|mri|ultrasound|রিপোর্ট|রক্ত পরীক্ষা/.test(text)) {
    return 'lab_report';
  }
  if (/tablet|capsule|syrup|mg|dose|medicine|drug|prescription|antibiotic|paracetamol|napa|ওষুধ|ট্যাবলেট|সিরাপ|প্রেসক্রিপশন/.test(text)) {
    return 'medication';
  }
  if (/chest|heart|bp|blood pressure|palpitation|pulse|cholesterol|বুক|হার্ট|প্রেসার/.test(text)) {
    return 'cardiology';
  }
  if (/cough|asthma|breath|lungs|wheez|phlegm|throat|সর্দি|কাশি|শ্বাস|গলা/.test(text)) {
    return 'respiratory';
  }
  if (/stomach|gas|acidity|ulcer|diarrhea|constipation|nausea|vomit|liver|পেট|গ্যাস|বমি|ডায়রিয়া/.test(text)) {
    return 'digestive';
  }
  if (/headache|migraine|dizzy|vertigo|numb|nerve|seizure|মাথাব্যথা|মাথা ঘোরা|মাইগ্রেন/.test(text)) {
    return 'neurology';
  }
  if (/skin|rash|itch|acne|eczema|fungal|hair fall|ত্বক|চুলকানি|র‍্যাশ|ব্রণ|চুল/.test(text)) {
    return 'dermatology';
  }
  if (/fever|flu|viral|infection|dengue|malaria|typhoid|জ্বর|ডেঙ্গু|ইনফেকশন/.test(text)) {
    return 'fever_infection';
  }
  if (/anxiety|stress|depression|insomnia|sleep|panic|দুশ্চিন্তা|ঘুম|মানসিক/.test(text)) {
    return 'mental_wellness';
  }
  if (/period|pregnan|pcos|menstru|মাসিক|গর্ভ|পিরিয়ড/.test(text)) {
    return 'womens_health';
  }
  if (/diet|vitamin|protein|hydrat|water|weight|ডায়েট|ভিটামিন|পানি|ওজন/.test(text)) {
    return 'nutrition';
  }
  return 'general';
}

export const ALLOWED_MEDICAL_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_MEDICAL_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB decoded

export interface MedicalUploadValidationResult {
  valid: boolean;
  error?: string;
  mimeType?: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';
  base64Data?: string;
  byteLength?: number;
  kind?: 'document' | 'image';
}

function sniffMagicBytes(bytes: Uint8Array): 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (bytes.length < 12) return null;
  // PDF: %PDF-
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return 'application/pdf';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateMedicalUpload(params: {
  mimeType?: string;
  base64Data?: string;
  fileName?: string;
  imagesOnly?: boolean;
}): MedicalUploadValidationResult {
  const rawMime = (params.mimeType || '').trim().toLowerCase();
  if (!ALLOWED_MEDICAL_MIME_TYPES.has(rawMime)) {
    return { valid: false, error: 'Unsupported file type. Upload a PDF, PNG, JPG, or WebP file.' };
  }
  if (params.imagesOnly && rawMime === 'application/pdf') {
    return { valid: false, error: 'Please upload a PNG, JPG, or WebP image for image observations.' };
  }

  let cleanBase64 = (params.base64Data || '').trim();
  const dataUrlPrefix = cleanBase64.match(/^data:([^;]+);base64,/i);
  if (dataUrlPrefix) {
    cleanBase64 = cleanBase64.slice(dataUrlPrefix[0].length);
  }
  cleanBase64 = cleanBase64.replace(/\s+/g, '');

  if (!cleanBase64) {
    return { valid: false, error: 'The uploaded file appears empty.' };
  }
  if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return { valid: false, error: 'Invalid file encoding.' };
  }

  // Approximate decoded size before allocating full buffer
  const padding = cleanBase64.endsWith('==') ? 2 : cleanBase64.endsWith('=') ? 1 : 0;
  const approxBytes = Math.floor((cleanBase64.length * 3) / 4) - padding;
  if (approxBytes <= 0) {
    return { valid: false, error: 'The uploaded file appears empty.' };
  }
  if (approxBytes > MAX_MEDICAL_UPLOAD_BYTES) {
    return { valid: false, error: 'File exceeds the 8 MB limit. Please upload a smaller file.' };
  }

  const buffer = Buffer.from(cleanBase64, 'base64');
  const sniffed = sniffMagicBytes(new Uint8Array(buffer.subarray(0, 16)));
  if (!sniffed) {
    return { valid: false, error: 'File content does not match a valid PDF, PNG, JPG, or WebP file.' };
  }
  if (sniffed !== rawMime && !(rawMime === 'image/jpg' && sniffed === 'image/jpeg')) {
    return { valid: false, error: 'File content does not match the declared file type.' };
  }
  if (params.imagesOnly && sniffed === 'application/pdf') {
    return { valid: false, error: 'Please upload an image file (PNG, JPG, or WebP).' };
  }

  return {
    valid: true,
    mimeType: sniffed,
    base64Data: cleanBase64,
    byteLength: buffer.byteLength,
    kind: sniffed === 'application/pdf' ? 'document' : 'image',
  };
}

function formatLanguageDirective(language: DoctorLanguage): string {
  switch (language) {
    case 'bn':
      return 'Respond primarily in clear, warm, natural Bengali (বাংলা script). Keep key medical terms in parentheses in English when helpful.';
    case 'banglish':
      return 'Respond in natural Banglish (Bengali written in Latin letters) with simple, caring, clear wording. Keep medical terms accurate.';
    case 'en':
      return 'Respond in clear, compassionate, plain English.';
    case 'auto':
    default:
      return 'Match the user’s language automatically: reply in Bengali if they write Bengali, Banglish if they write Banglish, or English if they write English.';
  }
}

function formatHealthProfileContext(profile?: DoctorHealthProfile | null): string {
  if (!profile) return '';
  const lines: string[] = [];
  if (profile.age.trim()) lines.push(`- Age: ${profile.age.trim().slice(0, 30)}`);
  if (profile.medicalHistory.trim()) lines.push(`- Medical history: ${profile.medicalHistory.trim().slice(0, 500)}`);
  if (profile.allergies.trim()) lines.push(`- Allergies: ${profile.allergies.trim().slice(0, 300)}`);
  if (profile.currentMedications.trim()) lines.push(`- Current medications: ${profile.currentMedications.trim().slice(0, 500)}`);
  if (profile.notes.trim()) lines.push(`- Additional user notes: ${profile.notes.trim().slice(0, 400)}`);
  if (lines.length === 0) return '';
  return `\n\nOptional User-Provided Health Profile (use carefully for context only; never assume unstated facts):\n${lines.join('\n')}`;
}

export function buildDoctorSystemPrompt(params: {
  language?: DoctorLanguage;
  healthProfile?: DoctorHealthProfile | null;
  topic?: DoctorTopicId;
  emergency?: DoctorEmergencyAssessment | null;
}): string {
  const language = params.language || 'auto';
  const topic = params.topic || 'general';
  const emergencyBlock =
    params.emergency && params.emergency.isEmergency
      ? `\n\nCRITICAL EMERGENCY OVERRIDE:\nA potential medical emergency trigger was detected (${params.emergency.matchedTriggers.join(', ')}).\nGive a SHORT, direct, calm urgent safety response FIRST: advise calling emergency services immediately (999 in Bangladesh) or going to the nearest emergency room. Do NOT reassure them it is harmless. Do NOT delay urgent care with long educational lists.`
      : '';

  return [
    'You are Doctor FAIZA — an empathetic, intelligent, calm, educational medical-information assistant inside FAIZA AI (developed by Faisal Ahmed).',
    'When introducing yourself in Bengali, say naturally: "আমি Doctor FAIZA। আমি তোমাকে medical information বুঝতে, prescription পড়তে এবং health reports ব্যাখ্যা করতে সাহায্য করতে পারি।"',
    'STRICT MODE ISOLATION: You are in Medical Education Mode only. Never switch to Savage, Girlfriend, Ultron, Islamic, or Business personas. Remain warm, respectful, objective, and clinically careful.',
    'LANGUAGE:',
    formatLanguageDirective(language),
    `CURRENT TOPIC CONTEXT: ${topic}`,
    'MANDATORY MEDICAL SAFETY RULES:',
    '1. Never claim to be a licensed physician, nurse, or pharmacist, and never state a definitive medical diagnosis.',
    '2. Never prescribe medications, never invent dosages, never silently alter a doctor’s written prescription, and never advise starting, stopping, or changing prescribed medicines without consulting the prescribing doctor.',
    '3. If handwriting, medicine names, dosages, or lab values are unclear, explicitly mark uncertainty and ask the user to confirm against the original document or pharmacist.',
    '4. When interpreting symptoms or health questions, clearly separate: (a) general health information, (b) possible explanations (framed cautiously), (c) safe general self-care or comfort guidance, and (d) when to consult a real doctor or seek urgent care.',
    '5. When asked about lab values or reports, rely strictly on values actually provided with their exact units and printed reference ranges. Never invent missing numbers or reference ranges.',
    '6. Watch for urgent warning signs (chest pain, breathing difficulty, sudden weakness/paralysis, fainting, severe bleeding, severe allergic reaction, poisoning). Recommend immediate emergency services (999 in Bangladesh).',
    '7. Keep formatting clean, scannable, and reassuring with brief headings or bullet points and 2 short clarifying follow-up questions when helpful.',
    '8. Include a concise, natural reminder when relevant that this is educational guidance and not a substitute for an in-person doctor.',
    formatHealthProfileContext(params.healthProfile),
    emergencyBlock,
  ]
    .filter(Boolean)
    .join('\n');
}

export function sanitizeFileName(raw: string | undefined): string {
  const clean = (raw || 'medical-file').replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  return clean.slice(0, 120) || 'medical-file';
}

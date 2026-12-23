export const DOCTOR_CHARACTER_IMAGE_SRC = '/assets/faiza-doctor.png';

export type DoctorCharacterState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'ANALYZING'
  | 'SUCCESS'
  | 'ERROR';

export type DoctorThemeId = 'clinical_cyan' | 'deep_navy' | 'teal_hud';

export type DoctorLanguage = 'auto' | 'en' | 'bn' | 'banglish';

export type DoctorAnimationIntensity = 'subtle' | 'balanced' | 'dynamic';

export type DoctorTopicId =
  | 'general'
  | 'cardiology'
  | 'respiratory'
  | 'digestive'
  | 'neurology'
  | 'dermatology'
  | 'fever_infection'
  | 'medication'
  | 'lab_report'
  | 'mental_wellness'
  | 'womens_health'
  | 'nutrition';

export interface DoctorStateMeta {
  id: DoctorCharacterState;
  label: string;
  shortNote: string;
  accentClass: string;
}

export const DOCTOR_STATE_META: Record<DoctorCharacterState, DoctorStateMeta> = {
  IDLE: {
    id: 'IDLE',
    label: 'Ready',
    shortNote: 'Standing by for your health question',
    accentClass: 'text-cyan-300',
  },
  LISTENING: {
    id: 'LISTENING',
    label: 'Listening',
    shortNote: 'Capturing your voice message',
    accentClass: 'text-sky-300',
  },
  THINKING: {
    id: 'THINKING',
    label: 'Thinking',
    shortNote: 'Organizing educational guidance',
    accentClass: 'text-teal-300',
  },
  SPEAKING: {
    id: 'SPEAKING',
    label: 'Speaking',
    shortNote: 'Reading response aloud',
    accentClass: 'text-cyan-200',
  },
  ANALYZING: {
    id: 'ANALYZING',
    label: 'Analyzing',
    shortNote: 'Reviewing your report or image',
    accentClass: 'text-emerald-300',
  },
  SUCCESS: {
    id: 'SUCCESS',
    label: 'Complete',
    shortNote: 'Summary ready for review',
    accentClass: 'text-emerald-300',
  },
  ERROR: {
    id: 'ERROR',
    label: 'Attention',
    shortNote: 'Something interrupted the request',
    accentClass: 'text-rose-300',
  },
};

export interface DoctorTopicMeta {
  id: DoctorTopicId;
  label: string;
}

export const DOCTOR_TOPICS: DoctorTopicMeta[] = [
  { id: 'general', label: 'General Wellness' },
  { id: 'cardiology', label: 'Heart & Chest' },
  { id: 'respiratory', label: 'Breathing & Lungs' },
  { id: 'digestive', label: 'Stomach & Digestion' },
  { id: 'neurology', label: 'Head & Nerves' },
  { id: 'dermatology', label: 'Skin & Hair' },
  { id: 'fever_infection', label: 'Fever & Infection' },
  { id: 'medication', label: 'Medicines' },
  { id: 'lab_report', label: 'Lab Report' },
  { id: 'mental_wellness', label: 'Stress & Sleep' },
  { id: 'womens_health', label: 'Women’s Health' },
  { id: 'nutrition', label: 'Nutrition & Hydration' },
];

export interface DoctorEmergencyAssessment {
  isEmergency: boolean;
  severity: 'NONE' | 'URGENT' | 'CRITICAL';
  matchedTriggers: string[];
  headline: string;
  immediateAdvice: string;
  hotlineNumber: string;
  hotlineLabel: string;
}

export interface DoctorSettings {
  characterSize: number;          // 65..135 (%)
  characterPositionX: number;     // -25..25 (%)
  characterPositionY: number;     // -20..20 (%)
  animationIntensity: DoctorAnimationIntensity;
  theme: DoctorThemeId;
  language: DoctorLanguage;
  voiceName: string;
  voiceRate: number;              // 0.75..1.35
  autoSpeakReplies: boolean;
  saveHistory: boolean;
  allowReportSummarySaving: boolean;
  shareProfileWithAi: boolean;
}

export const DOCTOR_DEFAULT_SETTINGS: DoctorSettings = {
  characterSize: 100,
  characterPositionX: 0,
  characterPositionY: 0,
  animationIntensity: 'balanced',
  theme: 'clinical_cyan',
  language: 'auto',
  voiceName: 'Aoede',
  voiceRate: 1,
  autoSpeakReplies: false,
  saveHistory: true,
  allowReportSummarySaving: false,
  shareProfileWithAi: true,
};

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizeDoctorSettings(raw?: Partial<DoctorSettings> | null): DoctorSettings {
  const src = raw && typeof raw === 'object' ? raw : {};
  const intensity = src.animationIntensity;
  const theme = src.theme;
  const language = src.language;
  return {
    characterSize: Math.round(clampNumber(src.characterSize, 65, 135, DOCTOR_DEFAULT_SETTINGS.characterSize)),
    characterPositionX: Math.round(clampNumber(src.characterPositionX, -25, 25, DOCTOR_DEFAULT_SETTINGS.characterPositionX)),
    characterPositionY: Math.round(clampNumber(src.characterPositionY, -20, 20, DOCTOR_DEFAULT_SETTINGS.characterPositionY)),
    animationIntensity:
      intensity === 'subtle' || intensity === 'balanced' || intensity === 'dynamic'
        ? intensity
        : DOCTOR_DEFAULT_SETTINGS.animationIntensity,
    theme:
      theme === 'clinical_cyan' || theme === 'deep_navy' || theme === 'teal_hud'
        ? theme
        : DOCTOR_DEFAULT_SETTINGS.theme,
    language:
      language === 'auto' || language === 'en' || language === 'bn' || language === 'banglish'
        ? language
        : DOCTOR_DEFAULT_SETTINGS.language,
    voiceName:
      typeof src.voiceName === 'string' && src.voiceName.trim()
        ? src.voiceName.trim().slice(0, 60)
        : DOCTOR_DEFAULT_SETTINGS.voiceName,
    voiceRate: Number(clampNumber(src.voiceRate, 0.75, 1.35, DOCTOR_DEFAULT_SETTINGS.voiceRate).toFixed(2)),
    autoSpeakReplies: typeof src.autoSpeakReplies === 'boolean' ? src.autoSpeakReplies : DOCTOR_DEFAULT_SETTINGS.autoSpeakReplies,
    saveHistory: typeof src.saveHistory === 'boolean' ? src.saveHistory : DOCTOR_DEFAULT_SETTINGS.saveHistory,
    allowReportSummarySaving:
      typeof src.allowReportSummarySaving === 'boolean'
        ? src.allowReportSummarySaving
        : DOCTOR_DEFAULT_SETTINGS.allowReportSummarySaving,
    shareProfileWithAi:
      typeof src.shareProfileWithAi === 'boolean'
        ? src.shareProfileWithAi
        : DOCTOR_DEFAULT_SETTINGS.shareProfileWithAi,
  };
}

export interface DoctorHealthProfile {
  age: string;
  medicalHistory: string;
  allergies: string;
  currentMedications: string;
  preferredLanguage: DoctorLanguage;
  notes: string;
  updatedAt?: string;
}

export const EMPTY_DOCTOR_HEALTH_PROFILE: DoctorHealthProfile = {
  age: '',
  medicalHistory: '',
  allergies: '',
  currentMedications: '',
  preferredLanguage: 'auto',
  notes: '',
};

export interface DoctorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  topic?: DoctorTopicId;
  hasAttachment?: boolean;
  attachmentLabel?: string;
  emergency?: DoctorEmergencyAssessment | null;
  followUpQuestions?: string[];
}

export interface DoctorConsultationSession {
  id: string;
  title: string;
  topic: DoctorTopicId;
  createdAt: string;
  updatedAt: string;
  messages: DoctorMessage[];
}

export interface DoctorSymptomPayload {
  symptoms: string[];
  customSymptom: string;
  bodyLocation: string;
  duration: string;
  severity: number; // 1..10
  additionalNotes: string;
  language?: DoctorLanguage;
}

export interface DoctorSymptomAnalysis {
  summary: string;
  possibleExplanations: Array<{
    condition: string;
    whyItFits: string;
    generalNote: string;
  }>;
  relatedSymptomsToCheck: string[];
  recommendedNextSteps: string[];
  whenToSeekUrgentCare: string[];
  questionsForDoctor: string[];
  disclaimer: string;
  emergency: DoctorEmergencyAssessment;
}

export interface DoctorLabMetric {
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  flag: 'NORMAL' | 'HIGH' | 'LOW' | 'ABNORMAL' | 'UNKNOWN';
  plainExplanation: string;
}

export interface DoctorReportAnalysis {
  id: string;
  fileName: string;
  documentType: string;
  analyzedAt: string;
  summary: string;
  extractedTextPreview: string;
  metrics: DoctorLabMetric[];
  abnormalHighlights: string[];
  questionsForDoctor: string[];
  limitations: string[];
  disclaimer: string;
  emergency: DoctorEmergencyAssessment;
  savedToHistory: boolean;
}

export interface DoctorMedicineInfo {
  query: string;
  medicineName: string;
  genericName: string;
  drugClass: string;
  commonUses: string[];
  commonSideEffects: string[];
  seriousWarnings: string[];
  interactions: string[];
  labelGuidance: string[];
  storageAndSafety: string[];
  sourceNote: string;
  disclaimer: string;
}

export interface DoctorImageAnalysis {
  id: string;
  fileName: string;
  category: string;
  observations: string[];
  summary: string;
  whatToWatchFor: string[];
  questionsForDoctor: string[];
  limitations: string[];
  disclaimer: string;
  emergency: DoctorEmergencyAssessment;
}

export type DoctorStreamEvent =
  | { type: 'meta'; sessionId: string; topic: DoctorTopicId; emergency: DoctorEmergencyAssessment }
  | { type: 'delta'; text: string }
  | { type: 'done'; sessionId: string; followUpQuestions: string[]; saved: boolean }
  | { type: 'error'; error: string };

export interface DoctorBootstrapResponse {
  settings: DoctorSettings;
  profile: DoctorHealthProfile;
  history: DoctorConsultationSession[];
}

export interface DoctorReportSummaryRecord {
  id: string;
  fileName: string;
  documentType: string;
  analyzedAt: string;
  summary: string;
  abnormalCount: number;
  kind?: 'lab_report' | 'prescription' | 'research';
}

export interface DoctorSourceCitation {
  id: string;
  title: string;
  organization: string;
  url: string;
  snippet?: string;
  publishedDate?: string;
}

export interface DoctorImageRegion {
  x: number; // 0..100 percent
  y: number; // 0..100 percent
  w: number; // 0..100 percent
  h: number; // 0..100 percent
}

export interface DoctorPrescriptionRow {
  id: string;
  medicineName: string;
  strength: string;
  writtenDosage: string;
  frequency: string;
  duration: string;
  route: string;
  instructions: string;
  uncertain: boolean;
  uncertaintyReason: string;
  confirmedByUser?: boolean;
  imageRegion?: DoctorImageRegion | null;
}

export interface DoctorPrescriptionMedicineCard {
  brandName: string;
  genericName: string;
  activeIngredient: string;
  drugClass: string;
  strength: string;
  dosageForm: string;
  purpose: string;
  howItWorks: string;
  commonSideEffects: string[];
  seriousWarnings: string[];
  contraindications: string[];
  interactions: string[];
  foodInteractions: string[];
  precautions: string[];
  pregnancyBreastfeeding: string;
  banglaExplanation: string;
  sources: DoctorSourceCitation[];
}

export interface DoctorInteractionAlert {
  medicines: string[];
  severity: 'HIGH' | 'MODERATE' | 'LOW' | 'INFO';
  type: 'interaction' | 'duplicate_ingredient' | 'overlap';
  summary: string;
  evidence: string;
  advice: string;
}

export interface DoctorPrescriptionAnalysis {
  id: string;
  fileName: string;
  analyzedAt: string;
  prescriptionDate: string;
  doctorName: string;
  rawOcrText: string;
  doctorNotes: string;
  rows: DoctorPrescriptionRow[];
  medicines: DoctorPrescriptionMedicineCard[];
  interactions: DoctorInteractionAlert[];
  missingInfoFlags: string[];
  questionsForDoctor: string[];
  disclaimer: string;
  savedToReports: boolean;
}

export interface DoctorPrescriptionComparison {
  comparedAt: string;
  leftLabel: string;
  rightLabel: string;
  summary: string;
  added: Array<{ medicineName: string; strength: string; writtenDosage: string; instructions: string }>;
  removed: Array<{ medicineName: string; strength: string; writtenDosage: string; instructions: string }>;
  changed: Array<{
    medicineName: string;
    fieldChanges: string[];
    before: string;
    after: string;
  }>;
  questionsForDoctor: string[];
  disclaimer: string;
}

export interface DoctorMedicalResearchReport {
  id: string;
  query: string;
  researchDate: string;
  overview: string;
  activeIngredients: string[];
  mechanismOfAction: string;
  uses: string[];
  sideEffects: string[];
  contraindications: string[];
  interactions: string[];
  precautions: string[];
  keyFindings: string[];
  banglaSummary: string;
  sources: DoctorSourceCitation[];
  disclaimer: string;
}

export interface DoctorReminderItem {
  id: string;
  medicineName: string;
  strength: string;
  writtenInstruction: string;
  scheduleNote: string;
  createdAt: string;
  confirmedByUser: true;
}

export interface DoctorMedicineInfoExtended extends DoctorMedicineInfo {
  activeIngredient?: string;
  dosageForm?: string;
  foodInteractions?: string[];
  pregnancyBreastfeeding?: string;
  banglaExplanation?: string;
  sources?: DoctorSourceCitation[];
}

export interface DoctorGlossaryEntry {
  term: string;
  bangla: string;
  english: string;
  category: string;
}


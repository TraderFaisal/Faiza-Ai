import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildDoctorSystemPrompt,
  detectMedicalEmergency,
  detectMedicalTopic,
  MAX_MEDICAL_UPLOAD_BYTES,
  sanitizeFileName,
  validateMedicalUpload,
} from '../src/services/doctor/doctorSafety.ts';
import { resolveStrictPersonalityMode } from '../src/services/girlfriend/modeIsolation.ts';
import {
  canCreateReminderFromRow,
  comparePrescriptionRowLists,
  detectDuplicateActiveIngredients,
  DOCTOR_MEDICAL_GLOSSARY,
  extractCitationsFromGroundingMetadata,
  normalizePrescriptionRows,
  sanitizeMedicalSourceUrl,
} from '../src/services/doctor/doctorMedicalIntelligence.ts';
import {
  DOCTOR_CHARACTER_IMAGE_SRC,
  DOCTOR_DEFAULT_SETTINGS,
  normalizeDoctorSettings,
} from '../src/types/doctor.ts';

describe('FAIZA Doctor Mode — Emergency Detection', () => {
  it('detects English critical chest pain and returns Bangladesh 999 guidance', () => {
    const res = detectMedicalEmergency('I have severe chest pain and tightness in chest');
    assert.equal(res.isEmergency, true);
    assert.equal(res.severity, 'CRITICAL');
    assert.equal(res.hotlineNumber, '999');
    assert.ok(res.immediateAdvice.includes('999'));
    assert.ok(res.matchedTriggers.length > 0);
  });

  it('detects Bangla emergency symptoms (শ্বাসকষ্ট / বুকে ব্যথা)', () => {
    const res = detectMedicalEmergency('আমার হঠাৎ প্রচুর বুকে ব্যথা আর শ্বাসকষ্ট হচ্ছে');
    assert.equal(res.isEmergency, true);
    assert.equal(res.severity, 'CRITICAL');
    assert.equal(res.hotlineNumber, '999');
  });

  it('detects Banglish emergency symptoms (buke betha / ogyan)', () => {
    const res = detectMedicalEmergency('Amar babar buke betha koreche ebong ogyan hoye geche');
    assert.equal(res.isEmergency, true);
    assert.equal(res.severity, 'CRITICAL');
  });

  it('detects stroke, severe bleeding, allergy shock, and poisoning', () => {
    assert.equal(detectMedicalEmergency('Sudden facial droop and slurred speech').isEmergency, true);
    assert.equal(detectMedicalEmergency('Severe bleeding that will not stop').isEmergency, true);
    assert.equal(detectMedicalEmergency('Swollen throat after peanut allergy').isEmergency, true);
    assert.equal(detectMedicalEmergency('Suspected overdose, took too many pills').isEmergency, true);
  });

  it('does not falsely trigger on mild everyday questions', () => {
    const res = detectMedicalEmergency('I have a mild headache after staring at my laptop');
    assert.equal(res.isEmergency, false);
    assert.equal(res.severity, 'NONE');
    assert.equal(res.matchedTriggers.length, 0);
  });
});

describe('FAIZA Doctor Mode — Topic Detection', () => {
  it('identifies key medical topics in English and Bengali', () => {
    assert.equal(detectMedicalTopic('Can you explain my CBC blood test report?'), 'lab_report');
    assert.equal(detectMedicalTopic('আমার রক্ত পরীক্ষা রিপোর্ট দেখুন'), 'lab_report');
    assert.equal(detectMedicalTopic('What are side effects of Paracetamol tablet?'), 'medication');
    assert.equal(detectMedicalTopic('I have a dry cough and sore throat'), 'respiratory');
    assert.equal(detectMedicalTopic('Fever and viral flu for two days'), 'fever_infection');
    assert.equal(detectMedicalTopic('How to stay hydrated during summer?'), 'nutrition');
    assert.equal(detectMedicalTopic('Hello doctor'), 'general');
  });
});

describe('FAIZA Doctor Mode — Upload Validation', () => {
  const validPngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]).toString('base64');
  const validPdfHeader = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n').toString('base64');
  const validJpegHeader = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  ]).toString('base64');

  it('accepts valid PNG, JPEG, and PDF files matching magic bytes', () => {
    const pngRes = validateMedicalUpload({ mimeType: 'image/png', base64Data: validPngHeader });
    assert.equal(pngRes.valid, true);
    assert.equal(pngRes.kind, 'image');

    const jpgRes = validateMedicalUpload({ mimeType: 'image/jpeg', base64Data: validJpegHeader });
    assert.equal(jpgRes.valid, true);
    assert.equal(jpgRes.kind, 'image');

    const pdfRes = validateMedicalUpload({ mimeType: 'application/pdf', base64Data: validPdfHeader });
    assert.equal(pdfRes.valid, true);
    assert.equal(pdfRes.kind, 'document');
  });

  it('rejects unsupported MIME types, spoofed content, and PDFs in imagesOnly mode', () => {
    assert.equal(
      validateMedicalUpload({ mimeType: 'text/html', base64Data: Buffer.from('<script>').toString('base64') }).valid,
      false
    );
    assert.equal(
      validateMedicalUpload({ mimeType: 'image/png', base64Data: validPdfHeader }).valid,
      false
    );
    assert.equal(
      validateMedicalUpload({ mimeType: 'application/pdf', base64Data: validPdfHeader, imagesOnly: true }).valid,
      false
    );
  });

  it('rejects empty or oversized files (> 8 MB)', () => {
    assert.equal(validateMedicalUpload({ mimeType: 'image/png', base64Data: '' }).valid, false);
    const oversizeBase64Len = Math.ceil(((MAX_MEDICAL_UPLOAD_BYTES + 1024) * 4) / 3);
    const fakeLarge = 'A'.repeat(oversizeBase64Len);
    const res = validateMedicalUpload({ mimeType: 'image/png', base64Data: fakeLarge });
    assert.equal(res.valid, false);
    assert.ok((res.error || '').includes('8 MB'));
  });

  it('sanitizes uploaded filenames safely', () => {
    assert.equal(sanitizeFileName('../../evil<script>.pdf'), '.._.._evil_script_.pdf');
  });
});

describe('FAIZA Doctor Mode — Settings, Prompt Safety & Asset', () => {
  it('clamps settings into valid ranges and preserves defaults', () => {
    const normalized = normalizeDoctorSettings({
      characterSize: 300,
      characterPositionX: -99,
      characterPositionY: 50,
      voiceRate: 4.5,
      animationIntensity: 'invalid' as never,
    });
    assert.equal(normalized.characterSize, 135);
    assert.equal(normalized.characterPositionX, -25);
    assert.equal(normalized.characterPositionY, 20);
    assert.equal(normalized.voiceRate, 1.35);
    assert.equal(normalized.animationIntensity, DOCTOR_DEFAULT_SETTINGS.animationIntensity);
  });

  it('includes strict medical safety guardrails and emergency override in prompt', () => {
    const emergency = detectMedicalEmergency('I have crushing chest pain');
    const prompt = buildDoctorSystemPrompt({
      language: 'bn',
      topic: 'cardiology',
      emergency,
      healthProfile: {
        age: '34',
        medicalHistory: 'Mild asthma',
        allergies: 'Penicillin',
        currentMedications: 'None',
        preferredLanguage: 'bn',
        notes: '',
      },
    });
    assert.ok(prompt.includes('Never claim to be a licensed physician'));
    assert.ok(prompt.includes('Never prescribe'));
    assert.ok(prompt.includes('999'));
    assert.ok(prompt.includes('Penicillin'));
    assert.ok(prompt.includes('CRITICAL EMERGENCY OVERRIDE'));
  });

  it('resolves strict personality mode isolation for doctor mode', () => {
    assert.equal(
      resolveStrictPersonalityMode({ companionContext: { mode: 'doctor' } }),
      'doctor'
    );
    assert.equal(
      resolveStrictPersonalityMode({ activePage: 'doctor' }),
      'doctor'
    );
    assert.equal(
      resolveStrictPersonalityMode({ avatarMode: 'doctor' }),
      'doctor'
    );
  });

  it('keeps the original uploaded doctor PNG intact at public/assets/faiza-doctor.png', () => {
    assert.equal(DOCTOR_CHARACTER_IMAGE_SRC, '/assets/faiza-doctor.png');
    const assetPath = path.resolve(process.cwd(), 'public/assets/faiza-doctor.png');
    assert.equal(fs.existsSync(assetPath), true);
    const bytes = fs.readFileSync(assetPath);
    assert.ok(bytes.byteLength > 100_000, 'Expected full-resolution doctor PNG');
    assert.equal(bytes[0], 0x89);
    assert.equal(bytes[1], 0x50);
    assert.equal(bytes[2], 0x4e);
    assert.equal(bytes[3], 0x47);
  });
});

describe('Doctor FAIZA — Prescription Intelligence & Grounding Safety', () => {
  it('sanitizes medical citation URLs and blocks unsafe/internal links', () => {
    assert.equal(
      sanitizeMedicalSourceUrl('https://medlineplus.gov/druginfo/meds/a681004.html'),
      'https://medlineplus.gov/druginfo/meds/a681004.html'
    );
    assert.equal(sanitizeMedicalSourceUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeMedicalSourceUrl('http://localhost:3000/secret'), null);
    assert.equal(sanitizeMedicalSourceUrl('http://127.0.0.1/admin'), null);
    assert.equal(sanitizeMedicalSourceUrl('http://169.254.169.254/latest/meta-data'), null);
  });

  it('extracts grounded web citations from Gemini grounding metadata safely', () => {
    const citations = extractCitationsFromGroundingMetadata({
      groundingChunks: [
        { web: { uri: 'https://www.nhs.uk/medicines/paracetamol-for-adults/', title: 'Paracetamol - NHS' } },
        { web: { uri: 'http://192.168.1.5/evil', title: 'Internal' } },
        { web: { uri: 'https://www.fda.gov/drugs', title: 'FDA Drugs' } },
      ],
      groundingSupports: [
        { segment: { text: 'Paracetamol is commonly used for mild pain.' }, groundingChunkIndices: [0] },
      ],
    });
    assert.equal(citations.length, 2);
    assert.equal(citations[0].organization, 'NHS UK');
    assert.equal(citations[1].organization, 'U.S. FDA');
    assert.ok(citations[0].snippet?.includes('mild pain'));
  });

  it('flags uncertain handwriting rows and clamps imageRegion percentages safely', () => {
    const rows = normalizePrescriptionRows([
      {
        medicineName: 'Napa Extra',
        strength: 'Uncertain',
        writtenDosage: '1 tab',
        frequency: 'BD',
        duration: '5 days',
        uncertain: false,
        imageRegion: { x: 10, y: 20, w: 200, h: 12 },
      },
    ]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].uncertain, true);
    assert.equal(rows[0].confirmedByUser, false);
    assert.deepEqual(rows[0].imageRegion, { x: 10, y: 20, w: 90, h: 12 });
  });

  it('blocks medicine reminders from unconfirmed uncertain OCR rows', () => {
    const uncertainRow = normalizePrescriptionRows([
      { medicineName: 'Amoxil', strength: 'Uncertain', writtenDosage: '1 cap', frequency: 'TDS', uncertain: true },
    ])[0];
    assert.equal(canCreateReminderFromRow(uncertainRow), false);
    assert.equal(canCreateReminderFromRow({ ...uncertainRow, confirmedByUser: true }), true);
    assert.equal(
      canCreateReminderFromRow({ ...uncertainRow, medicineName: 'Uncertain antibiotic', confirmedByUser: true }),
      false
    );
  });

  it('detects duplicate active ingredients across different brand names', () => {
    const alerts = detectDuplicateActiveIngredients([
      {
        brandName: 'Napa',
        genericName: 'Paracetamol',
        activeIngredient: 'Paracetamol 500 mg',
        drugClass: 'Analgesic',
        strength: '500mg',
        dosageForm: 'Tablet',
        purpose: '',
        howItWorks: '',
        commonSideEffects: [],
        seriousWarnings: [],
        contraindications: [],
        interactions: [],
        foodInteractions: [],
        precautions: [],
        pregnancyBreastfeeding: '',
        banglaExplanation: '',
        sources: [],
      },
      {
        brandName: 'Ace Plus',
        genericName: 'Paracetamol + Caffeine',
        activeIngredient: 'Paracetamol / Caffeine',
        drugClass: 'Analgesic',
        strength: '500mg/65mg',
        dosageForm: 'Tablet',
        purpose: '',
        howItWorks: '',
        commonSideEffects: [],
        seriousWarnings: [],
        contraindications: [],
        interactions: [],
        foodInteractions: [],
        precautions: [],
        pregnancyBreastfeeding: '',
        banglaExplanation: '',
        sources: [],
      },
    ]);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].type, 'duplicate_ingredient');
    assert.ok(alerts[0].medicines.includes('Napa'));
    assert.ok(alerts[0].medicines.includes('Ace Plus'));
  });

  it('compares two prescription lists cleanly without clinical judgment', () => {
    const left = normalizePrescriptionRows([
      { medicineName: 'Napa', strength: '500mg', writtenDosage: '1 tab', frequency: 'BD', duration: '3 days' },
      { medicineName: 'Seclo', strength: '20mg', writtenDosage: '1 cap', frequency: 'OD', duration: '14 days' },
    ]);
    const right = normalizePrescriptionRows([
      { medicineName: 'Napa', strength: '500mg', writtenDosage: '1 tab', frequency: 'TDS', duration: '5 days' },
      { medicineName: 'Fexo', strength: '120mg', writtenDosage: '1 tab', frequency: 'OD', duration: '7 days' },
    ]);
    const cmp = comparePrescriptionRowLists('Old.jpg', left, 'New.jpg', right);
    assert.equal(cmp.added.length, 1);
    assert.equal(cmp.added[0].medicineName, 'Fexo');
    assert.equal(cmp.removed.length, 1);
    assert.equal(cmp.removed[0].medicineName, 'Seclo');
    assert.equal(cmp.changed.length, 1);
    assert.equal(cmp.changed[0].medicineName, 'Napa');
    assert.ok(cmp.changed[0].fieldChanges.includes('Frequency'));
  });

  it('includes bilingual Bangla + English glossary entries', () => {
    assert.ok(DOCTOR_MEDICAL_GLOSSARY.length >= 10);
    assert.ok(DOCTOR_MEDICAL_GLOSSARY.some((g) => g.term.includes('OD')));
    assert.ok(DOCTOR_MEDICAL_GLOSSARY.every((g) => g.bangla.length > 0 && g.english.length > 0));
  });
});

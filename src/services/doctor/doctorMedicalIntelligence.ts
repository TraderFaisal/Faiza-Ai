import type {
  DoctorGlossaryEntry,
  DoctorImageRegion,
  DoctorInteractionAlert,
  DoctorPrescriptionComparison,
  DoctorPrescriptionMedicineCard,
  DoctorPrescriptionRow,
  DoctorSourceCitation,
} from '../../types/doctor.ts';

export function sanitizeMedicalSourceUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '169.254.169.254'
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomainLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '');
    if (host.includes('medlineplus.gov')) return 'MedlinePlus (NIH)';
    if (host.includes('fda.gov')) return 'U.S. FDA';
    if (host.includes('nhs.uk')) return 'NHS UK';
    if (host.includes('who.int')) return 'WHO';
    if (host.includes('dgda.gov.bd')) return 'Bangladesh DGDA';
    if (host.includes('drugbank.com')) return 'DrugBank';
    if (host.includes('pubmed.ncbi.nlm.nih.gov') || host.includes('ncbi.nlm.nih.gov')) return 'PubMed / NCBI';
    if (host.includes('mayoclinic.org')) return 'Mayo Clinic';
    return host;
  } catch {
    return 'Medical Reference';
  }
}

export function extractCitationsFromInteractionSteps(steps: unknown): DoctorSourceCitation[] {
  if (!Array.isArray(steps)) return [];
  const citations: DoctorSourceCitation[] = [];
  const seen = new Set<string>();

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as {
      type?: string;
      content?: Array<{ type?: string; text?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }>;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
      result?: Array<{ url?: string; title?: string; snippet?: string }>;
    };

    const collect = (url?: string, title?: string, snippet?: string) => {
      const safeUrl = sanitizeMedicalSourceUrl(url);
      if (!safeUrl || seen.has(safeUrl)) return;
      seen.add(safeUrl);
      citations.push({
        id: `cit_${citations.length + 1}`,
        title: (title || extractDomainLabel(safeUrl)).trim().slice(0, 140),
        organization: extractDomainLabel(safeUrl),
        url: safeUrl,
        snippet: (snippet || '').trim().slice(0, 260) || undefined,
      });
    };

    if (Array.isArray(s.annotations)) {
      for (const ann of s.annotations) {
        if (ann?.url) collect(ann.url, ann.title);
      }
    }
    if (Array.isArray(s.content)) {
      for (const block of s.content) {
        if (Array.isArray(block?.annotations)) {
          for (const ann of block.annotations) {
            if (ann?.url) collect(ann.url, ann.title, block.text);
          }
        }
      }
    }
    if (Array.isArray(s.result)) {
      for (const r of s.result) {
        if (r?.url) collect(r.url, r.title, r.snippet);
      }
    }
  }
  return citations.slice(0, 10);
}

export function extractCitationsFromGroundingMetadata(grounding: unknown): DoctorSourceCitation[] {
  const meta = grounding as
    | {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
        groundingSupports?: Array<{
          segment?: { text?: string };
          groundingChunkIndices?: number[];
        }>;
      }
    | undefined;
  const chunks = Array.isArray(meta?.groundingChunks) ? meta.groundingChunks : [];
  const supports = Array.isArray(meta?.groundingSupports) ? meta.groundingSupports : [];
  const seen = new Set<string>();
  const citations: DoctorSourceCitation[] = [];

  chunks.forEach((chunk, idx) => {
    const safeUrl = sanitizeMedicalSourceUrl(chunk?.web?.uri);
    if (!safeUrl || seen.has(safeUrl)) return;
    seen.add(safeUrl);
    const support = supports.find(
      (s) => Array.isArray(s.groundingChunkIndices) && s.groundingChunkIndices.includes(idx)
    );
    citations.push({
      id: `cit_${citations.length + 1}`,
      title: (chunk?.web?.title || extractDomainLabel(safeUrl)).trim().slice(0, 140),
      organization: extractDomainLabel(safeUrl),
      url: safeUrl,
      snippet: (support?.segment?.text || '').trim().slice(0, 240) || undefined,
    });
  });

  return citations.slice(0, 12);
}

export function normalizeImageRegion(raw: unknown): DoctorImageRegion | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const x = Number(r.x);
  const y = Number(r.y);
  const w = Number(r.w);
  const h = Number(r.h);
  if (![x, y, w, h].every(Number.isFinite)) return null;
  if (w <= 0 || h <= 0) return null;
  const clampedX = Math.max(0, Math.min(95, x));
  const clampedY = Math.max(0, Math.min(95, y));
  return {
    x: clampedX,
    y: clampedY,
    w: Math.max(5, Math.min(100 - clampedX, w)),
    h: Math.max(4, Math.min(100 - clampedY, h)),
  };
}

export function normalizePrescriptionRows(raw: unknown): DoctorPrescriptionRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): DoctorPrescriptionRow | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const str = (v: unknown, fallback = '') =>
        typeof v === 'string' && v.trim() ? v.trim().slice(0, 240) : fallback;
      const medicineName = str(obj.medicineName || obj.medicine || obj.name, '');
      if (!medicineName) return null;

      const strength = str(obj.strength, 'Uncertain');
      const writtenDosage = str(obj.writtenDosage || obj.dosage, 'Uncertain');
      const frequency = str(obj.frequency, 'Uncertain');
      const duration = str(obj.duration, 'Not written');
      const route = str(obj.route, 'Not specified');
      const instructions = str(obj.instructions, '');

      const hasUncertainText = [medicineName, strength, writtenDosage, frequency].some((v) =>
        /\b(uncertain|unclear|illegible|\?)\b/i.test(v)
      );
      const uncertain = Boolean(obj.uncertain) || hasUncertainText;

      return {
        id: str(obj.id, `rx_${idx + 1}`),
        medicineName,
        strength,
        writtenDosage,
        frequency,
        duration,
        route,
        instructions,
        uncertain,
        uncertaintyReason:
          str(obj.uncertaintyReason, '') ||
          (uncertain ? 'Handwriting or dose detail is unclear — please verify on the original prescription.' : ''),
        confirmedByUser: false,
        imageRegion: normalizeImageRegion(obj.imageRegion),
      };
    })
    .filter((row): row is DoctorPrescriptionRow => Boolean(row))
    .slice(0, 40);
}

export function detectDuplicateActiveIngredients(
  medicines: DoctorPrescriptionMedicineCard[]
): DoctorInteractionAlert[] {
  const byIngredient = new Map<string, string[]>();
  for (const med of medicines) {
    const raw = (med.activeIngredient || med.genericName || '').trim().toLowerCase();
    if (!raw || raw.includes('uncertain') || raw.includes('confirm')) continue;
    const parts = raw
      .split(/[,+/]/)
      .map((p) => p.replace(/\s*\d+\s*(mg|mcg|g|ml|iu)\b/gi, '').trim())
      .filter((p) => p.length >= 3);
    for (const part of parts) {
      const list = byIngredient.get(part) || [];
      if (!list.includes(med.brandName)) {
        list.push(med.brandName);
      }
      byIngredient.set(part, list);
    }
  }

  const alerts: DoctorInteractionAlert[] = [];
  for (const [ingredient, brands] of byIngredient.entries()) {
    if (brands.length >= 2) {
      alerts.push({
        medicines: brands,
        severity: 'MODERATE',
        type: 'duplicate_ingredient',
        summary: `Possible duplicate active ingredient: "${ingredient}" appears in ${brands.join(', ')}.`,
        evidence: 'Matched across extracted generic/active ingredient names on this prescription.',
        advice:
          'Do not stop any prescribed medicine on your own. Ask your prescribing doctor or pharmacist whether both are intended together.',
      });
    }
  }
  return alerts;
}

export function comparePrescriptionRowLists(
  leftLabel: string,
  leftRows: DoctorPrescriptionRow[],
  rightLabel: string,
  rightRows: DoctorPrescriptionRow[]
): DoctorPrescriptionComparison {
  const normKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const leftMap = new Map<string, DoctorPrescriptionRow>();
  const rightMap = new Map<string, DoctorPrescriptionRow>();

  for (const r of leftRows) leftMap.set(normKey(r.medicineName), r);
  for (const r of rightRows) rightMap.set(normKey(r.medicineName), r);

  const added: DoctorPrescriptionComparison['added'] = [];
  const removed: DoctorPrescriptionComparison['removed'] = [];
  const changed: DoctorPrescriptionComparison['changed'] = [];

  for (const [key, r] of rightMap.entries()) {
    if (!leftMap.has(key)) {
      added.push({
        medicineName: r.medicineName,
        strength: r.strength,
        writtenDosage: r.writtenDosage,
        instructions: r.instructions,
      });
    } else {
      const prev = leftMap.get(key)!;
      const diffs: string[] = [];
      if (prev.strength.toLowerCase() !== r.strength.toLowerCase()) diffs.push('Strength');
      if (prev.writtenDosage.toLowerCase() !== r.writtenDosage.toLowerCase()) diffs.push('Written dosage');
      if (prev.frequency.toLowerCase() !== r.frequency.toLowerCase()) diffs.push('Frequency');
      if (prev.duration.toLowerCase() !== r.duration.toLowerCase()) diffs.push('Duration');
      if (prev.instructions.toLowerCase() !== r.instructions.toLowerCase()) diffs.push('Instructions');
      if (diffs.length > 0) {
        changed.push({
          medicineName: r.medicineName,
          fieldChanges: diffs,
          before: `${prev.strength} · ${prev.writtenDosage} · ${prev.frequency} · ${prev.duration}`,
          after: `${r.strength} · ${r.writtenDosage} · ${r.frequency} · ${r.duration}`,
        });
      }
    }
  }

  for (const [key, l] of leftMap.entries()) {
    if (!rightMap.has(key)) {
      removed.push({
        medicineName: l.medicineName,
        strength: l.strength,
        writtenDosage: l.writtenDosage,
        instructions: l.instructions,
      });
    }
  }

  return {
    comparedAt: new Date().toISOString(),
    leftLabel,
    rightLabel,
    summary: `Found ${added.length} added, ${removed.length} removed, and ${changed.length} changed medicine entries between the two prescriptions.`,
    added,
    removed,
    changed,
    questionsForDoctor: [
      'Are the newly added or changed medicines meant to replace the previous ones or be taken alongside them?',
      'Should I finish any remaining doses from the earlier prescription before switching?',
    ],
    disclaimer:
      'Textual comparison only. This tool does not evaluate whether a prescription change is clinically appropriate — confirm directly with your prescribing doctor or pharmacist.',
  };
}

export function canCreateReminderFromRow(row: DoctorPrescriptionRow): boolean {
  if (row.uncertain && !row.confirmedByUser) return false;
  if (!row.medicineName.trim() || /\b(uncertain|unclear)\b/i.test(row.medicineName)) return false;
  return true;
}

export const DOCTOR_MEDICAL_GLOSSARY: DoctorGlossaryEntry[] = [
  {
    term: 'OD / 1+0+0',
    bangla: 'দিনে ১ বার (সাধারণত সকালে)। প্রেসক্রিপশনে খাবার আগে না পরে লেখা আছে তা দেখে নিশ্চিত হোন।',
    english: 'Once daily (often in the morning). Always verify meal timing with the label or pharmacist.',
    category: 'Prescription Code',
  },
  {
    term: 'BD / BID / 1+0+1',
    bangla: 'দিনে ২ বার (সকালে ও রাতে)। নির্দিষ্ট সময়ের ব্যবধান ফার্মাসিস্ট থেকে জেনে নিন।',
    english: 'Twice daily (morning and night). Confirm spacing with your doctor or pharmacist.',
    category: 'Prescription Code',
  },
  {
    term: 'TDS / TID / 1+1+1',
    bangla: 'দিনে ৩ বার (সকাল, দুপুর, রাত)।',
    english: 'Three times daily.',
    category: 'Prescription Code',
  },
  {
    term: 'PRN / SOS',
    bangla: 'শুধুমাত্র প্রয়োজনে (যেমন: জ্বর বা ব্যথা হলে)। দিনে সর্বোচ্চ কতবার তা ডাক্তারের নির্দেশনায় দেখুন।',
    english: 'As needed only (e.g., for fever or pain). Check maximum safe daily limit with your doctor.',
    category: 'Prescription Code',
  },
  {
    term: 'AC / PC',
    bangla: 'AC = খাবারের আগে, PC = খাবারের পরে।',
    english: 'AC = before meals; PC = after meals.',
    category: 'Prescription Code',
  },
  {
    term: 'CBC (Complete Blood Count)',
    bangla: 'রক্তের লোহিত কণিকা (RBC), শ্বেত কণিকা (WBC), হিমোগ্লোবিন এবং প্লেটলেট পরিমাপের সাধারণ পরীক্ষা।',
    english: 'A broad blood test measuring red cells, white cells, hemoglobin, and platelets.',
    category: 'Lab Test',
  },
  {
    term: 'HbA1c',
    bangla: 'গত ২–৩ মাসের গড় রক্তের শর্করার (ব্লাড সুগার) মাত্রা দেখায়।',
    english: 'Shows average blood sugar level over the past 2 to 3 months.',
    category: 'Lab Test',
  },
  {
    term: 'Creatinine (eGFR)',
    bangla: 'কিডনি কতটা ভালোভাবে রক্ত পরিষ্কার করছে তা বুঝতে সাহায্য করে।',
    english: 'Markers used to evaluate kidney filtration function.',
    category: 'Lab Test',
  },
  {
    term: 'SGPT (ALT) / SGOT (AST)',
    bangla: 'লিভারের (যকৃৎ) এনজাইম পরীক্ষা, যা লিভারের চাপ বা প্রদাহের ইঙ্গিত দিতে পারে।',
    english: 'Liver enzymes that can rise with liver irritation, fatty liver, or medication effects.',
    category: 'Lab Test',
  },
  {
    term: 'TSH',
    bangla: 'থাইরয়েড গ্রন্থির কার্যক্রম বোঝার প্রধান হরমোন পরীক্ষা।',
    english: 'Thyroid-stimulating hormone used to screen thyroid function.',
    category: 'Lab Test',
  },
  {
    term: 'Generic Name',
    bangla: 'ওষুধের আসল রাসায়নিক বা সক্রিয় উপাদানের নাম (ব্র্যান্ড নামের বাইরে)।',
    english: 'The official active chemical ingredient name behind a brand name.',
    category: 'Medicine Term',
  },
  {
    term: 'Contraindication',
    bangla: 'যে শারীরিক অবস্থায় বা রোগে নির্দিষ্ট কোনো ওষুধ ব্যবহার না করার সতর্কতা থাকে।',
    english: 'A condition or factor that serves as a reason not to take a certain medicine.',
    category: 'Medicine Term',
  },
];

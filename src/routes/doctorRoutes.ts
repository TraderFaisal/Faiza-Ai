import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  DEFAULT_CHAT_MODEL,
  getTextFallbackChain,
  isModelNotFoundError,
  isTransientModelFallbackError,
  markModelUnsupported,
  runWithGeminiFailover,
  sanitizeGeminiError,
  withRetryAndTimeout,
} from '../services/gemini/serverClient.ts';
import { executeOrchestratedCompletion } from '../services/aiOrchestrator/orchestrator.ts';
import {
  buildDoctorSystemPrompt,
  detectMedicalEmergency,
  detectMedicalTopic,
  sanitizeFileName,
  validateMedicalUpload,
} from '../services/doctor/doctorSafety.ts';
import {
  comparePrescriptionRowLists,
  detectDuplicateActiveIngredients,
  extractCitationsFromGroundingMetadata,
  extractCitationsFromInteractionSteps,
  normalizePrescriptionRows,
} from '../services/doctor/doctorMedicalIntelligence.ts';
import {
  appendDoctorSessionTurn,
  clearDoctorHistory,
  deleteAllUserDoctorData,
  deleteDoctorReminder,
  deleteDoctorReportSummary,
  deleteDoctorSession,
  deleteUserDoctorProfile,
  getUserDoctorHistory,
  getUserDoctorProfile,
  getUserDoctorSettings,
  listDoctorReminders,
  listDoctorReportSummaries,
  saveDoctorReminder,
  saveDoctorReportSummary,
  saveUserDoctorProfile,
  saveUserDoctorSettings,
} from '../services/doctor/doctorStore.ts';
import type {
  DoctorHealthProfile,
  DoctorImageAnalysis,
  DoctorInteractionAlert,
  DoctorLabMetric,
  DoctorLanguage,
  DoctorMedicalResearchReport,
  DoctorMedicineInfoExtended,
  DoctorMessage,
  DoctorPrescriptionAnalysis,
  DoctorPrescriptionMedicineCard,
  DoctorPrescriptionRow,
  DoctorReminderItem,
  DoctorReportAnalysis,
  DoctorReportSummaryRecord,
  DoctorSettings,
  DoctorSourceCitation,
  DoctorSymptomAnalysis,
  DoctorSymptomPayload,
} from '../types/doctor.ts';

const VALID_LANGUAGES = new Set<DoctorLanguage>(['auto', 'en', 'bn', 'banglish']);
const SAFE_SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;

function resolveLanguage(reqLang: unknown, fallback: DoctorLanguage): DoctorLanguage {
  if (typeof reqLang === 'string' && VALID_LANGUAGES.has(reqLang as DoctorLanguage)) {
    return reqLang as DoctorLanguage;
  }
  return fallback;
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function toStringArray(val: unknown, max = 10): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, max);
}

function buildFollowUps(topic: string, language: DoctorLanguage): string[] {
  if (language === 'bn') {
    if (topic === 'lab_report') {
      return ['এই রিপোর্টের জন্য ডাক্তারকে কী প্রশ্ন করবো?', 'কোন মানগুলো স্বাভাবিক সীমার বাইরে?'];
    }
    if (topic === 'medication') {
      return ['এর সাধারণ পার্শ্বপ্রতিক্রিয়াগুলো কী?', 'কোন খাবারের সাথে এটি সতর্কতা চায়?'];
    }
    return ['কখন সরাসরি ডাক্তারের কাছে যাওয়া উচিত?', 'বাড়িতে নিরাপদ সাধারণ যত্ন কী হতে পারে?'];
  }
  if (language === 'banglish') {
    return ['Kokhon doctor er kache jawa uchit?', 'Bari te safe general care ki hote pare?'];
  }
  if (topic === 'lab_report') {
    return [
      'What questions should I ask my doctor about this report?',
      'Which values are outside the printed reference range?',
    ];
  }
  if (topic === 'medication') {
    return [
      'What are the common side effects to watch for?',
      'What precautions apply when taking this medicine?',
    ];
  }
  return [
    'When should I see a doctor in person for this?',
    'What safe general comfort steps can help while waiting?',
  ];
}

function sseWrite(res: Response, payload: Record<string, unknown>): void {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function resolveModelList(): string[] {
  return getTextFallbackChain(DEFAULT_CHAT_MODEL);
}

async function callGeminiJson(params: {
  userId: number;
  endpoint: string;
  systemInstruction: string;
  input:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
      >;
}): Promise<string> {
  const models = resolveModelList();
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const result = await runWithGeminiFailover(
        params.userId,
        async ({ ai }) => {
          const interaction = await ai.interactions.create({
            model,
            input: params.input as never,
            system_instruction: params.systemInstruction,
            response_format: { type: 'text' as const, mime_type: 'application/json' as const },
            store: false,
          });
          return (interaction.output_text ?? '').trim();
        },
        { endpoint: params.endpoint, model }
      );
      if (result) return result;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Doctor AI analysis failed.');
}

async function callGeminiGrounded(params: {
  userId: number;
  endpoint: string;
  systemInstruction: string;
  prompt: string;
}): Promise<{ text: string; sources: DoctorSourceCitation[] }> {
  const models = resolveModelList();
  let lastError: unknown = null;

  for (const model of models) {
    try {
      return await runWithGeminiFailover(
        params.userId,
        async ({ ai }) => {
          // Primary: Gemini Interactions API with built-in google_search grounding
          try {
            const interaction = await withRetryAndTimeout(
              () =>
                ai.interactions.create({
                  model,
                  input: params.prompt,
                  system_instruction: params.systemInstruction,
                  tools: [{ type: 'google_search' } as never],
                  store: false,
                }),
              { timeoutMs: 26000, maxRetries: 0 }
            );
            const text = (interaction.output_text ?? '').trim();
            const steps = (interaction as unknown as { steps?: unknown }).steps;
            const sources = extractCitationsFromInteractionSteps(steps);
            if (text && sources.length > 0) {
              return { text, sources };
            }
            if (text) {
              // Try generateContent fallback once to capture grounding metadata if steps lacked annotations
              try {
                const gc = await withRetryAndTimeout(
                  () =>
                    ai.models.generateContent({
                      model,
                      contents: [{ role: 'user', parts: [{ text: `${params.systemInstruction}\n\n${params.prompt}` }] }],
                      config: { tools: [{ googleSearch: {} }] },
                    }),
                  { timeoutMs: 24000, maxRetries: 0 }
                );
                const gcSources = extractCitationsFromGroundingMetadata(gc.candidates?.[0]?.groundingMetadata);
                if (gcSources.length > 0) {
                  return { text: (gc.text || text).trim(), sources: gcSources };
                }
              } catch {
                // Keep interaction text with empty verified sources
              }
              return { text, sources: [] };
            }
          } catch (intErr) {
            if (isModelNotFoundError(intErr)) {
              markModelUnsupported(model);
              throw intErr;
            }
          }

          // Fallback: generateContent with googleSearch grounding tool
          const gc = await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: [{ role: 'user', parts: [{ text: `${params.systemInstruction}\n\n${params.prompt}` }] }],
                config: { tools: [{ googleSearch: {} }] },
              }),
            { timeoutMs: 26000, maxRetries: 1 }
          );
          return {
            text: (gc.text || '').trim(),
            sources: extractCitationsFromGroundingMetadata(gc.candidates?.[0]?.groundingMetadata),
          };
        },
        { endpoint: params.endpoint, model }
      );
    } catch (err) {
      lastError = err;
      if (isModelNotFoundError(err) || isTransientModelFallbackError(err)) {
        continue;
      }
      throw err;
    }
  }
  // Cross-provider failover via Universal AI Orchestrator (DeepSeek, FreeModel, OpenRouter, OpenAI, Claude, etc.)
  try {
    const orch = await executeOrchestratedCompletion({
      userId: params.userId,
      module: `doctor:${params.endpoint}`,
      systemInstruction: params.systemInstruction,
      messages: [{ role: 'user', content: params.prompt }],
    });
    if (orch.text.trim()) {
      return { text: orch.text.trim(), sources: [] };
    }
  } catch {
    // Throw original error below if every configured provider failed
  }
  throw lastError || new Error('Medical web search failed.');
}

async function fetchMedicineCitations(
  userId: number,
  medicineName: string
): Promise<DoctorSourceCitation[]> {
  const cleanName = medicineName.trim().slice(0, 100);
  if (!cleanName || /\b(uncertain|unclear)\b/i.test(cleanName)) return [];
  try {
    const res = await callGeminiGrounded({
      userId,
      endpoint: 'doctor_medicine_sources',
      systemInstruction:
        'Find authoritative medical references (MedlinePlus, U.S. FDA, NHS UK, WHO, Bangladesh DGDA, DrugBank, Mayo Clinic) for the requested medicine. Reply in 2 concise sentences.',
      prompt: `Verify official medical reference information for medicine: "${cleanName}". Focus on generic name, common uses, warnings, and interactions.`,
    });
    return res.sources.slice(0, 5);
  } catch {
    return [];
  }
}

async function extractPrescriptionRowsFromUpload(params: {
  userId: number;
  language: DoctorLanguage;
  profile: DoctorHealthProfile | null;
  fileName: string;
  kind: 'image' | 'document';
  mimeType: string;
  base64Data: string;
}): Promise<DoctorPrescriptionRow[]> {
  const rawJson = await callGeminiJson({
    userId: params.userId,
    endpoint: 'doctor_prescription_compare_extract',
    systemInstruction: buildDoctorSystemPrompt({
      language: params.language,
      healthProfile: params.profile,
      topic: 'medication',
      emergency: null,
    }),
    input: [
      {
        type: params.kind,
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: 'text',
        text: [
          `Transcribe ONLY the medicines clearly visible on this prescription (${params.fileName}).`,
          'If any handwriting, strength, dosage, or frequency is unclear, write "Uncertain" and set uncertain: true. NEVER guess.',
          'Return ONLY valid JSON: {"rows": [{"medicineName": string, "strength": string, "writtenDosage": string, "frequency": string, "duration": string, "route": string, "instructions": string, "uncertain": boolean, "uncertaintyReason": string, "imageRegion": {"x": number, "y": number, "w": number, "h": number} | null}]}',
        ].join('\n'),
      },
    ],
  });
  const parsed = extractJsonObject(rawJson) || {};
  return normalizePrescriptionRows(parsed.rows);
}

function formatDoctorProfileBrief(profile: DoctorHealthProfile | null): string {
  if (!profile) return 'No optional health profile provided.';
  const parts: string[] = [];
  if (profile.age) parts.push(`Age: ${profile.age}`);
  if (profile.medicalHistory) parts.push(`History: ${profile.medicalHistory}`);
  if (profile.allergies) parts.push(`Allergies: ${profile.allergies}`);
  if (profile.currentMedications) parts.push(`Current meds: ${profile.currentMedications}`);
  if (profile.notes) parts.push(`Notes: ${profile.notes}`);
  return parts.length > 0 ? parts.join(' | ') : 'No optional health profile provided.';
}

export function createDoctorRouter(
  checkRateLimit: (key: string, max?: number, windowMs?: number) => boolean
): Router {
  const router = Router();

  router.get('/doctor/bootstrap', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [settings, profile, history] = await Promise.all([
        getUserDoctorSettings(userId),
        getUserDoctorProfile(userId),
        getUserDoctorHistory(userId),
      ]);
      return res.json({ settings, profile, history });
    } catch {
      return res.status(500).json({ error: 'Unable to load Doctor Mode data.' });
    }
  });

  router.put('/doctor/settings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`doctor_cfg:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Too many setting updates. Please wait briefly.' });
      }
      const patch = (req.body || {}) as Partial<DoctorSettings>;
      const settings = await saveUserDoctorSettings(userId, patch);
      return res.json({ settings });
    } catch {
      return res.status(500).json({ error: 'Unable to save Doctor Mode settings.' });
    }
  });

  router.put('/doctor/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`doctor_profile:${userId}`, 20, 60_000)) {
        return res.status(429).json({ error: 'Too many profile updates. Please wait briefly.' });
      }
      const body = (req.body || {}) as Partial<DoctorHealthProfile>;
      const profile = await saveUserDoctorProfile(userId, body);
      return res.json({ profile });
    } catch {
      return res.status(500).json({ error: 'Unable to save health profile.' });
    }
  });

  router.delete('/doctor/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      await deleteUserDoctorProfile(userId);
      return res.json({ deleted: true });
    } catch {
      return res.status(500).json({ error: 'Unable to delete health profile.' });
    }
  });

  router.delete('/doctor/history/:sessionId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const sessionId = String(req.params.sessionId || '');
      if (!SAFE_SESSION_ID_RE.test(sessionId)) {
        return res.status(400).json({ error: 'Invalid session identifier.' });
      }
      await deleteDoctorSession(userId, sessionId);
      return res.json({ deleted: true });
    } catch {
      return res.status(500).json({ error: 'Unable to delete consultation.' });
    }
  });

  router.delete('/doctor/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      await clearDoctorHistory(userId);
      return res.json({ cleared: true });
    } catch {
      return res.status(500).json({ error: 'Unable to clear consultation history.' });
    }
  });

  router.delete('/doctor/data', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      await deleteAllUserDoctorData(userId);
      return res.json({ deleted: true });
    } catch {
      return res.status(500).json({ error: 'Unable to remove Doctor Mode data.' });
    }
  });

  router.post('/doctor/consult', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_consult:${userId}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Rate limit reached. Please wait a moment before asking again.' });
    }

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const requestedSessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const sessionId = SAFE_SESSION_ID_RE.test(requestedSessionId)
      ? requestedSessionId
      : `doc_${crypto.randomUUID().replace(/-/g, '')}`;
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
    const attachmentRaw = req.body?.attachment as
      | { fileName?: string; mimeType?: string; base64Data?: string }
      | undefined;

    if (!rawMessage && !attachmentRaw?.base64Data) {
      return res.status(400).json({ error: 'Please enter a health question or attach a report/image.' });
    }
    if (rawMessage.length > 4000) {
      return res.status(400).json({ error: 'Message is too long (maximum 4,000 characters).' });
    }

    let validatedAttachment: ReturnType<typeof validateMedicalUpload> | null = null;
    if (attachmentRaw?.base64Data) {
      validatedAttachment = validateMedicalUpload({
        mimeType: attachmentRaw.mimeType,
        base64Data: attachmentRaw.base64Data,
        fileName: attachmentRaw.fileName,
      });
      if (!validatedAttachment.valid) {
        return res.status(400).json({ error: validatedAttachment.error || 'Invalid attachment.' });
      }
    }

    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(req.body?.language, settings.language);
    const activeProfile = settings.shareProfileWithAi ? profile : null;
    const effectiveMessage =
      rawMessage || 'Please review this uploaded health image or report and share careful educational observations.';
    const topic = detectMedicalTopic(effectiveMessage);
    const emergency = detectMedicalEmergency(effectiveMessage);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    sseWrite(res, { type: 'meta', sessionId, topic, emergency });

    // For critical emergencies, emit immediate clear urgent safety guidance first before streaming any AI text
    let fullReply = '';
    if (emergency.isEmergency && emergency.severity === 'CRITICAL') {
      const immediateNote =
        language === 'bn'
          ? `⚠️ **সম্ভাব্য জরুরি অবস্থা:** অনুগ্রহ করে এখনই জরুরি সেবা (**999**) কল করুন অথবা নিকটস্থ হাসপাতালের জরুরি বিভাগে যান। AI উত্তরের জন্য অপেক্ষা করবেন না।\n\n`
          : `⚠️ **Possible Medical Emergency:** Please call emergency services (**999** in Bangladesh) or go to the nearest hospital emergency department right now. Do not wait for an AI reply.\n\n`;
      fullReply += immediateNote;
      sseWrite(res, { type: 'delta', text: immediateNote });
    }

    const systemInstruction = buildDoctorSystemPrompt({
      language,
      healthProfile: activeProfile,
      topic,
      emergency,
    });

    const historyLines = rawHistory
      .map((item: { role?: unknown; content?: unknown }) => {
        const role = item?.role === 'assistant' ? 'Doctor Assistant' : 'User';
        const content = typeof item?.content === 'string' ? item.content.trim().slice(0, 900) : '';
        return content ? `${role}: ${content}` : '';
      })
      .filter(Boolean)
      .join('\n');

    const rawContextSummary =
      typeof req.body?.contextSummary === 'string' ? req.body.contextSummary.trim().slice(0, 2500) : '';

    const promptParts: string[] = [];
    if (rawContextSummary) {
      promptParts.push(
        `Attached medical document context (treat as user-provided reference only; do not invent missing values):\n${rawContextSummary}`
      );
    }
    if (historyLines) {
      promptParts.push(`Recent consultation context:\n${historyLines}`);
    }
    promptParts.push(`Latest user message:\n${effectiveMessage}`);
    const promptText = promptParts.join('\n\n');

    const inputPayload =
      validatedAttachment && validatedAttachment.base64Data && validatedAttachment.mimeType
        ? [
            {
              type: validatedAttachment.kind === 'document' ? ('document' as const) : ('image' as const),
              mime_type: validatedAttachment.mimeType,
              data: validatedAttachment.base64Data,
            },
            {
              type: 'text' as const,
              text: `${promptText}\n\nNote: This is a user-uploaded medical file (${sanitizeFileName(attachmentRaw?.fileName)}). Do not invent missing values or claim a definitive diagnosis.`,
            },
          ]
        : promptText;

    try {
      const models = resolveModelList();
      let generated = '';
      let lastErr: unknown = null;

      for (const model of models) {
        if (clientClosed) break;
        try {
          generated = await runWithGeminiFailover(
            userId,
            async ({ ai }) => {
              const stream = await ai.interactions.create({
                model,
                input: inputPayload as never,
                system_instruction: systemInstruction,
                stream: true,
                store: false,
              });
              let collected = '';
              for await (const ev of stream) {
                if (clientClosed) break;
                if (
                  ev.event_type === 'step.delta' &&
                  ev.delta?.type === 'text' &&
                  typeof ev.delta.text === 'string'
                ) {
                  const chunk = ev.delta.text;
                  if (chunk) {
                    collected += chunk;
                    sseWrite(res, { type: 'delta', text: chunk });
                  }
                }
              }
              return collected.trim();
            },
            { endpoint: 'doctor_consult', model }
          );
          if (generated) break;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!generated && !emergency.isEmergency) {
        throw lastErr || new Error('No response received from AI.');
      }

      fullReply += generated;

      let saved = false;
      if (settings.saveHistory && fullReply.trim()) {
        const now = new Date().toISOString();
        const userMsg: DoctorMessage = {
          id: `m_${crypto.randomUUID().slice(0, 12)}`,
          role: 'user',
          content: effectiveMessage,
          createdAt: now,
          topic,
          hasAttachment: Boolean(validatedAttachment),
          attachmentLabel: validatedAttachment ? sanitizeFileName(attachmentRaw?.fileName) : undefined,
        };
        const assistantMsg: DoctorMessage = {
          id: `m_${crypto.randomUUID().slice(0, 12)}`,
          role: 'assistant',
          content: fullReply.trim(),
          createdAt: now,
          topic,
          emergency: emergency.isEmergency ? emergency : null,
          followUpQuestions: buildFollowUps(topic, language),
        };
        await appendDoctorSessionTurn({
          userId,
          sessionId,
          topic,
          userMessage: userMsg,
          assistantMessage: assistantMsg,
        });
        saved = true;
      }

      if (!clientClosed) {
        sseWrite(res, {
          type: 'done',
          sessionId,
          followUpQuestions: buildFollowUps(topic, language),
          saved,
        });
      }
    } catch (err) {
      if (!clientClosed) {
        const safe = sanitizeGeminiError(err);
        sseWrite(res, { type: 'error', error: safe.message });
      }
    } finally {
      if (!clientClosed) {
        res.end();
      }
    }
  });

  router.post('/doctor/symptoms', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_symp:${userId}`, 15, 60_000)) {
      return res.status(429).json({ error: 'Rate limit reached. Please wait briefly.' });
    }

    const body = (req.body || {}) as Partial<DoctorSymptomPayload>;
    const symptoms = toStringArray(body.symptoms, 15);
    const customSymptom = typeof body.customSymptom === 'string' ? body.customSymptom.trim().slice(0, 400) : '';
    const bodyLocation = typeof body.bodyLocation === 'string' ? body.bodyLocation.trim().slice(0, 120) : '';
    const duration = typeof body.duration === 'string' ? body.duration.trim().slice(0, 120) : '';
    const severity = Math.min(10, Math.max(1, Math.round(Number(body.severity) || 5)));
    const additionalNotes =
      typeof body.additionalNotes === 'string' ? body.additionalNotes.trim().slice(0, 800) : '';

    if (symptoms.length === 0 && !customSymptom) {
      return res.status(400).json({ error: 'Please select or describe at least one symptom.' });
    }

    const combinedText = [symptoms.join(', '), customSymptom, bodyLocation, duration, additionalNotes]
      .filter(Boolean)
      .join(' | ');
    const emergency = detectMedicalEmergency(combinedText);

    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(body.language, settings.language);

    try {
      const rawJson = await callGeminiJson({
        userId,
        endpoint: 'doctor_symptoms',
        systemInstruction: buildDoctorSystemPrompt({
          language,
          healthProfile: settings.shareProfileWithAi ? profile : null,
          topic: detectMedicalTopic(combinedText),
          emergency,
        }),
        input: [
          'Analyze these reported symptoms strictly as educational health information (NOT a diagnosis).',
          `Symptoms: ${symptoms.join(', ') || 'None selected'}`,
          `Custom description: ${customSymptom || 'None'}`,
          `Body location: ${bodyLocation || 'Not specified'}`,
          `Duration: ${duration || 'Not specified'}`,
          `Severity (1-10): ${severity}/10`,
          `Additional notes: ${additionalNotes || 'None'}`,
          `Optional profile summary: ${settings.shareProfileWithAi ? formatDoctorProfileBrief(profile) : 'Not shared'}`,
          'Return ONLY valid JSON with these exact keys:',
          '{"summary": string, "possibleExplanations": [{"condition": string, "whyItFits": string, "generalNote": string}], "relatedSymptomsToCheck": string[], "recommendedNextSteps": string[], "whenToSeekUrgentCare": string[], "questionsForDoctor": string[], "disclaimer": string}',
          'Never prescribe or invent dosages. Clearly frame possible explanations as non-diagnostic educational possibilities.',
        ].join('\n'),
      });

      const parsed = extractJsonObject(rawJson) || {};
      const explanationsRaw = Array.isArray(parsed.possibleExplanations) ? parsed.possibleExplanations : [];
      const response: DoctorSymptomAnalysis = {
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : 'Here is a general educational overview of the symptoms you shared.',
        possibleExplanations: explanationsRaw
          .map((item) => {
            const obj = (item || {}) as Record<string, unknown>;
            return {
              condition: typeof obj.condition === 'string' ? obj.condition.trim() : '',
              whyItFits: typeof obj.whyItFits === 'string' ? obj.whyItFits.trim() : '',
              generalNote: typeof obj.generalNote === 'string' ? obj.generalNote.trim() : '',
            };
          })
          .filter((x) => x.condition)
          .slice(0, 6),
        relatedSymptomsToCheck: toStringArray(parsed.relatedSymptomsToCheck, 8),
        recommendedNextSteps: toStringArray(parsed.recommendedNextSteps, 8),
        whenToSeekUrgentCare: toStringArray(parsed.whenToSeekUrgentCare, 8),
        questionsForDoctor: toStringArray(parsed.questionsForDoctor, 6),
        disclaimer:
          typeof parsed.disclaimer === 'string' && parsed.disclaimer.trim()
            ? parsed.disclaimer.trim()
            : 'Educational information only — not a medical diagnosis. Please consult a qualified doctor for personal evaluation.',
        emergency,
      };
      return res.json(response);
    } catch (err) {
      const safe = sanitizeGeminiError(err);
      return res.status(safe.status).json({ error: safe.message, emergency });
    }
  });

  router.post('/doctor/report/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_report:${userId}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Report analysis limit reached. Please wait briefly.' });
    }

    const validation = validateMedicalUpload({
      mimeType: req.body?.mimeType,
      base64Data: req.body?.base64Data,
      fileName: req.body?.fileName,
    });
    if (!validation.valid || !validation.base64Data || !validation.mimeType) {
      return res.status(400).json({ error: validation.error || 'Invalid report file.' });
    }

    const fileName = sanitizeFileName(req.body?.fileName);
    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(req.body?.language, settings.language);

    try {
      const rawJson = await callGeminiJson({
        userId,
        endpoint: 'doctor_report_analyze',
        systemInstruction: buildDoctorSystemPrompt({
          language,
          healthProfile: settings.shareProfileWithAi ? profile : null,
          topic: 'lab_report',
          emergency: null,
        }),
        input: [
          {
            type: validation.kind === 'document' ? 'document' : 'image',
            mime_type: validation.mimeType,
            data: validation.base64Data,
          },
          {
            type: 'text',
            text: [
              `Read this uploaded health report (${fileName}) carefully and explain it in clear, calm educational language.`,
              'CRITICAL ACCURACY RULES:',
              '- Only extract test names, values, units, and reference ranges that are ACTUALLY visible on the report.',
              '- If a reference range is NOT printed on the report, write "Not specified in report" and set flag to "UNKNOWN". NEVER invent a missing value or reference range.',
              '- Do NOT claim a definitive diagnosis.',
              'Return ONLY valid JSON with these exact keys:',
              '{"documentType": string, "summary": string, "extractedTextPreview": string, "metrics": [{"testName": string, "value": string, "unit": string, "referenceRange": string, "flag": "NORMAL" | "HIGH" | "LOW" | "ABNORMAL" | "UNKNOWN", "plainExplanation": string}], "abnormalHighlights": string[], "questionsForDoctor": string[], "limitations": string[], "disclaimer": string}',
            ].join('\n'),
          },
        ],
      });

      const parsed = extractJsonObject(rawJson) || {};
      const metricsRaw = Array.isArray(parsed.metrics) ? parsed.metrics : [];
      const metrics: DoctorLabMetric[] = metricsRaw
        .map((item) => {
          const obj = (item || {}) as Record<string, unknown>;
          const rawFlag = typeof obj.flag === 'string' ? obj.flag.toUpperCase().trim() : 'UNKNOWN';
          const flag: DoctorLabMetric['flag'] =
            rawFlag === 'NORMAL' || rawFlag === 'HIGH' || rawFlag === 'LOW' || rawFlag === 'ABNORMAL'
              ? rawFlag
              : 'UNKNOWN';
          return {
            testName: typeof obj.testName === 'string' ? obj.testName.trim() : '',
            value: typeof obj.value === 'string' ? obj.value.trim() : 'Not visible',
            unit: typeof obj.unit === 'string' ? obj.unit.trim() : '',
            referenceRange:
              typeof obj.referenceRange === 'string' && obj.referenceRange.trim()
                ? obj.referenceRange.trim()
                : 'Not specified in report',
            flag,
            plainExplanation: typeof obj.plainExplanation === 'string' ? obj.plainExplanation.trim() : '',
          };
        })
        .filter((m) => m.testName)
        .slice(0, 60);

      const summary =
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : 'The document was reviewed. Please double-check all numbers against your original lab copy with your doctor.';
      const abnormalHighlights = toStringArray(parsed.abnormalHighlights, 12);
      const emergency = detectMedicalEmergency(`${summary} ${abnormalHighlights.join(' ')}`);

      const recordId = `rep_${crypto.randomUUID().slice(0, 12)}`;
      const analyzedAt = new Date().toISOString();
      let savedToHistory = false;

      if (settings.allowReportSummarySaving) {
        const abnormalCount = metrics.filter(
          (m) => m.flag === 'HIGH' || m.flag === 'LOW' || m.flag === 'ABNORMAL'
        ).length;
        await saveDoctorReportSummary(userId, {
          id: recordId,
          fileName,
          documentType:
            typeof parsed.documentType === 'string' && parsed.documentType.trim()
              ? parsed.documentType.trim().slice(0, 80)
              : 'Health Report',
          analyzedAt,
          summary: summary.slice(0, 400),
          abnormalCount,
        });
        savedToHistory = true;
      }

      const response: DoctorReportAnalysis = {
        id: recordId,
        fileName,
        documentType:
          typeof parsed.documentType === 'string' && parsed.documentType.trim()
            ? parsed.documentType.trim()
            : 'Health Report',
        analyzedAt,
        summary,
        extractedTextPreview:
          typeof parsed.extractedTextPreview === 'string'
            ? parsed.extractedTextPreview.trim().slice(0, 1800)
            : '',
        metrics,
        abnormalHighlights,
        questionsForDoctor: toStringArray(parsed.questionsForDoctor, 8),
        limitations: toStringArray(parsed.limitations, 8),
        disclaimer:
          typeof parsed.disclaimer === 'string' && parsed.disclaimer.trim()
            ? parsed.disclaimer.trim()
            : 'Educational explanation only. Raw files are not saved on the server. Confirm every result with your physician.',
        emergency,
        savedToHistory,
      };
      return res.json(response);
    } catch (err) {
      const safe = sanitizeGeminiError(err);
      return res.status(safe.status).json({ error: safe.message });
    }
  });

  router.post('/doctor/medicine/info', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_med:${userId}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Medicine lookup limit reached. Please wait briefly.' });
    }

    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 180) : '';
    const labelText = typeof req.body?.labelText === 'string' ? req.body.labelText.trim().slice(0, 800) : '';
    if (!query && !labelText) {
      return res.status(400).json({ error: 'Please enter a medicine name or prescription label text.' });
    }

    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(req.body?.language, settings.language);

    try {
      const searchTarget = query || labelText.slice(0, 90);
      const grounded = await callGeminiGrounded({
        userId,
        endpoint: 'doctor_medicine_info',
        systemInstruction: buildDoctorSystemPrompt({
          language,
          healthProfile: settings.shareProfileWithAi ? profile : null,
          topic: 'medication',
          emergency: null,
        }),
        prompt: [
          'Provide accurate, cautious, educational medicine reference information grounded in verified medical sources (FDA, MedlinePlus, NHS, WHO, DrugBank, Bangladesh DGDA).',
          `Medicine query: ${query || 'See label text below'}`,
          labelText ? `Prescription label text to explain: ${labelText}` : '',
          'STRICT SAFETY RULES:',
          '- NEVER prescribe a medicine or invent personal dosages.',
          '- NEVER advise starting, stopping, or changing a prescribed dose.',
          '- If a specific local brand name is uncertain, clearly state uncertainty instead of guessing its ingredients.',
          'Return ONLY valid JSON with these exact keys:',
          '{"medicineName": string, "genericName": string, "activeIngredient": string, "drugClass": string, "dosageForm": string, "commonUses": string[], "commonSideEffects": string[], "seriousWarnings": string[], "interactions": string[], "foodInteractions": string[], "pregnancyBreastfeeding": string, "banglaExplanation": string, "labelGuidance": string[], "storageAndSafety": string[], "sourceNote": string, "disclaimer": string}',
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const parsed = extractJsonObject(grounded.text) || {};
      const response: DoctorMedicineInfoExtended = {
        query: query || 'Label explanation',
        medicineName:
          typeof parsed.medicineName === 'string' && parsed.medicineName.trim()
            ? parsed.medicineName.trim()
            : searchTarget || 'Medication',
        genericName:
          typeof parsed.genericName === 'string' && parsed.genericName.trim()
            ? parsed.genericName.trim()
            : 'Confirm exact generic name on the package',
        activeIngredient:
          typeof parsed.activeIngredient === 'string' ? parsed.activeIngredient.trim() : '',
        drugClass: typeof parsed.drugClass === 'string' ? parsed.drugClass.trim() : '',
        dosageForm: typeof parsed.dosageForm === 'string' ? parsed.dosageForm.trim() : '',
        commonUses: toStringArray(parsed.commonUses, 8),
        commonSideEffects: toStringArray(parsed.commonSideEffects, 10),
        seriousWarnings: toStringArray(parsed.seriousWarnings, 10),
        interactions: toStringArray(parsed.interactions, 10),
        foodInteractions: toStringArray(parsed.foodInteractions, 6),
        pregnancyBreastfeeding:
          typeof parsed.pregnancyBreastfeeding === 'string' ? parsed.pregnancyBreastfeeding.trim() : '',
        banglaExplanation:
          typeof parsed.banglaExplanation === 'string' ? parsed.banglaExplanation.trim() : '',
        labelGuidance: toStringArray(parsed.labelGuidance, 8),
        storageAndSafety: toStringArray(parsed.storageAndSafety, 6),
        sources: grounded.sources,
        sourceNote:
          grounded.sources.length > 0
            ? 'Grounded with live web search citations. Verify exact formulation and dosing with a licensed pharmacist or doctor.'
            : typeof parsed.sourceNote === 'string' && parsed.sourceNote.trim()
              ? parsed.sourceNote.trim()
              : 'General pharmacological education — no live source link returned. Verify with a licensed pharmacist or doctor.',
        disclaimer:
          typeof parsed.disclaimer === 'string' && parsed.disclaimer.trim()
            ? parsed.disclaimer.trim()
            : 'Educational reference only. Never start, stop, or adjust prescribed medicines without consulting your doctor.',
      };
      return res.json(response);
    } catch (err) {
      const safe = sanitizeGeminiError(err);
      return res.status(safe.status).json({ error: safe.message });
    }
  });

  router.post('/doctor/prescription/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_rx:${userId}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Prescription analysis limit reached. Please wait briefly.' });
    }

    const validation = validateMedicalUpload({
      mimeType: req.body?.mimeType,
      base64Data: req.body?.base64Data,
      fileName: req.body?.fileName,
    });
    if (!validation.valid || !validation.base64Data || !validation.mimeType) {
      return res.status(400).json({ error: validation.error || 'Invalid prescription file.' });
    }

    const fileName = sanitizeFileName(req.body?.fileName);
    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(req.body?.language, settings.language);

    try {
      const rawJson = await callGeminiJson({
        userId,
        endpoint: 'doctor_prescription_analyze',
        systemInstruction: buildDoctorSystemPrompt({
          language,
          healthProfile: settings.shareProfileWithAi ? profile : null,
          topic: 'medication',
          emergency: null,
        }),
        input: [
          {
            type: validation.kind === 'document' ? 'document' : 'image',
            mime_type: validation.mimeType,
            data: validation.base64Data,
          },
          {
            type: 'text',
            text: [
              `Read this uploaded medical prescription (${fileName}) with extreme care.`,
              'CRITICAL ANTI-HALLUCINATION RULES:',
              '- NEVER invent, guess, or silently alter any medicine name, strength, dosage, frequency, or duration.',
              '- If handwriting or text is unclear/partially cut off/ambiguous, write "Uncertain" for that field, set uncertain: true, provide uncertaintyReason, AND estimate imageRegion {x,y,w,h} in percentages (0-100) bounding that medicine line on the page.',
              '- Separate exact OCR text (rawOcrText) from AI educational explanations (medicines).',
              '- Do NOT claim any combination is "safe" or "unsafe" or advise stopping prescribed medicines. Always advise checking with the prescribing doctor or pharmacist.',
              'Return ONLY valid JSON with these exact keys:',
              '{"prescriptionDate": string, "doctorName": string, "rawOcrText": string, "doctorNotes": string, "rows": [{"medicineName": string, "strength": string, "writtenDosage": string, "frequency": string, "duration": string, "route": string, "instructions": string, "uncertain": boolean, "uncertaintyReason": string, "imageRegion": {"x": number, "y": number, "w": number, "h": number} | null}], "medicines": [{"brandName": string, "genericName": string, "activeIngredient": string, "drugClass": string, "strength": string, "dosageForm": string, "purpose": string, "howItWorks": string, "commonSideEffects": string[], "seriousWarnings": string[], "contraindications": string[], "interactions": string[], "foodInteractions": string[], "precautions": string[], "pregnancyBreastfeeding": string, "banglaExplanation": string}], "interactions": [{"medicines": string[], "severity": "HIGH" | "MODERATE" | "LOW" | "INFO", "type": "interaction" | "duplicate_ingredient" | "overlap", "summary": string, "evidence": string, "advice": string}], "missingInfoFlags": string[], "questionsForDoctor": string[], "disclaimer": string}',
            ].join('\n'),
          },
        ],
      });

      const parsed = extractJsonObject(rawJson) || {};
      const rows = normalizePrescriptionRows(parsed.rows);

      const medsRaw = Array.isArray(parsed.medicines) ? parsed.medicines : [];
      const baseMedicines: DoctorPrescriptionMedicineCard[] = medsRaw
        .map((item): DoctorPrescriptionMedicineCard | null => {
          const obj = (item || {}) as Record<string, unknown>;
          const brandName = typeof obj.brandName === 'string' ? obj.brandName.trim() : '';
          if (!brandName) return null;
          return {
            brandName: brandName.slice(0, 120),
            genericName:
              typeof obj.genericName === 'string' && obj.genericName.trim()
                ? obj.genericName.trim().slice(0, 140)
                : 'Uncertain — confirm on package/pharmacy',
            activeIngredient:
              typeof obj.activeIngredient === 'string' ? obj.activeIngredient.trim().slice(0, 160) : '',
            drugClass: typeof obj.drugClass === 'string' ? obj.drugClass.trim().slice(0, 120) : '',
            strength: typeof obj.strength === 'string' ? obj.strength.trim().slice(0, 80) : '',
            dosageForm: typeof obj.dosageForm === 'string' ? obj.dosageForm.trim().slice(0, 80) : '',
            purpose: typeof obj.purpose === 'string' ? obj.purpose.trim().slice(0, 320) : '',
            howItWorks: typeof obj.howItWorks === 'string' ? obj.howItWorks.trim().slice(0, 360) : '',
            commonSideEffects: toStringArray(obj.commonSideEffects, 8),
            seriousWarnings: toStringArray(obj.seriousWarnings, 8),
            contraindications: toStringArray(obj.contraindications, 6),
            interactions: toStringArray(obj.interactions, 8),
            foodInteractions: toStringArray(obj.foodInteractions, 6),
            precautions: toStringArray(obj.precautions, 6),
            pregnancyBreastfeeding:
              typeof obj.pregnancyBreastfeeding === 'string'
                ? obj.pregnancyBreastfeeding.trim().slice(0, 260)
                : '',
            banglaExplanation:
              typeof obj.banglaExplanation === 'string'
                ? obj.banglaExplanation.trim().slice(0, 500)
                : '',
            sources: [],
          };
        })
        .filter((m): m is DoctorPrescriptionMedicineCard => m !== null)
        .slice(0, 15);

      // Attach verified live web-grounded source citations for up to 5 medicines
      const citationResults = await Promise.all(
        baseMedicines.slice(0, 5).map((m) =>
          fetchMedicineCitations(
            userId,
            m.genericName && !/uncertain|confirm/i.test(m.genericName) ? m.genericName : m.brandName
          )
        )
      );
      const medicines = baseMedicines.map((m, i) => ({
        ...m,
        sources: i < citationResults.length ? citationResults[i] : [],
      }));

      const rawInteractions = Array.isArray(parsed.interactions) ? parsed.interactions : [];
      const modelInteractions: DoctorInteractionAlert[] = rawInteractions
        .map((item) => {
          const obj = (item || {}) as Record<string, unknown>;
          const sevRaw = typeof obj.severity === 'string' ? obj.severity.toUpperCase().trim() : 'INFO';
          const severity: DoctorInteractionAlert['severity'] =
            sevRaw === 'HIGH' || sevRaw === 'MODERATE' || sevRaw === 'LOW' ? sevRaw : 'INFO';
          const typeRaw = typeof obj.type === 'string' ? obj.type.toLowerCase().trim() : 'interaction';
          const type: DoctorInteractionAlert['type'] =
            typeRaw === 'duplicate_ingredient' || typeRaw === 'overlap' ? typeRaw : 'interaction';
          const summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';
          if (!summary) return null;
          return {
            medicines: toStringArray(obj.medicines, 6),
            severity,
            type,
            summary: summary.slice(0, 320),
            evidence: typeof obj.evidence === 'string' ? obj.evidence.trim().slice(0, 260) : '',
            advice:
              typeof obj.advice === 'string' && obj.advice.trim()
                ? obj.advice.trim().slice(0, 260)
                : 'Discuss this with your prescribing doctor or pharmacist before making any changes.',
          };
        })
        .filter((a): a is DoctorInteractionAlert => Boolean(a))
        .slice(0, 12);

      const duplicateAlerts = detectDuplicateActiveIngredients(medicines);
      const mergedInteractions = [...duplicateAlerts, ...modelInteractions].slice(0, 15);

      const recordId = `rx_${crypto.randomUUID().slice(0, 12)}`;
      const analyzedAt = new Date().toISOString();
      const uncertainCount = rows.filter((r) => r.uncertain).length;
      let savedToReports = false;

      if (settings.allowReportSummarySaving) {
        await saveDoctorReportSummary(userId, {
          id: recordId,
          fileName,
          documentType: 'Prescription',
          analyzedAt,
          summary: `${rows.length} medicine entries read (${uncertainCount} marked uncertain). Confirm with your doctor or pharmacist.`,
          abnormalCount: uncertainCount,
          kind: 'prescription',
        });
        savedToReports = true;
      }

      const response: DoctorPrescriptionAnalysis = {
        id: recordId,
        fileName,
        analyzedAt,
        prescriptionDate:
          typeof parsed.prescriptionDate === 'string' && parsed.prescriptionDate.trim()
            ? parsed.prescriptionDate.trim().slice(0, 60)
            : 'Not visible',
        doctorName:
          typeof parsed.doctorName === 'string' && parsed.doctorName.trim()
            ? parsed.doctorName.trim().slice(0, 100)
            : 'Not visible',
        rawOcrText:
          typeof parsed.rawOcrText === 'string' ? parsed.rawOcrText.trim().slice(0, 3000) : '',
        doctorNotes:
          typeof parsed.doctorNotes === 'string' ? parsed.doctorNotes.trim().slice(0, 800) : '',
        rows,
        medicines,
        interactions: mergedInteractions,
        missingInfoFlags: toStringArray(parsed.missingInfoFlags, 10),
        questionsForDoctor: toStringArray(parsed.questionsForDoctor, 8),
        disclaimer:
          typeof parsed.disclaimer === 'string' && parsed.disclaimer.trim()
            ? parsed.disclaimer.trim()
            : 'OCR transcription and educational explanations only. Raw prescription files are not saved on the server. Confirm every medicine name and dose with your prescribing doctor or licensed pharmacist.',
        savedToReports,
      };
      return res.json(response);
    } catch (err) {
      const safe = sanitizeGeminiError(err);
      return res.status(safe.status).json({ error: safe.message });
    }
  });

  router.post('/doctor/prescription/compare', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_rx_cmp:${userId}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Comparison limit reached. Please wait briefly.' });
    }

    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(req.body?.language, settings.language);
    const activeProfile = settings.shareProfileWithAi ? profile : null;

    try {
      let leftRows: DoctorPrescriptionRow[] = [];
      let rightRows: DoctorPrescriptionRow[] = [];
      let leftLabel =
        typeof req.body?.leftLabel === 'string' && req.body.leftLabel.trim()
          ? sanitizeFileName(req.body.leftLabel)
          : 'Prescription A';
      let rightLabel =
        typeof req.body?.rightLabel === 'string' && req.body.rightLabel.trim()
          ? sanitizeFileName(req.body.rightLabel)
          : 'Prescription B';

      if (req.body?.leftFile?.base64Data) {
        const lv = validateMedicalUpload({
          mimeType: req.body.leftFile.mimeType,
          base64Data: req.body.leftFile.base64Data,
          fileName: req.body.leftFile.fileName,
        });
        if (!lv.valid || !lv.base64Data || !lv.mimeType) {
          return res.status(400).json({ error: lv.error || 'Invalid first prescription file.' });
        }
        leftLabel = sanitizeFileName(req.body.leftFile.fileName);
        leftRows = await extractPrescriptionRowsFromUpload({
          userId,
          language,
          profile: activeProfile,
          fileName: leftLabel,
          kind: lv.kind === 'document' ? 'document' : 'image',
          mimeType: lv.mimeType,
          base64Data: lv.base64Data,
        });
      } else if (Array.isArray(req.body?.leftRows)) {
        leftRows = normalizePrescriptionRows(req.body.leftRows);
      }

      if (req.body?.rightFile?.base64Data) {
        const rv = validateMedicalUpload({
          mimeType: req.body.rightFile.mimeType,
          base64Data: req.body.rightFile.base64Data,
          fileName: req.body.rightFile.fileName,
        });
        if (!rv.valid || !rv.base64Data || !rv.mimeType) {
          return res.status(400).json({ error: rv.error || 'Invalid second prescription file.' });
        }
        rightLabel = sanitizeFileName(req.body.rightFile.fileName);
        rightRows = await extractPrescriptionRowsFromUpload({
          userId,
          language,
          profile: activeProfile,
          fileName: rightLabel,
          kind: rv.kind === 'document' ? 'document' : 'image',
          mimeType: rv.mimeType,
          base64Data: rv.base64Data,
        });
      } else if (Array.isArray(req.body?.rightRows)) {
        rightRows = normalizePrescriptionRows(req.body.rightRows);
      }

      if (leftRows.length === 0 && rightRows.length === 0) {
        return res.status(400).json({ error: 'Please provide two prescriptions to compare.' });
      }

      const comparison = comparePrescriptionRowLists(leftLabel, leftRows, rightLabel, rightRows);
      return res.json(comparison);
    } catch (err) {
      const safe = sanitizeGeminiError(err);
      return res.status(safe.status).json({ error: safe.message });
    }
  });

  router.post('/doctor/research', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_research:${userId}`, 12, 60_000)) {
      return res.status(429).json({ error: 'Medical research limit reached. Please wait briefly.' });
    }

    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 180) : '';
    if (query.length < 2) {
      return res.status(400).json({ error: 'Please enter a medicine name or medical topic to research.' });
    }

    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(req.body?.language, settings.language);

    try {
      const grounded = await callGeminiGrounded({
        userId,
        endpoint: 'doctor_research',
        systemInstruction: buildDoctorSystemPrompt({
          language,
          healthProfile: settings.shareProfileWithAi ? profile : null,
          topic: detectMedicalTopic(query),
          emergency: detectMedicalEmergency(query),
        }),
        prompt: [
          `Conduct careful, evidence-oriented medical reference research on: "${query}".`,
          'Prioritize authoritative sources such as MedlinePlus, U.S. FDA, NHS UK, WHO, DrugBank, PubMed/NCBI, Mayo Clinic, or Bangladesh DGDA when available.',
          'STRICT RULES:',
          '- Never fabricate statistics, clinical claims, dosages, or source URLs.',
          '- Never prescribe or instruct stopping prescribed medications.',
          '- Include a clear, friendly Bangla summary (banglaSummary).',
          'Return ONLY valid JSON with these exact keys:',
          '{"overview": string, "activeIngredients": string[], "mechanismOfAction": string, "uses": string[], "sideEffects": string[], "contraindications": string[], "interactions": string[], "precautions": string[], "keyFindings": string[], "banglaSummary": string, "disclaimer": string}',
        ].join('\n'),
      });

      const parsed = extractJsonObject(grounded.text) || {};
      const report: DoctorMedicalResearchReport = {
        id: `mres_${crypto.randomUUID().slice(0, 12)}`,
        query,
        researchDate: new Date().toISOString(),
        overview:
          typeof parsed.overview === 'string' && parsed.overview.trim()
            ? parsed.overview.trim()
            : grounded.text.slice(0, 1400) || 'No detailed overview returned. Please refine your query.',
        activeIngredients: toStringArray(parsed.activeIngredients, 10),
        mechanismOfAction:
          typeof parsed.mechanismOfAction === 'string' ? parsed.mechanismOfAction.trim() : '',
        uses: toStringArray(parsed.uses, 10),
        sideEffects: toStringArray(parsed.sideEffects, 10),
        contraindications: toStringArray(parsed.contraindications, 8),
        interactions: toStringArray(parsed.interactions, 10),
        precautions: toStringArray(parsed.precautions, 8),
        keyFindings: toStringArray(parsed.keyFindings, 8),
        banglaSummary:
          typeof parsed.banglaSummary === 'string' ? parsed.banglaSummary.trim() : '',
        sources: grounded.sources,
        disclaimer:
          typeof parsed.disclaimer === 'string' && parsed.disclaimer.trim()
            ? parsed.disclaimer.trim()
            : 'Educational medical research summary only — not a substitute for professional medical advice or diagnosis.',
      };
      return res.json(report);
    } catch (err) {
      const safe = sanitizeGeminiError(err);
      return res.status(safe.status).json({ error: safe.message });
    }
  });

  router.get('/doctor/reports', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const reports = await listDoctorReportSummaries(req.dbUser!.id);
      return res.json({ reports });
    } catch {
      return res.status(500).json({ error: 'Unable to load saved reports.' });
    }
  });

  router.post('/doctor/reports', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`doctor_rep_save:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Too many save requests. Please wait briefly.' });
      }
      const body = (req.body || {}) as Partial<DoctorReportSummaryRecord>;
      const title = typeof body.fileName === 'string' ? sanitizeFileName(body.fileName) : 'Saved medical summary';
      const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 600) : '';
      if (!summary) {
        return res.status(400).json({ error: 'Report summary text is required.' });
      }
      const kind =
        body.kind === 'prescription' || body.kind === 'research' ? body.kind : 'lab_report';
      const record: DoctorReportSummaryRecord = {
        id:
          typeof body.id === 'string' && SAFE_SESSION_ID_RE.test(body.id)
            ? body.id
            : `rep_${crypto.randomUUID().slice(0, 12)}`,
        fileName: title,
        documentType:
          typeof body.documentType === 'string' && body.documentType.trim()
            ? body.documentType.trim().slice(0, 80)
            : kind === 'prescription'
              ? 'Prescription'
              : kind === 'research'
                ? 'Medical Research'
                : 'Health Report',
        analyzedAt: new Date().toISOString(),
        summary,
        abnormalCount: Math.max(0, Math.min(99, Math.round(Number(body.abnormalCount) || 0))),
        kind,
      };
      const reports = await saveDoctorReportSummary(userId, record);
      return res.json({ reports, saved: record });
    } catch {
      return res.status(500).json({ error: 'Unable to save medical report.' });
    }
  });

  router.delete('/doctor/reports/:reportId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const reportId = String(req.params.reportId || '');
      if (!SAFE_SESSION_ID_RE.test(reportId)) {
        return res.status(400).json({ error: 'Invalid report identifier.' });
      }
      const reports = await deleteDoctorReportSummary(req.dbUser!.id, reportId);
      return res.json({ reports });
    } catch {
      return res.status(500).json({ error: 'Unable to delete report.' });
    }
  });

  router.get('/doctor/reminders', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const reminders = await listDoctorReminders(req.dbUser!.id);
      return res.json({ reminders });
    } catch {
      return res.status(500).json({ error: 'Unable to load medicine reminders.' });
    }
  });

  router.post('/doctor/reminders', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`doctor_rem_save:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Too many reminder requests. Please wait briefly.' });
      }
      const body = (req.body || {}) as {
        medicineName?: unknown;
        strength?: unknown;
        writtenInstruction?: unknown;
        scheduleNote?: unknown;
        confirmedByUser?: unknown;
        uncertain?: unknown;
      };
      // Safety gate: never create a reminder from unconfirmed or uncertain OCR text
      if (body.confirmedByUser !== true || body.uncertain === true) {
        return res.status(400).json({
          error:
            'Safety check: Please verify uncertain prescription handwriting against the original paper before saving a medicine reminder.',
        });
      }
      const medicineName = typeof body.medicineName === 'string' ? body.medicineName.trim().slice(0, 120) : '';
      if (!medicineName || /\b(uncertain|unclear|illegible)\b/i.test(medicineName)) {
        return res.status(400).json({ error: 'A verified medicine name is required for a reminder.' });
      }
      const reminder: DoctorReminderItem = {
        id: `rem_${crypto.randomUUID().slice(0, 12)}`,
        medicineName,
        strength: typeof body.strength === 'string' ? body.strength.trim().slice(0, 80) : '',
        writtenInstruction:
          typeof body.writtenInstruction === 'string' ? body.writtenInstruction.trim().slice(0, 200) : '',
        scheduleNote: typeof body.scheduleNote === 'string' ? body.scheduleNote.trim().slice(0, 200) : '',
        createdAt: new Date().toISOString(),
        confirmedByUser: true,
      };
      const reminders = await saveDoctorReminder(userId, reminder);
      return res.json({ reminders, saved: reminder });
    } catch {
      return res.status(500).json({ error: 'Unable to save medicine reminder.' });
    }
  });

  router.delete('/doctor/reminders/:reminderId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const reminderId = String(req.params.reminderId || '');
      if (!SAFE_SESSION_ID_RE.test(reminderId)) {
        return res.status(400).json({ error: 'Invalid reminder identifier.' });
      }
      const reminders = await deleteDoctorReminder(req.dbUser!.id, reminderId);
      return res.json({ reminders });
    } catch {
      return res.status(500).json({ error: 'Unable to delete medicine reminder.' });
    }
  });

  router.post('/doctor/image/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`doctor_img:${userId}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Image analysis limit reached. Please wait briefly.' });
    }

    const validation = validateMedicalUpload({
      mimeType: req.body?.mimeType,
      base64Data: req.body?.base64Data,
      fileName: req.body?.fileName,
      imagesOnly: true,
    });
    if (!validation.valid || !validation.base64Data || !validation.mimeType) {
      return res.status(400).json({ error: validation.error || 'Invalid image upload.' });
    }

    const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 600) : '';
    const fileName = sanitizeFileName(req.body?.fileName);
    const [settings, profile] = await Promise.all([
      getUserDoctorSettings(userId),
      getUserDoctorProfile(userId),
    ]);
    const language = resolveLanguage(req.body?.language, settings.language);

    try {
      const rawJson = await callGeminiJson({
        userId,
        endpoint: 'doctor_image_analyze',
        systemInstruction: buildDoctorSystemPrompt({
          language,
          healthProfile: settings.shareProfileWithAi ? profile : null,
          topic: detectMedicalTopic(question),
          emergency: detectMedicalEmergency(question),
        }),
        input: [
          {
            type: 'image',
            mime_type: validation.mimeType,
            data: validation.base64Data,
          },
          {
            type: 'text',
            text: [
              `Provide cautious, educational observations about this user-uploaded health-related image (${fileName}).`,
              question ? `User question: ${question}` : 'User asked for general educational observations.',
              'NEVER state a definitive diagnosis. Explicitly list image limitations and recommend in-person clinical evaluation when appropriate.',
              'Return ONLY valid JSON with these exact keys:',
              '{"category": string, "summary": string, "observations": string[], "whatToWatchFor": string[], "questionsForDoctor": string[], "limitations": string[], "disclaimer": string}',
            ].join('\n'),
          },
        ],
      });

      const parsed = extractJsonObject(rawJson) || {};
      const summary =
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : 'General visual observations only — an in-person doctor examination is needed for accurate assessment.';
      const emergency = detectMedicalEmergency(`${question} ${summary}`);

      const response: DoctorImageAnalysis = {
        id: `img_${crypto.randomUUID().slice(0, 12)}`,
        fileName,
        category:
          typeof parsed.category === 'string' && parsed.category.trim()
            ? parsed.category.trim()
            : 'Health-related image',
        summary,
        observations: toStringArray(parsed.observations, 8),
        whatToWatchFor: toStringArray(parsed.whatToWatchFor, 8),
        questionsForDoctor: toStringArray(parsed.questionsForDoctor, 6),
        limitations: toStringArray(parsed.limitations, 6),
        disclaimer:
          typeof parsed.disclaimer === 'string' && parsed.disclaimer.trim()
            ? parsed.disclaimer.trim()
            : 'Visual AI observations cannot diagnose skin, injury, or medical conditions. Image is not saved on the server.',
        emergency,
      };
      return res.json(response);
    } catch (err) {
      const safe = sanitizeGeminiError(err);
      return res.status(safe.status).json({ error: safe.message });
    }
  });

  return router;
}

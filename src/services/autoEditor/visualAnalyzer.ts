import fs from 'node:fs';
import type { AutoEditorVisualAnalysis, NormalizedBox } from '../../types/autoEditor.ts';
import {
  getTextFallbackChain,
  isGeminiConfigured,
  resolveThinkingConfig,
  runWithGeminiFailover,
  withRetryAndTimeout,
} from '../gemini/serverClient.ts';
import { safeUnlinkAutoEditorAbsolute } from './storageAdapter.ts';

function clamp01(v: unknown, fallback = 0.5): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, Math.round(n * 1000) / 1000));
}

function sanitizeBox(raw: unknown): NormalizedBox | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const x = clamp01(o.x, -1);
  const y = clamp01(o.y, -1);
  const w = clamp01(o.w, -1);
  const h = clamp01(o.h, -1);
  if (x < 0 || y < 0 || w <= 0.02 || h <= 0.02) return null;
  const confidence = clamp01(o.confidence, 0.55);
  return {
    x,
    y,
    w: Math.min(1 - x, w),
    h: Math.min(1 - y, h),
    label: typeof o.label === 'string' ? o.label.slice(0, 48) : undefined,
    confidence,
    uncertain: confidence < 0.65 || Boolean(o.uncertain),
  };
}

export function buildEmptyVisualAnalysis(
  status: 'unavailable_no_key' | 'failed',
  note: string
): AutoEditorVisualAnalysis {
  return {
    status,
    providerUsed: null,
    framesAnalyzed: 0,
    note,
    visiblePeopleCount: { value: null, confidence: 0, uncertain: true },
    mainSpeakerBox: null,
    faceBoxes: [],
    bodyBoxes: [],
    objects: [],
    productLocations: [],
    safeTextZones: [
      { zone: 'bottom', score: 0.7 },
      { zone: 'top', score: 0.65 },
    ],
    negativeSpaceHint: null,
    cameraMovement: { value: 'unknown', confidence: 0 },
    importantMoments: [],
    compositingRecommended: false,
    foregroundBackgroundNote: null,
  };
}

export async function analyzeKeyframesWithGeminiVision(params: {
  userId: number;
  keyframes: Array<{ timeSec: number; filePath: string; mimeType: 'image/jpeg' }>;
  durationSec: number;
  signal?: AbortSignal;
}): Promise<AutoEditorVisualAnalysis> {
  if (params.keyframes.length === 0) {
    return buildEmptyVisualAnalysis('failed', 'No readable keyframes could be extracted from the video.');
  }

  if (!isGeminiConfigured()) {
    for (const kf of params.keyframes) safeUnlinkAutoEditorAbsolute(kf.filePath);
    return buildEmptyVisualAnalysis(
      'unavailable_no_key',
      'Gemini API key not configured — visual object/face detection skipped (no visual facts invented).'
    );
  }

  try {
    const selected = params.keyframes.slice(0, 10);
    const frameParts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
    const timestamps: number[] = [];

    for (const kf of selected) {
      if (!fs.existsSync(kf.filePath)) continue;
      const b64 = fs.readFileSync(kf.filePath).toString('base64');
      frameParts.push({ text: `[Frame at ${kf.timeSec.toFixed(2)}s]` });
      frameParts.push({ inlineData: { data: b64, mimeType: kf.mimeType } });
      timestamps.push(kf.timeSec);
    }

    if (timestamps.length === 0) {
      return buildEmptyVisualAnalysis('failed', 'Keyframe files could not be read.');
    }

    const prompt = `You are a computer vision analyst inspecting ${timestamps.length} real keyframes extracted from a ${params.durationSec.toFixed(1)}s video (timestamps: ${timestamps.join(', ')}s).

Report ONLY what you actually observe in the images. Do NOT guess or invent objects, products, or people that are not visibly present. Mark low-confidence guesses with confidence < 0.65 and uncertain: true.

Return STRICT JSON with this exact shape (no markdown):
{
  "visiblePeopleCount": { "value": number_or_null, "confidence": 0.0-1.0, "uncertain": boolean },
  "mainSpeakerBox": { "x": 0-1, "y": 0-1, "w": 0-1, "h": 0-1, "label": "speaker", "confidence": 0-1 } | null,
  "faceBoxes": [{ "x": 0-1, "y": 0-1, "w": 0-1, "h": 0-1, "label": "face", "confidence": 0-1 }],
  "bodyBoxes": [{ "x": 0-1, "y": 0-1, "w": 0-1, "h": 0-1, "label": "person", "confidence": 0-1 }],
  "objects": [{ "label": "string", "confidence": 0-1, "uncertain": boolean }],
  "productLocations": [{ "x": 0-1, "y": 0-1, "w": 0-1, "h": 0-1, "label": "product name", "confidence": 0-1 }],
  "safeTextZones": [{ "zone": "top"|"bottom"|"upper_left"|"upper_right"|"lower_third", "score": 0-1 }],
  "negativeSpaceHint": "short note about empty areas safe for text",
  "cameraMovement": { "value": "static"|"pan"|"tilt"|"zoom"|"handheld"|"mixed"|"unknown", "confidence": 0-1 },
  "importantMoments": [{ "timeSec": number, "description": "short factual description", "importance": "hook"|"key_point"|"demo"|"reaction"|"ending"|"b_roll", "confidence": 0-1 }],
  "compositingRecommended": boolean,
  "foregroundBackgroundNote": "short note if foreground text-behind-subject is helpful"
}`;

    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const model = chain[0] || 'gemini-3.5-flash-lite';

    const response = await runWithGeminiFailover(
      params.userId,
      async ({ ai }) =>
        withRetryAndTimeout(
          () =>
            ai.models.generateContent({
              model,
              contents: [{ role: 'user', parts: [...frameParts, { text: prompt }] }],
              config: {
                responseMimeType: 'application/json',
                thinkingConfig: resolveThinkingConfig(model, 'MINIMAL'),
              },
            }),
          { timeoutMs: 35_000, maxRetries: 1 }
        ),
      { endpoint: 'auto_editor_vision', model }
    );

    const rawText = (response.text || '').trim();
    const startIdx = rawText.indexOf('{');
    const endIdx = rawText.lastIndexOf('}');
    if (startIdx === -1 || endIdx <= startIdx) {
      return buildEmptyVisualAnalysis('failed', 'Vision model returned non-JSON output.');
    }

    const parsed = JSON.parse(rawText.slice(startIdx, endIdx + 1)) as Record<string, unknown>;
    const vpc = (parsed.visiblePeopleCount || {}) as Record<string, unknown>;
    const peopleNum = typeof vpc.value === 'number' && Number.isFinite(vpc.value) ? Math.max(0, Math.round(vpc.value)) : null;
    const peopleConf = clamp01(vpc.confidence, 0.5);

    const faceBoxes = (Array.isArray(parsed.faceBoxes) ? parsed.faceBoxes : [])
      .map(sanitizeBox)
      .filter((b): b is NormalizedBox => Boolean(b))
      .slice(0, 12);
    const bodyBoxes = (Array.isArray(parsed.bodyBoxes) ? parsed.bodyBoxes : [])
      .map(sanitizeBox)
      .filter((b): b is NormalizedBox => Boolean(b))
      .slice(0, 12);
    const productLocations = (Array.isArray(parsed.productLocations) ? parsed.productLocations : [])
      .map(sanitizeBox)
      .filter((b): b is NormalizedBox => Boolean(b))
      .slice(0, 8);

    const objects = (Array.isArray(parsed.objects) ? parsed.objects : [])
      .slice(0, 16)
      .map((obj) => {
        const o = (obj || {}) as Record<string, unknown>;
        const conf = clamp01(o.confidence, 0.5);
        return {
          label: String(o.label || 'object').slice(0, 48),
          confidence: conf,
          uncertain: conf < 0.65 || Boolean(o.uncertain),
          box: sanitizeBox(o.box),
        };
      })
      .filter((o) => o.label.length > 0);

    const validZones = new Set(['top', 'bottom', 'upper_left', 'upper_right', 'lower_third']);
    const safeTextZones = (Array.isArray(parsed.safeTextZones) ? parsed.safeTextZones : [])
      .map((z) => {
        const zo = (z || {}) as Record<string, unknown>;
        const zone = String(zo.zone || 'bottom');
        return validZones.has(zone)
          ? { zone: zone as AutoEditorVisualAnalysis['safeTextZones'][0]['zone'], score: clamp01(zo.score, 0.6) }
          : null;
      })
      .filter((z): z is AutoEditorVisualAnalysis['safeTextZones'][0] => Boolean(z));

    const camObj = (parsed.cameraMovement || {}) as Record<string, unknown>;
    const validCam = new Set(['static', 'pan', 'tilt', 'zoom', 'handheld', 'mixed', 'unknown']);
    const camVal = validCam.has(String(camObj.value))
      ? (String(camObj.value) as AutoEditorVisualAnalysis['cameraMovement']['value'])
      : 'unknown';

    const validImp = new Set(['hook', 'key_point', 'demo', 'reaction', 'ending', 'b_roll']);
    const importantMoments = (Array.isArray(parsed.importantMoments) ? parsed.importantMoments : [])
      .slice(0, 10)
      .map((m) => {
        const mo = (m || {}) as Record<string, unknown>;
        return {
          timeSec: Math.max(0, Math.min(params.durationSec, Number(mo.timeSec) || 0)),
          description: String(mo.description || '').slice(0, 180),
          importance: validImp.has(String(mo.importance))
            ? (String(mo.importance) as AutoEditorVisualAnalysis['importantMoments'][0]['importance'])
            : 'key_point',
          confidence: clamp01(mo.confidence, 0.6),
        };
      })
      .filter((m) => m.description.length > 0);

    return {
      status: 'completed',
      providerUsed: model,
      framesAnalyzed: timestamps.length,
      note: `Inspected ${timestamps.length} real extracted keyframe(s) via ${model}. Items below 65% confidence are tagged uncertain.`,
      visiblePeopleCount: {
        value: peopleNum,
        confidence: peopleConf,
        uncertain: peopleConf < 0.65 || Boolean(vpc.uncertain),
      },
      mainSpeakerBox: sanitizeBox(parsed.mainSpeakerBox) || faceBoxes[0] || null,
      faceBoxes,
      bodyBoxes,
      objects,
      productLocations,
      safeTextZones: safeTextZones.length > 0 ? safeTextZones : [{ zone: 'bottom', score: 0.7 }],
      negativeSpaceHint: typeof parsed.negativeSpaceHint === 'string' ? parsed.negativeSpaceHint.slice(0, 180) : null,
      cameraMovement: { value: camVal, confidence: clamp01(camObj.confidence, 0.5) },
      importantMoments,
      compositingRecommended: Boolean(parsed.compositingRecommended),
      foregroundBackgroundNote:
        typeof parsed.foregroundBackgroundNote === 'string' ? parsed.foregroundBackgroundNote.slice(0, 180) : null,
    };
  } catch (err) {
    return buildEmptyVisualAnalysis(
      'failed',
      `Vision analysis failed cleanly: ${err instanceof Error ? err.message.slice(0, 140) : 'unknown error'}`
    );
  }
}

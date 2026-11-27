import { Type } from '@google/genai';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { actionLogs, permissionRecords, screenShareSessions } from '../db/schema.ts';
import type {
  ScreenCaptureMode,
  ScreenShareSessionRecord,
  ScreenVisionAnalysis,
} from '../types/faiza.ts';
import {
  getTextFallbackChain,
  markModelUnsupported,
  runWithGeminiFailover,
  sanitizeGeminiError,
  withRetryAndTimeout,
} from './gemini/serverClient.ts';

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FRAME_BYTES = 6 * 1024 * 1024; // 6 MB decoded frame cap

function mapSession(row: typeof screenShareSessions.$inferSelect): ScreenShareSessionRecord {
  return {
    id: row.id,
    status: (row.status as ScreenShareSessionRecord['status']) || 'ACTIVE',
    captureSource: row.captureSource,
    captureMode: (row.captureMode as ScreenCaptureMode) || 'ON_DEMAND',
    intervalSec: row.intervalSec,
    lastAnalyzedAt: row.lastAnalyzedAt ? row.lastAnalyzedAt.toISOString() : null,
    lastSummary: row.lastSummary ?? null,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
  };
}

export async function startScreenSession(
  userId: number,
  params: {
    captureSource?: string;
    captureMode?: ScreenCaptureMode;
    intervalSec?: number;
  }
): Promise<ScreenShareSessionRecord> {
  // Close any stale active sessions for cleanliness
  await db
    .update(screenShareSessions)
    .set({ status: 'STOPPED', endedAt: new Date() })
    .where(and(eq(screenShareSessions.userId, userId), eq(screenShareSessions.status, 'ACTIVE')));

  // Ensure explicit user-initiated screen viewing & analysis permissions are active when user clicks Start Share
  for (const key of ['screen_viewing', 'screen_analysis']) {
    await db
      .insert(permissionRecords)
      .values({
        userId,
        permissionKey: key,
        granted: true,
        requiresConfirmation: false,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [permissionRecords.userId, permissionRecords.permissionKey],
        set: { granted: true, updatedAt: new Date() },
      });
  }

  const mode: ScreenCaptureMode =
    params.captureMode === 'CHANGE_TRIGGERED' || params.captureMode === 'INTERVAL'
      ? params.captureMode
      : 'ON_DEMAND';

  const intervalSec =
    typeof params.intervalSec === 'number' && Number.isFinite(params.intervalSec)
      ? Math.min(120, Math.max(4, Math.round(params.intervalSec)))
      : 10;

  const [created] = await db
    .insert(screenShareSessions)
    .values({
      userId,
      status: 'ACTIVE',
      captureSource: (params.captureSource || 'screen').slice(0, 80),
      captureMode: mode,
      intervalSec,
    })
    .returning();

  await db.insert(actionLogs).values({
    userId,
    module: 'VISION',
    action: 'start_screen_share',
    target: created.captureSource,
    status: 'ALLOWED',
    details: { sessionId: created.id, captureMode: mode, intervalSec },
  });

  return mapSession(created);
}

export async function updateScreenSession(
  userId: number,
  sessionId: string,
  patch: {
    status?: 'ACTIVE' | 'PAUSED' | 'STOPPED';
    captureMode?: ScreenCaptureMode;
    intervalSec?: number;
  }
): Promise<ScreenShareSessionRecord | null> {
  const updates: Partial<typeof screenShareSessions.$inferInsert> = {};
  if (patch.status === 'ACTIVE' || patch.status === 'PAUSED' || patch.status === 'STOPPED') {
    updates.status = patch.status;
    if (patch.status === 'STOPPED') updates.endedAt = new Date();
  }
  if (
    patch.captureMode === 'ON_DEMAND' ||
    patch.captureMode === 'CHANGE_TRIGGERED' ||
    patch.captureMode === 'INTERVAL'
  ) {
    updates.captureMode = patch.captureMode;
  }
  if (typeof patch.intervalSec === 'number' && Number.isFinite(patch.intervalSec)) {
    updates.intervalSec = Math.min(120, Math.max(4, Math.round(patch.intervalSec)));
  }

  const [updated] = await db
    .update(screenShareSessions)
    .set(updates)
    .where(and(eq(screenShareSessions.id, sessionId), eq(screenShareSessions.userId, userId)))
    .returning();

  if (!updated) return null;

  await db.insert(actionLogs).values({
    userId,
    module: 'VISION',
    action: `screen_share_${updated.status.toLowerCase()}`,
    target: updated.id,
    status: updated.status === 'STOPPED' ? 'STOPPED' : 'ALLOWED',
    details: { captureMode: updated.captureMode, intervalSec: updated.intervalSec },
  });

  return mapSession(updated);
}

export async function listRecentScreenSessions(userId: number): Promise<ScreenShareSessionRecord[]> {
  const rows = await db
    .select()
    .from(screenShareSessions)
    .where(eq(screenShareSessions.userId, userId))
    .orderBy(desc(screenShareSessions.startedAt))
    .limit(12);
  return rows.map(mapSession);
}

export async function analyzeScreenFrame(
  userId: number,
  params: {
    imageBase64: string;
    mimeType?: string;
    prompt?: string;
    sessionId?: string;
  }
): Promise<{ success: boolean; analysis?: ScreenVisionAnalysis; error?: string; status?: number }> {
  // Check granular Screen Viewing & Screen Analysis permissions in PostgreSQL
  const permRows = await db
    .select()
    .from(permissionRecords)
    .where(eq(permissionRecords.userId, userId));

  const permMap = new Map(permRows.map((r) => [r.permissionKey, r.granted]));
  if (permMap.get('screen_viewing') === false || permMap.get('screen_analysis') === false) {
    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_screen_frame',
      target: params.sessionId || 'active-screen',
      status: 'BLOCKED',
      details: { reason: 'Screen viewing or analysis permission is revoked.' },
    });
    return {
      success: false,
      status: 403,
      error: 'Screen viewing or screen analysis permission is disabled in Device Control > Permissions.',
    };
  }

  const mimeType = (params.mimeType || 'image/jpeg').toLowerCase().trim();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      success: false,
      status: 400,
      error: 'Unsupported image format. Capture must be image/jpeg, image/png, or image/webp.',
    };
  }

  const cleanBase64 = params.imageBase64
    .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    .trim();

  if (!cleanBase64) {
    return { success: false, status: 400, error: 'Captured screen frame is empty.' };
  }

  const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (approxBytes > MAX_FRAME_BYTES) {
    return {
      success: false,
      status: 413,
      error: 'Captured frame exceeds 6 MB limit. Reduce capture scale and try again.',
    };
  }

  const userQuestion =
    (params.prompt || '').trim() ||
    'Analyze what is currently visible on the screen, extract important OCR text, identify active apps or errors, and recommend the clearest next step.';

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash');
    const resp = await runWithGeminiFailover(userId, async ({ ai }) => {
      let lastErr: unknown = null;
      for (const model of chain) {
        try {
          return await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        inlineData: {
                          mimeType,
                          data: cleanBase64,
                        },
                      },
                      {
                        text: `You are FAIZA Screen Vision Inspector. Carefully examine this real screen capture and answer: "${userQuestion}". Extract real visible OCR text, active applications/windows, key clickable UI elements with approximate positions, any error messages, and one concise actionable next step. Never invent UI elements not visible in the image.`,
                      },
                    ],
                  },
                ],
                config: {
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      summary: { type: Type.STRING },
                      ocrText: { type: Type.STRING },
                      visibleApps: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      uiElements: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            label: { type: Type.STRING },
                            elementType: { type: Type.STRING },
                            locationHint: { type: Type.STRING },
                          },
                          required: ['label', 'elementType', 'locationHint'],
                        },
                      },
                      detectedErrors: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      suggestedNextStep: { type: Type.STRING },
                    },
                    required: [
                      'summary',
                      'ocrText',
                      'visibleApps',
                      'uiElements',
                      'detectedErrors',
                      'suggestedNextStep',
                    ],
                  },
                },
              }),
            { timeoutMs: 28000, maxRetries: 1 }
          );
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const status = (err as { status?: number })?.status;
          if (status === 404 || msg.includes('NOT_FOUND') || msg.includes('is not supported')) {
            markModelUnsupported(model);
            continue;
          }
          throw err;
        }
      }
      throw lastErr;
    });

    const parsed = JSON.parse((resp.text || '{}').trim()) as Partial<ScreenVisionAnalysis>;
    const analysis: ScreenVisionAnalysis = {
      summary: typeof parsed.summary === 'string' ? parsed.summary : 'Screen analyzed.',
      ocrText: typeof parsed.ocrText === 'string' ? parsed.ocrText.slice(0, 8000) : '',
      visibleApps: Array.isArray(parsed.visibleApps)
        ? parsed.visibleApps.filter((x): x is string => typeof x === 'string').slice(0, 15)
        : [],
      uiElements: Array.isArray(parsed.uiElements)
        ? parsed.uiElements.slice(0, 25).map((el) => ({
            label: String(el?.label || ''),
            elementType: String(el?.elementType || 'element'),
            locationHint: String(el?.locationHint || ''),
          }))
        : [],
      detectedErrors: Array.isArray(parsed.detectedErrors)
        ? parsed.detectedErrors.filter((x): x is string => typeof x === 'string').slice(0, 10)
        : [],
      suggestedNextStep:
        typeof parsed.suggestedNextStep === 'string'
          ? parsed.suggestedNextStep
          : 'Continue working or ask FAIZA a follow-up question.',
      analyzedAt: new Date().toISOString(),
    };

    // Persist ONLY short text metadata summary — NEVER store raw screenshot image in DB
    if (params.sessionId) {
      await db
        .update(screenShareSessions)
        .set({
          lastAnalyzedAt: new Date(),
          lastSummary: analysis.summary.slice(0, 500),
        })
        .where(
          and(
            eq(screenShareSessions.id, params.sessionId),
            eq(screenShareSessions.userId, userId)
          )
        );
    }

    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_screen_frame',
      target: params.sessionId || 'transient-frame',
      status: 'EXECUTED',
      details: {
        visibleApps: analysis.visibleApps.slice(0, 6),
        errorsFound: analysis.detectedErrors.length,
      },
    });

    return { success: true, analysis };
  } catch (err) {
    const clean = sanitizeGeminiError(err);
    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_screen_frame',
      target: params.sessionId || 'transient-frame',
      status: 'FAILED',
      details: { error: clean.message },
    });
    return { success: false, status: clean.status, error: clean.message };
  }
}

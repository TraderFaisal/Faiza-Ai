import { auth } from '../../lib/firebase.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../../utils/safeJson.ts';
import type { AiCaptionRequest, AiCaptionResponse } from '../../types/captionStudio.ts';

export async function generateAiCaptions(payload: AiCaptionRequest): Promise<AiCaptionResponse> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetchWithRetry(resolveApiUrl('/api/caption-studio/generate'), {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, 'Caption Studio API');
    throw new Error(detail.message);
  }

  const data = await safeParseJsonResponse<Partial<AiCaptionResponse>>(res, 'Caption Studio API');

  if (!Array.isArray(data.captions) || data.captions.length === 0) {
    throw new Error('The AI service returned an empty caption list. Please try again.');
  }

  return {
    captions: data.captions,
    provider: data.provider || 'faiza-ai',
    model: data.model || 'default',
  };
}

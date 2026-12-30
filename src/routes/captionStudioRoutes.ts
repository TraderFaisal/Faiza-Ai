import express, { type Response } from 'express';
import { CAPTION_CATEGORY_MAP } from '../data/captionLibrary/categoriesMeta.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { inferCaptionLength, normalizeCaptionKey } from '../services/captionStudio/captionSearch.ts';
import { executeProviderCompletion } from '../services/multiAgent/providerHub.ts';
import type {
  AiGeneratedCaption,
  CaptionCategoryId,
  CaptionLanguage,
  CaptionLength,
  CaptionMood,
  CaptionStyle,
} from '../types/captionStudio.ts';

type RateLimitFn = (key: string, maxRequests?: number, windowMs?: number) => boolean;

const ALLOWED_LANGUAGES = new Set<CaptionLanguage>(['Bangla', 'English', 'Banglish']);
const ALLOWED_LENGTHS = new Set<CaptionLength>(['Short', 'Medium', 'Long']);
const ALLOWED_STYLES = new Set<CaptionStyle>([
  'Classy',
  'Emotional',
  'Aesthetic',
  'Deep',
  'Funny',
  'Warm',
  'Playful',
  'Inspired',
]);
const ALLOWED_MOODS = new Set<CaptionMood>([
  'Romantic',
  'Playful',
  'Peaceful',
  'Emotional',
  'Bold',
  'Warm',
  'Reflective',
  'Inspired',
  'Confident',
  'Wanderlust',
  'Celebratory',
  'Aesthetic',
  'Informative',
  'Funny',
  'Classy',
]);

function extractCaptionList(rawText: string): string[] {
  const trimmed = rawText.trim();
  const candidates: string[] = [];

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonSource = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(jsonSource) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { captions?: unknown[] }).captions)
        ? (parsed as { captions: unknown[] }).captions
        : null;
    if (arr) {
      for (const item of arr) {
        if (typeof item === 'string' && item.trim().length > 4) {
          candidates.push(item.trim());
        } else if (item && typeof item === 'object' && typeof (item as { text?: unknown }).text === 'string') {
          const text = (item as { text: string }).text.trim();
          if (text.length > 4) candidates.push(text);
        }
      }
    }
  } catch {
    // Fall back to line-based extraction for plain numbered/bulleted completions
    const lines = trimmed
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').replace(/^["'“]+|["'”]+$/g, '').trim())
      .filter((line) => line.length >= 10 && !/^[{[\]}]/.test(line) && !/^captions\s*:/i.test(line));
    candidates.push(...lines);
  }

  return candidates;
}

export function createCaptionStudioRouter(checkRateLimit: RateLimitFn) {
  const router = express.Router();

  router.post('/caption-studio/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser?.id;
    const rateKey = `caption-gen:${userId || req.ip}`;
    if (!checkRateLimit(rateKey, 18, 60_000)) {
      res.status(429).json({
        error: 'Too many generation requests. Please wait a minute and try again.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const rawTopic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const rawCategory = typeof body.category === 'string' ? body.category.trim() : 'social-media-aesthetic';
    const rawLanguage = typeof body.language === 'string' ? body.language.trim() : 'Bangla';
    const rawMood = typeof body.mood === 'string' ? body.mood.trim() : 'Warm';
    const rawLength = typeof body.length === 'string' ? body.length.trim() : 'Medium';
    const rawStyle = typeof body.style === 'string' ? body.style.trim() : 'Classy';
    const excludeTexts = Array.isArray(body.excludeTexts)
      ? body.excludeTexts
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .slice(0, 25)
          .map((v) => v.trim().slice(0, 260))
      : [];

    if (!rawTopic || rawTopic.length < 2) {
      res.status(400).json({ error: 'Please enter a short topic or idea for your captions.' });
      return;
    }

    if (rawTopic.length > 240) {
      res.status(400).json({ error: 'Topic must be 240 characters or fewer.' });
      return;
    }

    const category = (rawCategory in CAPTION_CATEGORY_MAP
      ? rawCategory
      : 'social-media-aesthetic') as CaptionCategoryId;
    const categoryMeta = CAPTION_CATEGORY_MAP[category];
    const language: CaptionLanguage = ALLOWED_LANGUAGES.has(rawLanguage as CaptionLanguage)
      ? (rawLanguage as CaptionLanguage)
      : 'Bangla';
    const mood: CaptionMood = ALLOWED_MOODS.has(rawMood as CaptionMood)
      ? (rawMood as CaptionMood)
      : 'Warm';
    const length: CaptionLength = ALLOWED_LENGTHS.has(rawLength as CaptionLength)
      ? (rawLength as CaptionLength)
      : 'Medium';
    const style: CaptionStyle = ALLOWED_STYLES.has(rawStyle as CaptionStyle)
      ? (rawStyle as CaptionStyle)
      : 'Classy';

    const lengthGuidance =
      length === 'Short'
        ? '1 punchy line (approx 6–12 words, under 75 characters).'
        : length === 'Long'
          ? '2–3 poetic/expressive sentences (approx 28–45 words).'
          : '1–2 balanced sentences (approx 13–25 words).';

    const languageGuidance =
      language === 'Bangla'
        ? 'Write strictly in natural, grammatically accurate Bengali Unicode script (বাংলা). Avoid awkward literal translations.'
        : language === 'Banglish'
          ? 'Write in natural Bangladeshi Banglish using clean Latin characters (Romanized Bangla mixed lightly with everyday English). Do not use Bengali Unicode letters.'
          : 'Write in crisp, evocative, natural English.';

    const safetyNotes: string[] = [];
    if (category === 'flirty-sensual') {
      safetyNotes.push('Keep flirting classy, playful, and tasteful. Strictly NO explicit sexual content.');
    }
    if (category === 'islamic-spiritual') {
      safetyNotes.push('Offer sincere spiritual reflection, sabr, tawakkul, gratitude, or general dua. DO NOT invent or attach Qur’an Surah:Ayah or Hadith book/number citations.');
    }
    if (category === 'news-current-affairs') {
      safetyNotes.push('Write reusable journalistic headline frames, breaking-news lead-ins, or editorial templates. DO NOT fabricate real-world news events, names, statistics, or false claims.');
    }

    const systemInstruction = [
      'You are FAIZA Caption Writer, an editorial copywriter fluent in Bangla, English, and Banglish.',
      'Return ONLY valid JSON of the exact shape: {"captions":["...","...","...","...","..."]}.',
      'Generate EXACTLY 5 completely distinct, human-sounding, social-media-ready captions with zero filler, zero hashtags, and zero numbering inside each caption string.',
      languageGuidance,
      `Target length for each caption: ${lengthGuidance}`,
      ...safetyNotes,
    ].join('\n');

    const excludeBlock =
      excludeTexts.length > 0
        ? `\nDo NOT repeat or closely paraphrase any of these previous lines:\n${excludeTexts.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
        : '';

    const userPrompt = [
      `Topic / Context: ${rawTopic}`,
      `Category: ${categoryMeta.label} (${categoryMeta.labelBn})`,
      `Language: ${language}`,
      `Mood: ${mood}`,
      `Style: ${style}`,
      `Length: ${length}`,
      excludeBlock,
      '\nReturn the JSON object with 5 unique, premium captions now.',
    ].join('\n');

    try {
      const completion = await executeProviderCompletion({
        userId,
        agentId: 'caption-writer',
        taskId: `cap-${Date.now().toString(36)}`,
        systemInstruction,
        userPrompt,
        jsonMode: true,
        timeoutMs: 30_000,
        maxRetries: 1,
        thinkingLevel: 'minimal',
      });

      const rawCandidates = extractCaptionList(completion.text);
      const seen = new Set(excludeTexts.map(normalizeCaptionKey));
      const uniqueCaptions: AiGeneratedCaption[] = [];

      for (const candidate of rawCandidates) {
        const cleaned = candidate.replace(/\s+/g, ' ').trim();
        const key = normalizeCaptionKey(cleaned);
        if (!cleaned || key.length < 4 || seen.has(key)) continue;
        seen.add(key);
        uniqueCaptions.push({
          id: `ai-cap-${Date.now().toString(36)}-${uniqueCaptions.length + 1}-${Math.random().toString(36).slice(2, 6)}`,
          text: cleaned,
          category,
          categoryLabel: categoryMeta.label,
          language,
          mood,
          length: inferCaptionLength(cleaned),
          style,
        });
        if (uniqueCaptions.length === 5) break;
      }

      if (uniqueCaptions.length === 0) {
        res.status(502).json({
          error: 'Could not extract valid captions from the AI response. Please regenerate.',
        });
        return;
      }

      res.json({
        captions: uniqueCaptions,
        provider: completion.provider,
        model: completion.model,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI caption generation failed.';
      console.error('[caption-studio/generate] error:', msg);
      res.status(502).json({
        error: msg.includes('not configured')
          ? 'No AI provider key is currently configured on the server.'
          : 'Unable to generate AI captions right now. Please try again shortly.',
      });
    }
  });

  return router;
}

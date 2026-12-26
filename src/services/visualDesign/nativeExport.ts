import type { NativeMediaResult } from '../../types/visualDesign.ts';

interface FaizaMediaBridgeApi {
  saveImageToGallery?: (base64OrDataUrl: string, filename: string, mimeType: string) => string;
  shareImage?: (base64OrDataUrl: string, filename: string, mimeType: string, title: string) => string;
}

declare global {
  interface Window {
    FaizaMediaBridge?: FaizaMediaBridgeApi;
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const header = parts[0] || '';
  const mimeMatch = header.match(/data:([^;]+);/i);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function triggerAnchorDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Formats the current timestamp in UTC+6 (Bangladesh Standard Time) 12-hour AM/PM format.
 * Only invoked explicitly when the user clicks "Use current time" in News Card Studio.
 */
export function formatCurrentUtc6Timestamp(date: Date = new Date()): string {
  const utc6Ms = date.getTime() + 6 * 60 * 60 * 1000;
  const d = new Date(utc6Ms);
  const months = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ];
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const toBn = (n: number | string) => String(n).replace(/\d/g, (ch) => bnDigits[Number(ch)] ?? ch);

  const day = d.getUTCDate();
  const month = months[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  let hours = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;

  return `${toBn(day)} ${month} ${toBn(year)} · ${toBn(hours)}:${toBn(minutes)} ${period} (UTC+6)`;
}

/**
 * Saves an exported image to Android Gallery (via native MediaStore bridge in APK)
 * or triggers browser download fallback on Web/Desktop.
 */
export async function saveImageToGallery(
  dataUrl: string,
  filename: string,
  mimeType: string
): Promise<NativeMediaResult> {
  const bridge = typeof window !== 'undefined' ? window.FaizaMediaBridge : undefined;
  if (bridge && typeof bridge.saveImageToGallery === 'function') {
    try {
      const raw = bridge.saveImageToGallery(dataUrl, filename, mimeType);
      const parsed = JSON.parse(raw || '{}') as { ok?: boolean; uri?: string; message?: string; error?: string };
      if (parsed.ok) {
        return {
          ok: true,
          method: 'android-mediastore',
          message: parsed.message || `Saved to Android Gallery (Pictures/FAIZA AI/${filename}).`,
          uri: parsed.uri,
        };
      }
      return {
        ok: false,
        method: 'failed',
        message: parsed.message || parsed.error || 'Android Gallery save failed.',
      };
    } catch (err) {
      return {
        ok: false,
        method: 'failed',
        message: err instanceof Error ? err.message : 'Android Gallery bridge error.',
      };
    }
  }

  try {
    triggerAnchorDownload(dataUrl, filename);
    return {
      ok: true,
      method: 'browser-download',
      message: `Downloaded ${filename}. On Android APK, it saves directly into Pictures/FAIZA AI.`,
    };
  } catch (err) {
    return {
      ok: false,
      method: 'failed',
      message: err instanceof Error ? err.message : 'Download failed.',
    };
  }
}

/**
 * Shares an exported image via native Android share sheet (APK),
 * Web Share API (mobile browsers), or download fallback.
 */
export async function shareImageExternal(
  dataUrl: string,
  filename: string,
  mimeType: string,
  title: string
): Promise<NativeMediaResult> {
  const bridge = typeof window !== 'undefined' ? window.FaizaMediaBridge : undefined;
  if (bridge && typeof bridge.shareImage === 'function') {
    try {
      const raw = bridge.shareImage(dataUrl, filename, mimeType, title);
      const parsed = JSON.parse(raw || '{}') as { ok?: boolean; message?: string; error?: string };
      if (parsed.ok) {
        return { ok: true, method: 'android-share', message: parsed.message || 'Opened Android share sheet.' };
      }
      return { ok: false, method: 'failed', message: parsed.message || parsed.error || 'Could not share image.' };
    } catch (err) {
      return {
        ok: false,
        method: 'failed',
        message: err instanceof Error ? err.message : 'Android share bridge error.',
      };
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = dataUrlToBlob(dataUrl);
      const file = new File([blob], filename, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ title, files: [file] });
        return { ok: true, method: 'web-share', message: 'Shared image successfully.' };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/abort|cancel/i.test(msg)) {
        return { ok: false, method: 'failed', message: 'Share cancelled.' };
      }
    }
  }

  try {
    triggerAnchorDownload(dataUrl, filename);
    return {
      ok: true,
      method: 'browser-download',
      message: `Share sheet unavailable here; downloaded ${filename} instead.`,
    };
  } catch (err) {
    return {
      ok: false,
      method: 'failed',
      message: err instanceof Error ? err.message : 'Unable to share or download image.',
    };
  }
}

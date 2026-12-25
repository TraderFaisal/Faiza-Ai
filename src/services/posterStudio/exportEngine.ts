import { toCanvas, toJpeg, toPng } from 'html-to-image';
import type { PosterExportOptions } from '../../types/posterStudio.ts';

function sanitizeFileBase(name: string): string {
  const cleaned = (name || 'faiza-poster')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 72);
  return cleaned || 'faiza-poster';
}

export async function waitForPosterFonts(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // Proceed even if a remote font request timed out
    }
  }
}

function makeBaseExportOptions(
  width: number,
  height: number,
  options: PosterExportOptions,
  skipFonts = false
) {
  const pixelRatio = options.scale;
  return {
    width,
    height,
    canvasWidth: width * pixelRatio,
    canvasHeight: height * pixelRatio,
    pixelRatio: 1,
    // Keep cacheBust false so data: URLs (uploaded images & fonts) never break during export
    cacheBust: false,
    skipFonts,
    backgroundColor:
      options.format === 'png' && options.transparentBackground
        ? undefined
        : options.format === 'jpeg'
          ? '#ffffff'
          : undefined,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
    },
    filter: (el: HTMLElement) => {
      if (el instanceof HTMLElement && el.dataset?.posterEditorOnly === 'true') {
        return false;
      }
      return true;
    },
  };
}

async function renderWithFontFallback<T>(
  runner: (skipFonts: boolean) => Promise<T>
): Promise<T> {
  try {
    return await runner(false);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Some cross-origin font stylesheets trigger SecurityError in html-to-image; retry cleanly
    if (/cssRules|SecurityError|font|Tainted/i.test(message)) {
      return runner(true);
    }
    throw err;
  }
}

export async function exportPosterNode(
  node: HTMLElement,
  width: number,
  height: number,
  options: PosterExportOptions
): Promise<{ dataUrl: string; filename: string; bytesEstimate: number }> {
  await waitForPosterFonts();

  const dataUrl = await renderWithFontFallback(async (skipFonts) => {
    const baseOptions = makeBaseExportOptions(width, height, options, skipFonts);
    if (options.format === 'png') {
      return toPng(node, baseOptions);
    }
    if (options.format === 'jpeg') {
      return toJpeg(node, {
        ...baseOptions,
        quality: Math.max(0.5, Math.min(1, options.quality)),
      });
    }
    const canvas = await toCanvas(node, baseOptions);
    return canvas.toDataURL('image/webp', Math.max(0.5, Math.min(1, options.quality)));
  });

  const ext = options.format === 'jpeg' ? 'jpg' : options.format;
  const filename = `${sanitizeFileBase(options.filename)}.${ext}`;
  const bytesEstimate = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

  return { dataUrl, filename, bytesEstimate };
}

export async function exportPosterToBlob(
  node: HTMLElement,
  width: number,
  height: number,
  options: PosterExportOptions
): Promise<Blob> {
  await waitForPosterFonts();
  const canvas = await renderWithFontFallback((skipFonts) =>
    toCanvas(node, makeBaseExportOptions(width, height, options, skipFonts))
  );
  const mime =
    options.format === 'jpeg'
      ? 'image/jpeg'
      : options.format === 'webp'
        ? 'image/webp'
        : 'image/png';
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to generate image blob.'));
      },
      mime,
      options.quality
    );
  });
}

export async function copyPosterToClipboard(
  node: HTMLElement,
  width: number,
  height: number,
  transparentBackground = false
): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof ClipboardItem === 'undefined'
  ) {
    throw new Error('Clipboard image copy is not supported in this browser. Use Download instead.');
  }
  const blob = await exportPosterToBlob(node, width, height, {
    format: 'png',
    scale: 1,
    quality: 0.95,
    transparentBackground,
    filename: 'faiza-poster',
  });
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function generateThumbnailDataUrl(
  node: HTMLElement,
  width: number,
  height: number
): Promise<string | null> {
  try {
    const targetW = 240;
    const targetH = Math.max(120, Math.round((height / width) * targetW));
    const canvas = await renderWithFontFallback((skipFonts) =>
      toCanvas(node, {
        width,
        height,
        canvasWidth: targetW,
        canvasHeight: targetH,
        pixelRatio: 1,
        cacheBust: false,
        skipFonts,
        filter: (el: HTMLElement) =>
          !(el instanceof HTMLElement && el.dataset?.posterEditorOnly === 'true'),
        style: {
          transform: 'none',
          transformOrigin: 'top left',
        },
      })
    );
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}

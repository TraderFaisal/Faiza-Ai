import { toJpeg, toPng } from 'html-to-image';
import type { RetroExportSettings } from '../types/retroSms.ts';

function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'faiza-retro-sms'
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode rendered screen image.'));
    img.src = src;
  });
}

function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function getExportDimensions(
  settings: RetroExportSettings,
  screenWidth: number,
  screenHeight: number,
  blackBackdrop: boolean
): { width: number; height: number } {
  const baseW = settings.scope === 'framed' && blackBackdrop ? screenWidth + 64 : screenWidth;
  const baseH = settings.scope === 'framed' && blackBackdrop ? screenHeight + 64 : screenHeight;

  if (settings.preset === 'wallpaper') {
    return { width: 1080, height: 1920 };
  }
  if (settings.preset === 'custom') {
    return {
      width: Math.max(200, Math.min(4096, Math.round(settings.customWidth || 1080))),
      height: Math.max(200, Math.min(4096, Math.round(settings.customHeight || 1920))),
    };
  }
  const scale = settings.preset === 'high' ? 3 : 2;
  return { width: Math.round(baseW * scale), height: Math.round(baseH * scale) };
}

/**
 * Exports the actual RetroScreenPreview DOM node via html-to-image after waiting for fonts,
 * then composites cleanly onto an offscreen canvas when outputting exact wallpaper/custom sizes.
 */
export async function exportRetroSmsImage(params: {
  targetNode: HTMLElement;
  designName: string;
  backdropColor: string;
  settings: RetroExportSettings;
}): Promise<{ width: number; height: number; filename: string }> {
  const { targetNode, designName, backdropColor, settings } = params;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const rect = targetNode.getBoundingClientRect();
  const naturalW = Math.max(1, targetNode.offsetWidth || Math.round(rect.width));
  const naturalH = Math.max(1, targetNode.offsetHeight || Math.round(rect.height));

  const targetDims =
    settings.preset === 'wallpaper'
      ? { width: 1080, height: 1920 }
      : settings.preset === 'custom'
        ? {
            width: Math.max(200, Math.min(4096, Math.round(settings.customWidth || 1080))),
            height: Math.max(200, Math.min(4096, Math.round(settings.customHeight || 1920))),
          }
        : {
            width: Math.round(naturalW * (settings.preset === 'high' ? 3 : 2)),
            height: Math.round(naturalH * (settings.preset === 'high' ? 3 : 2)),
          };

  const renderRatio = Math.min(
    4,
    Math.max(2, Math.ceil(Math.max(targetDims.width / naturalW, targetDims.height / naturalH)))
  );

  const captureOptions = {
    cacheBust: true,
    pixelRatio: renderRatio,
    backgroundColor:
      settings.scope === 'framed' || settings.format === 'jpeg'
        ? backdropColor || '#000000'
        : undefined,
  };

  // Capture via PNG first for lossless Bengali & pixel crispness before optional canvas composite
  const rawPngUrl = await toPng(targetNode, captureOptions);
  const ext = settings.format === 'jpeg' ? 'jpg' : 'png';
  const filename = `${slugifyFileName(designName)}-${targetDims.width}x${targetDims.height}.${ext}`;

  // Fast direct path when natural aspect matches preset (standard / high-res)
  if (settings.preset === 'standard' || settings.preset === 'high') {
    if (settings.format === 'jpeg') {
      const jpgUrl = await toJpeg(targetNode, {
        ...captureOptions,
        quality: Math.max(0.5, Math.min(1, settings.jpgQuality)),
      });
      triggerDownload(jpgUrl, filename);
      return { width: targetDims.width, height: targetDims.height, filename };
    }
    triggerDownload(rawPngUrl, filename);
    return { width: targetDims.width, height: targetDims.height, filename };
  }

  // Exact-dimension wallpaper / custom canvas compositor (preserves aspect ratio centered on backdrop)
  const img = await loadImageElement(rawPngUrl);
  const canvas = document.createElement('canvas');
  canvas.width = targetDims.width;
  canvas.height = targetDims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize export canvas.');

  if (settings.format === 'jpeg' || settings.scope === 'framed') {
    ctx.fillStyle = backdropColor || '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  const paddingFactor = settings.scope === 'framed' ? 0.92 : 0.96;
  const fitScale = Math.min(
    (canvas.width * paddingFactor) / img.width,
    (canvas.height * paddingFactor) / img.height
  );
  const drawW = Math.round(img.width * fitScale);
  const drawH = Math.round(img.height * fitScale);
  const drawX = Math.round((canvas.width - drawW) / 2);
  const drawY = Math.round((canvas.height - drawH) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  const finalUrl =
    settings.format === 'jpeg'
      ? canvas.toDataURL('image/jpeg', Math.max(0.5, Math.min(1, settings.jpgQuality)))
      : canvas.toDataURL('image/png');

  triggerDownload(finalUrl, filename);
  return { width: targetDims.width, height: targetDims.height, filename };
}

/**
 * Browser & Android Media Helpers for FAIZA Invisible PhotoLink Studio.
 * All image decoding, embedding, PNG encoding, and round-trip verification run
 * 100% locally on the user's device. Zero portraits are uploaded to any server.
 *
 * Strictly exports lossless PNG (image/png) so the Ripple Signal is preserved.
 */

import type { NativeMediaResult } from '../../types/visualDesign.ts';
import {
  saveImageToGallery,
  shareImageExternal,
} from '../visualDesign/nativeExport.ts';
import {
  decodePhotoLinkFromPixels,
  embedPhotoLinkInPixels,
  type PhotoLinkDecodeResult,
  type PhotoLinkEmbedStats,
  type PixelBuffer,
} from './rippleSignalEngine.ts';

export const ACCEPTED_PHOTOLINK_MIME = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export interface LoadedSourcePhoto {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape' | 'square';
  previewDataUrl: string;
  pixels: PixelBuffer;
}

export interface EmbeddedPhotoLinkOutput {
  pngDataUrl: string;
  pngBlob: Blob;
  filename: string;
  stats: PhotoLinkEmbedStats;
  /** Real round-trip verification decoded back from the actual exported PNG bytes. */
  verification: PhotoLinkDecodeResult & { verified: boolean; exactMatch: boolean };
}

export function isSupportedPhotoFile(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  if (ACCEPTED_PHOTOLINK_MIME.includes(type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name || '');
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to export lossless PNG image.'));
        else resolve(blob);
      },
      'image/png'
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to serialize PNG data URL.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Loads an uploaded image file strictly preserving its original dimensions,
 * aspect ratio, and portrait/landscape orientation (no cropping or AI redraw).
 */
export async function loadPhotoFileToPixels(file: File): Promise<LoadedSourcePhoto> {
  if (!isSupportedPhotoFile(file)) {
    throw new Error('Unsupported format. Please upload a JPG, JPEG, PNG, or WebP image.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  if (!width || !height) {
    throw new Error('Selected image has invalid dimensions.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable on this device.');
  }
  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);

  const orientation: 'portrait' | 'landscape' | 'square' =
    height > width ? 'portrait' : width > height ? 'landscape' : 'square';

  return {
    fileName: file.name || 'photo.png',
    mimeType: file.type || 'image/png',
    fileSizeBytes: file.size,
    width,
    height,
    orientation,
    previewDataUrl: dataUrl,
    pixels: {
      width,
      height,
      data: new Uint8ClampedArray(imageData.data),
    },
  };
}

/**
 * Reads an image data URL or Blob back through the browser PNG decoder into fresh pixels.
 */
export async function decodePixelsFromPngBlob(blob: Blob): Promise<PixelBuffer> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    return {
      width,
      height,
      data: new Uint8ClampedArray(imageData.data),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Builds a clean lossless PNG filename preserving traceability.
 */
export function buildPhotoLinkFilename(originalName: string): string {
  const stem = (originalName || 'photo')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `faiza_photolink_${stem || 'image'}_${stamp}.png`;
}

/**
 * Full end-to-end local embed + lossless PNG export + REAL round-trip verification.
 * Never marks verification.verified=true unless decoding the exported PNG blob returns
 * the exact original URL character-for-character.
 */
export async function embedAndVerifyPhotoLink(
  source: LoadedSourcePhoto,
  url: string,
  onProgress?: (label: string, percent: number) => void
): Promise<EmbeddedPhotoLinkOutput> {
  onProgress?.('Validating URL and preparing ripple schedule...', 18);
  const embedded = embedPhotoLinkInPixels(source.pixels, url);

  onProgress?.('Rendering lossless PNG preserving exact dimensions...', 52);
  const canvas = document.createElement('canvas');
  canvas.width = embedded.image.width;
  canvas.height = embedded.image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for PNG export.');
  }
  // Construct a fresh ImageData backed by a plain ArrayBuffer to satisfy strict TS lib types
  const rgbaCopy = new Uint8ClampedArray(embedded.image.data.length);
  rgbaCopy.set(embedded.image.data);
  const outImageData = new ImageData(rgbaCopy, embedded.image.width, embedded.image.height);
  ctx.putImageData(outImageData, 0, 0);

  const pngBlob = await canvasToPngBlob(canvas);
  const pngDataUrl = await blobToDataUrl(pngBlob);

  onProgress?.('Verifying exported PNG via independent PhotoLink Reader...', 82);
  const reReadPixels = await decodePixelsFromPngBlob(pngBlob);
  const decoded = decodePhotoLinkFromPixels(reReadPixels);
  const exactMatch = decoded.found && decoded.url === embedded.url;

  onProgress?.(exactMatch ? 'Verified — exact URL recovered from PNG.' : 'Verification failed.', 100);

  return {
    pngDataUrl,
    pngBlob,
    filename: buildPhotoLinkFilename(source.fileName),
    stats: embedded.stats,
    verification: {
      ...decoded,
      exactMatch,
      verified: Boolean(exactMatch && decoded.crcValid),
    },
  };
}

/**
 * Decodes a PhotoLink from an uploaded image File.
 */
export async function decodePhotoLinkFromFile(file: File): Promise<{
  previewDataUrl: string;
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape' | 'square';
  fileName: string;
  result: PhotoLinkDecodeResult;
}> {
  const loaded = await loadPhotoFileToPixels(file);
  const result = decodePhotoLinkFromPixels(loaded.pixels);
  return {
    previewDataUrl: loaded.previewDataUrl,
    width: loaded.width,
    height: loaded.height,
    orientation: loaded.orientation,
    fileName: loaded.fileName,
    result,
  };
}

/**
 * Decodes a PhotoLink directly from a live HTMLVideoElement frame (camera scanner).
 */
export function decodePhotoLinkFromVideoFrame(video: HTMLVideoElement): PhotoLinkDecodeResult | null {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  return decodePhotoLinkFromPixels({
    width,
    height,
    data: new Uint8ClampedArray(imageData.data),
  });
}

/**
 * Downloads lossless PNG strictly as image/png.
 */
export function downloadPhotoLinkPng(pngDataUrl: string, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
  const link = document.createElement('a');
  link.href = pngDataUrl;
  link.download = safeName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Saves lossless PNG to Android Gallery via FAIZA's existing MediaStore bridge
 * (or browser PNG download fallback on desktop/web).
 */
export async function savePhotoLinkToGallery(
  pngDataUrl: string,
  filename: string
): Promise<NativeMediaResult> {
  const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
  return saveImageToGallery(pngDataUrl, safeName, 'image/png');
}

/**
 * Shares lossless PNG via Android share sheet / Web Share API / download fallback.
 */
export async function sharePhotoLinkImage(
  pngDataUrl: string,
  filename: string
): Promise<NativeMediaResult> {
  const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
  return shareImageExternal(pngDataUrl, safeName, 'image/png', 'FAIZA Invisible PhotoLink');
}

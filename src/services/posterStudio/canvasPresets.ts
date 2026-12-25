import type { PosterSizePreset } from '../../types/posterStudio.ts';

export const CANVAS_SIZE_PRESETS: PosterSizePreset[] = [
  {
    id: 'fb-post',
    label: 'Facebook Post',
    shortLabel: 'FB Post',
    platform: 'Facebook',
    width: 1080,
    height: 1080,
    ratioLabel: '1:1',
  },
  {
    id: 'ig-square',
    label: 'Instagram Square',
    shortLabel: 'IG Square',
    platform: 'Instagram',
    width: 1080,
    height: 1080,
    ratioLabel: '1:1',
  },
  {
    id: 'ig-portrait',
    label: 'Instagram Portrait',
    shortLabel: 'IG 4:5',
    platform: 'Instagram',
    width: 1080,
    height: 1350,
    ratioLabel: '4:5',
  },
  {
    id: 'ig-story',
    label: 'Instagram Story',
    shortLabel: 'IG Story',
    platform: 'Instagram',
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
  },
  {
    id: 'fb-story',
    label: 'Facebook Story',
    shortLabel: 'FB Story',
    platform: 'Facebook',
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
  },
  {
    id: 'wa-status',
    label: 'WhatsApp Status',
    shortLabel: 'WA Status',
    platform: 'WhatsApp',
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
  },
  {
    id: 'yt-thumb',
    label: 'YouTube Thumbnail',
    shortLabel: 'YT Thumb',
    platform: 'YouTube',
    width: 1280,
    height: 720,
    ratioLabel: '16:9',
  },
  {
    id: 'yt-community',
    label: 'YouTube Community',
    shortLabel: 'YT Post',
    platform: 'YouTube',
    width: 1080,
    height: 1080,
    ratioLabel: '1:1',
  },
  {
    id: 'tiktok-cover',
    label: 'TikTok Cover',
    shortLabel: 'TikTok',
    platform: 'TikTok',
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
  },
  {
    id: 'reels-cover',
    label: 'Reels Cover',
    shortLabel: 'Reels',
    platform: 'Instagram',
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
  },
  {
    id: 'fb-cover',
    label: 'Facebook Cover Banner',
    shortLabel: 'FB Cover',
    platform: 'Facebook',
    width: 1200,
    height: 628,
    ratioLabel: '1.9:1',
  },
  {
    id: 'linkedin-post',
    label: 'LinkedIn Editorial Card',
    shortLabel: 'LinkedIn',
    platform: 'LinkedIn',
    width: 1200,
    height: 1200,
    ratioLabel: '1:1',
  },
];

export function findPresetByDimensions(width: number, height: number): PosterSizePreset | undefined {
  return CANVAS_SIZE_PRESETS.find((p) => p.width === width && p.height === height);
}

export function clampCanvasDimension(val: number): number {
  if (!Number.isFinite(val)) return 1080;
  return Math.max(320, Math.min(4096, Math.round(val)));
}

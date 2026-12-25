import type { PosterDocument, PosterLayer, TextLayer } from '../../types/posterStudio.ts';

/**
 * Proportionally reflows all editable layers when switching canvas dimensions or aspect ratios
 * (e.g. 1:1 FB Post -> 9:16 IG Story or 16:9 YT Thumbnail), keeping content centered and readable.
 */
export function smartReflowDocument(
  doc: PosterDocument,
  nextWidth: number,
  nextHeight: number
): PosterDocument {
  if (doc.width === nextWidth && doc.height === nextHeight) return doc;
  const scaleX = nextWidth / Math.max(1, doc.width);
  const scaleY = nextHeight / Math.max(1, doc.height);
  const uniform = Math.min(scaleX, scaleY);

  // Content box centered on new canvas preserving layout rhythm
  const scaledGroupW = doc.width * uniform;
  const scaledGroupH = doc.height * uniform;
  const offsetX = Math.round((nextWidth - scaledGroupW) / 2);
  const offsetY = Math.round((nextHeight - scaledGroupH) / 2);

  const layers: PosterLayer[] = doc.layers.map((layer) => {
    // Full-width bottom strips or border frames stretch cleanly across the new canvas
    const isFullWidth = layer.width >= doc.width * 0.92 && layer.x <= doc.width * 0.05;
    const isFullHeight = layer.height >= doc.height * 0.85 && layer.y <= doc.height * 0.1;

    if (layer.type === 'shape' && isFullWidth && isFullHeight) {
      return {
        ...layer,
        x: Math.round(layer.x * scaleX),
        y: Math.round(layer.y * scaleY),
        width: Math.round(layer.width * scaleX),
        height: Math.round(layer.height * scaleY),
      };
    }

    if (layer.type === 'shape' && layer.shapeKind === 'textured-strip') {
      const stripH = Math.max(70, Math.round(layer.height * scaleY));
      return {
        ...layer,
        x: 0,
        y: nextHeight - stripH,
        width: nextWidth,
        height: stripH,
      };
    }

    const nextX = Math.round(offsetX + layer.x * uniform);
    const nextY = Math.round(offsetY + layer.y * uniform);
    const nextW = Math.max(24, Math.round(layer.width * uniform));
    const nextH = Math.max(20, Math.round(layer.height * uniform));

    if (layer.type === 'text') {
      const t = layer as TextLayer;
      return {
        ...t,
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
        fontSize: Math.max(14, Math.round(t.fontSize * uniform)),
      };
    }

    return {
      ...layer,
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
    };
  });

  return {
    ...doc,
    width: nextWidth,
    height: nextHeight,
    layers,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Formats the current date/time in UTC+6 (Bangladesh Standard Time) 12-hour AM/PM format.
 */
export function formatPosterUtc6Timestamp(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${formatter.format(date)} (BST)`;
}

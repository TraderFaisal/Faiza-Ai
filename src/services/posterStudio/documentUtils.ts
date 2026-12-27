import {
  DEFAULT_GLOW,
  DEFAULT_SHADOW,
  type ImageLayer,
  type PosterDocument,
  type PosterLayer,
  type PosterTemplate,
  type PosterTextRole,
  type ShapeElementKind,
  type ShapeLayer,
  type TextLayer,
  type TextSegment,
} from '../../types/posterStudio.ts';
import { ELEMENT_LIBRARY_ITEMS } from './elementLibrary.ts';

let localIdSeq = 1;

export function generatePosterId(prefix = 'id'): string {
  localIdSeq += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${localIdSeq}-${rand}`;
}

export function cloneValue<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Lightweight structural clone for a single PosterLayer.
 * Shares immutable base64 `src` strings by reference to avoid mobile RAM spikes.
 */
export function cloneLayerStructural<T extends PosterLayer>(layer: T): T {
  if (layer.type === 'text') {
    return {
      ...layer,
      shadow: { ...layer.shadow },
      glow: { ...layer.glow },
      segments: layer.segments.map((seg) => ({ ...seg })),
    };
  }
  return {
    ...layer,
    shadow: { ...layer.shadow },
    glow: { ...layer.glow },
  };
}

/**
 * Lightweight structural clone for PosterDocument.
 * Clones document shell, background, layers, shadow/glow objects, and text segments
 * while sharing immutable base64 image strings (`src`, `imageUrl`) by reference so
 * undo/redo history and drag snapshots never duplicate megabytes on mobile devices.
 */
export function cloneDocumentStructural(doc: PosterDocument): PosterDocument {
  return {
    ...doc,
    background: { ...doc.background },
    layers: doc.layers.map((layer) => cloneLayerStructural(layer)),
  };
}

export function segmentsToPlainText(segments: TextSegment[]): string {
  return segments.map((s) => s.text).join('');
}

/**
 * Splits a plain string into word-preserving TextSegments (keeping spaces and line breaks intact)
 * so individual Bengali/English/Arabic words can be highlighted independently in one text layer.
 */
export function tokenizeTextIntoSegments(text: string): TextSegment[] {
  const parts = text.split(/(\s+)/);
  return parts
    .filter((p) => p.length > 0)
    .map((part) => ({
      id: generatePosterId('seg'),
      text: part,
    }));
}

/**
 * Syncs edits made to a layer's plain text back onto segments while attempting to keep
 * existing word-level styling for unchanged words at matching indices.
 */
export function updateSegmentsTextPreserveStyles(
  prevSegments: TextSegment[],
  nextText: string
): TextSegment[] {
  const tokens = nextText.split(/(\s+)/).filter((p) => p.length > 0);
  const prevNonSpace = prevSegments.filter((s) => !/^\s+$/.test(s.text));
  let styleCursor = 0;

  return tokens.map((tok) => {
    if (/^\s+$/.test(tok)) {
      return { id: generatePosterId('seg'), text: tok };
    }
    const exactMatch = prevNonSpace.find((p, i) => i >= styleCursor && p.text === tok);
    if (exactMatch) {
      const foundIdx = prevNonSpace.indexOf(exactMatch);
      styleCursor = foundIdx + 1;
      return { ...exactMatch, id: exactMatch.id || generatePosterId('seg'), text: tok };
    }
    return { id: generatePosterId('seg'), text: tok };
  });
}

/**
 * Applies a partial style patch to a specific segment (or a range of character offsets).
 */
export function applyStyleToSegmentIndex(
  segments: TextSegment[],
  index: number,
  patch: Partial<TextSegment>
): TextSegment[] {
  return segments.map((seg, i) => (i === index ? { ...seg, ...patch } : seg));
}

/**
 * Applies a style patch to every segment whose trimmed text matches a given word/phrase.
 */
export function highlightPhraseInSegments(
  segments: TextSegment[],
  phrase: string,
  patch: Partial<TextSegment>
): TextSegment[] {
  const target = phrase.trim();
  if (!target) return segments;
  const full = segmentsToPlainText(segments);
  const start = full.indexOf(target);
  if (start === -1) return segments;
  const end = start + target.length;

  const result: TextSegment[] = [];
  let offset = 0;
  for (const seg of segments) {
    const segStart = offset;
    const segEnd = offset + seg.text.length;
    offset = segEnd;

    if (segEnd <= start || segStart >= end) {
      result.push(seg);
      continue;
    }

    if (segStart < start) {
      result.push({
        ...seg,
        id: generatePosterId('seg'),
        text: seg.text.slice(0, start - segStart),
      });
    }

    const midStart = Math.max(0, start - segStart);
    const midEnd = Math.min(seg.text.length, end - segStart);
    result.push({
      ...seg,
      ...patch,
      id: generatePosterId('seg'),
      text: seg.text.slice(midStart, midEnd),
    });

    if (segEnd > end) {
      result.push({
        ...seg,
        id: generatePosterId('seg'),
        text: seg.text.slice(end - segStart),
      });
    }
  }
  return result;
}

export function createDocumentFromTemplate(template: PosterTemplate): PosterDocument {
  return {
    id: generatePosterId('doc'),
    title: template.name,
    category: template.category,
    width: template.width,
    height: template.height,
    background: cloneValue(template.background),
    layers: cloneValue(template.layers).map((layer, idx) => ({
      ...layer,
      id: generatePosterId(layer.type),
      zIndex: typeof layer.zIndex === 'number' ? layer.zIndex : idx + 1,
    })),
    updatedAt: new Date().toISOString(),
    sourceTemplateId: template.id,
  };
}

export function getNextZIndex(layers: PosterLayer[]): number {
  if (layers.length === 0) return 1;
  return Math.max(...layers.map((l) => l.zIndex)) + 1;
}

export function createTextLayer(
  doc: PosterDocument,
  role: PosterTextRole,
  initialText?: string
): TextLayer {
  const presets: Record<
    PosterTextRole,
    { text: string; fontSize: number; fontWeight: number; fontFamily: string; width: number; height: number }
  > = {
    heading: {
      text: initialText || 'নতুন শিরোনাম লিখুন',
      fontSize: 72,
      fontWeight: 800,
      fontFamily: 'Hind Siliguri',
      width: Math.min(760, doc.width * 0.72),
      height: 150,
    },
    subheading: {
      text: initialText || 'একটি সুন্দর উপশিরোনাম যোগ করুন',
      fontSize: 44,
      fontWeight: 600,
      fontFamily: 'Noto Sans Bengali',
      width: Math.min(680, doc.width * 0.65),
      height: 110,
    },
    quote: {
      text: initialText || 'ধৈর্য ও সততা মানুষকে সফলতার শীর্ষে পৌঁছে দেয়।',
      fontSize: 56,
      fontWeight: 700,
      fontFamily: 'Noto Serif Bengali',
      width: Math.min(740, doc.width * 0.7),
      height: 220,
    },
    body: {
      text: initialText || 'আপনার মূল বার্তা বা বিস্তারিত লেখা এখানে লিখুন।',
      fontSize: 32,
      fontWeight: 500,
      fontFamily: 'Noto Sans Bengali',
      width: Math.min(680, doc.width * 0.64),
      height: 120,
    },
    author: {
      text: initialText || '— লেখকের নাম',
      fontSize: 28,
      fontWeight: 600,
      fontFamily: 'Noto Serif Bengali',
      width: Math.min(500, doc.width * 0.5),
      height: 60,
    },
    custom: {
      text: initialText || 'নতুন টেক্সট',
      fontSize: 42,
      fontWeight: 600,
      fontFamily: 'Noto Sans Bengali',
      width: Math.min(600, doc.width * 0.56),
      height: 100,
    },
  };

  const p = presets[role];
  const isDarkBg = isHexDark(doc.background.color) && doc.background.mode !== 'solid'
    ? true
    : doc.background.mode === 'solid' && isHexDark(doc.background.color);
  const defaultColor =
    doc.background.mode === 'gradient' && doc.background.gradient.includes('#0')
      ? '#f8fafc'
      : isDarkBg
        ? '#f8fafc'
        : '#111827';

  return {
    id: generatePosterId('text'),
    name: `${role[0].toUpperCase()}${role.slice(1)} Text`,
    type: 'text',
    role,
    segments: tokenizeTextIntoSegments(p.text),
    fontFamily: p.fontFamily,
    fontSize: p.fontSize,
    fontWeight: p.fontWeight,
    fontStyle: 'normal',
    color: defaultColor,
    textGradient: null,
    textAlign: role === 'author' ? 'left' : 'left',
    direction: 'auto',
    lineHeight: role === 'heading' ? 1.2 : 1.38,
    letterSpacing: 0,
    paragraphSpacing: 8,
    strokeColor: '#111827',
    strokeWidth: 0,
    backgroundColor: 'transparent',
    backgroundPaddingX: 0,
    backgroundPaddingY: 0,
    backgroundRadius: 0,
    backgroundBorderColor: 'transparent',
    backgroundBorderWidth: 0,
    shadow: { ...DEFAULT_SHADOW },
    glow: { ...DEFAULT_GLOW },
    x: Math.round((doc.width - p.width) / 2),
    y: Math.round((doc.height - p.height) / 2),
    width: Math.round(p.width),
    height: Math.round(p.height),
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex: getNextZIndex(doc.layers),
  };
}

export function createShapeLayer(doc: PosterDocument, kind: ShapeElementKind): ShapeLayer {
  const def = ELEMENT_LIBRARY_ITEMS.find((i) => i.kind === kind);
  const width = Math.min(def?.defaultWidth ?? 200, Math.round(doc.width * 0.92));
  const height = Math.min(def?.defaultHeight ?? 200, Math.round(doc.height * 0.92));

  return {
    id: generatePosterId('shape'),
    name: def?.label ?? kind,
    type: 'shape',
    shapeKind: kind,
    fillColor: def?.defaultFill ?? '#dc2626',
    fillGradient: null,
    strokeColor: def?.defaultStroke ?? 'transparent',
    strokeWidth: def?.defaultStrokeWidth ?? 0,
    borderRadius: kind === 'rounded-rect' ? 24 : kind === 'badge-pill' ? 999 : 0,
    shadow: { ...DEFAULT_SHADOW },
    glow: { ...DEFAULT_GLOW },
    x: Math.round((doc.width - width) / 2),
    y: Math.round((doc.height - height) / 2),
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex: getNextZIndex(doc.layers),
  };
}

export function createImageLayer(
  doc: PosterDocument,
  src: string,
  name: string,
  naturalWidth?: number,
  naturalHeight?: number,
  isCharacter = false
): ImageLayer {
  const maxW = doc.width * (isCharacter ? 0.48 : 0.6);
  const maxH = doc.height * (isCharacter ? 0.65 : 0.6);
  let width = maxW;
  let height = maxH;
  if (naturalWidth && naturalHeight) {
    const ratio = naturalWidth / naturalHeight;
    if (width / height > ratio) {
      width = height * ratio;
    } else {
      height = width / ratio;
    }
  }

  return {
    id: generatePosterId('img'),
    name: name || 'Uploaded Image',
    type: 'image',
    src,
    isCharacterPlaceholder: false,
    flipX: false,
    flipY: false,
    objectFit: 'contain',
    clipMask: 'none',
    borderRadius: 0,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    cropLeft: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    outlineStyle: isCharacter ? 'white' : 'none',
    outlineColor: '#ffffff',
    outlineOuterColor: '#7f0606',
    outlineWidth: isCharacter ? 10 : 0,
    shadow: { ...DEFAULT_SHADOW, enabled: isCharacter, blur: 24, offsetY: 10 },
    glow: { ...DEFAULT_GLOW },
    x: Math.round(isCharacter ? doc.width - width - 36 : (doc.width - width) / 2),
    y: Math.round(isCharacter ? doc.height - height : (doc.height - height) / 2),
    width: Math.round(width),
    height: Math.round(height),
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex: getNextZIndex(doc.layers),
  };
}

export function reorderLayerZ(
  layers: PosterLayer[],
  layerId: string,
  direction: 'up' | 'down' | 'top' | 'bottom'
): PosterLayer[] {
  const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex);
  const idx = sorted.findIndex((l) => l.id === layerId);
  if (idx === -1) return layers;

  const [item] = sorted.splice(idx, 1);
  if (direction === 'up') {
    sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
  } else if (direction === 'down') {
    sorted.splice(Math.max(0, idx - 1), 0, item);
  } else if (direction === 'top') {
    sorted.push(item);
  } else {
    sorted.unshift(item);
  }

  return sorted.map((l, i) => ({ ...l, zIndex: i + 1 }));
}

export function isHexDark(hex: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return false;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export interface HistoryState {
  past: PosterDocument[];
  present: PosterDocument;
  future: PosterDocument[];
}

const MAX_HISTORY = 30;

export function pushHistory(state: HistoryState, next: PosterDocument): HistoryState {
  const past = [...state.past, cloneDocumentStructural(state.present)].slice(-MAX_HISTORY);
  return {
    past,
    present: cloneDocumentStructural(next),
    future: [],
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [cloneDocumentStructural(state.present), ...state.future].slice(0, MAX_HISTORY),
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, cloneDocumentStructural(state.present)].slice(-MAX_HISTORY),
    present: next,
    future: state.future.slice(1),
  };
}

export function buildImageOutlineFilter(layer: ImageLayer): string {
  const parts: string[] = [];
  if (layer.brightness !== 100) parts.push(`brightness(${layer.brightness}%)`);
  if (layer.contrast !== 100) parts.push(`contrast(${layer.contrast}%)`);
  if (layer.saturation !== 100) parts.push(`saturate(${layer.saturation}%)`);

  const w = Math.max(0, Math.min(28, layer.outlineWidth || 0));
  const addStroke = (width: number, color: string) => {
    if (width <= 0 || !color || color === 'transparent') return;
    parts.push(`drop-shadow(${width}px 0 0 ${color})`);
    parts.push(`drop-shadow(-${width}px 0 0 ${color})`);
    parts.push(`drop-shadow(0 ${width}px 0 ${color})`);
    parts.push(`drop-shadow(0 -${width}px 0 ${color})`);
    const d = Math.max(1, Math.round(width * 0.72));
    parts.push(`drop-shadow(${d}px ${d}px 0 ${color})`);
    parts.push(`drop-shadow(-${d}px ${d}px 0 ${color})`);
    parts.push(`drop-shadow(${d}px -${d}px 0 ${color})`);
    parts.push(`drop-shadow(-${d}px -${d}px 0 ${color})`);
  };

  if (layer.outlineStyle === 'white') {
    addStroke(w || 9, '#ffffff');
  } else if (layer.outlineStyle === 'red') {
    addStroke(w || 9, '#b91c1c');
  } else if (layer.outlineStyle === 'black') {
    addStroke(w || 8, '#111827');
  } else if (layer.outlineStyle === 'gold') {
    addStroke(w || 9, '#d4af37');
  } else if (layer.outlineStyle === 'double') {
    addStroke(Math.max(4, Math.round((w || 10) * 0.75)), layer.outlineColor || '#ffffff');
    addStroke(Math.max(3, Math.round((w || 10) * 0.45)), layer.outlineOuterColor || '#7f0606');
  } else if (layer.outlineStyle === 'custom') {
    addStroke(w || 8, layer.outlineColor || '#ffffff');
  }

  if (layer.glow?.enabled) {
    parts.push(`drop-shadow(0 0 ${layer.glow.blur}px ${layer.glow.color})`);
  }
  if (layer.shadow?.enabled) {
    parts.push(
      `drop-shadow(${layer.shadow.offsetX}px ${layer.shadow.offsetY}px ${layer.shadow.blur}px ${layer.shadow.color})`
    );
  }
  return parts.join(' ') || 'none';
}

export function buildClipPath(layer: ImageLayer): string {
  const cTop = Math.max(0, Math.min(45, layer.cropTop || 0));
  const cRight = Math.max(0, Math.min(45, layer.cropRight || 0));
  const cBottom = Math.max(0, Math.min(45, layer.cropBottom || 0));
  const cLeft = Math.max(0, Math.min(45, layer.cropLeft || 0));

  switch (layer.clipMask) {
    case 'circle':
      return 'circle(49% at 50% 50%)';
    case 'arch':
      return 'inset(0% 0% 0% 0% round 999px 999px 12px 12px)';
    case 'hexagon':
      return 'polygon(50% 2%, 95% 26%, 95% 74%, 50% 98%, 5% 74%, 5% 26%)';
    case 'diamond':
      return 'polygon(50% 2%, 98% 50%, 50% 98%, 2% 50%)';
    case 'rounded':
      return `inset(${cTop}% ${cRight}% ${cBottom}% ${cLeft}% round ${Math.max(16, layer.borderRadius || 28)}px)`;
    default:
      if (cTop || cRight || cBottom || cLeft || layer.borderRadius) {
        return `inset(${cTop}% ${cRight}% ${cBottom}% ${cLeft}% round ${layer.borderRadius || 0}px)`;
      }
      return 'none';
  }
}

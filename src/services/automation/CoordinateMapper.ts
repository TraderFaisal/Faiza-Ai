/**
 * Coordinate Mapping Engine for FAIZA Mobile Control Agent.
 * Maps normalized [0..1000], percentage [0..100], or downscaled screenshot coordinates
 * accurately into real physical Android display pixel coordinates with inset clamping
 * and orientation awareness.
 */

export interface DisplayGeometry {
  realWidth: number;
  realHeight: number;
  screenshotWidth?: number;
  screenshotHeight?: number;
  density?: number;
  densityDpi?: number;
  statusBarHeight?: number;
  navigationBarHeight?: number;
  rotationDegrees?: number;
  orientation?: 'portrait' | 'landscape';
  keyboardVisible?: boolean;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface MappedCoordinateResult {
  x: number;
  y: number;
  clamped: boolean;
  sourceSpace: 'pixel' | 'screenshot' | 'normalized_1000' | 'percent';
  displayWidth: number;
  displayHeight: number;
  orientation: 'portrait' | 'landscape';
}

const DEFAULT_EDGE_MARGIN_PX = 4;

export function inferOrientation(geom: DisplayGeometry): 'portrait' | 'landscape' {
  if (geom.orientation === 'portrait' || geom.orientation === 'landscape') {
    return geom.orientation;
  }
  return geom.realWidth > geom.realHeight ? 'landscape' : 'portrait';
}

export function clampToDisplay(
  x: number,
  y: number,
  geom: DisplayGeometry,
  options?: { respectSystemBars?: boolean; edgeMarginPx?: number }
): { x: number; y: number; clamped: boolean } {
  const w = Math.max(1, Math.round(geom.realWidth));
  const h = Math.max(1, Math.round(geom.realHeight));
  const margin = Math.max(0, options?.edgeMarginPx ?? DEFAULT_EDGE_MARGIN_PX);
  const minX = margin;
  const maxX = Math.max(minX, w - margin);
  const minY = options?.respectSystemBars ? Math.max(margin, geom.statusBarHeight || 0) : margin;
  const maxY = options?.respectSystemBars
    ? Math.max(minY, h - Math.max(margin, geom.navigationBarHeight || 0))
    : Math.max(minY, h - margin);

  const cx = Math.min(maxX, Math.max(minX, Math.round(x)));
  const cy = Math.min(maxY, Math.max(minY, Math.round(y)));
  return {
    x: cx,
    y: cy,
    clamped: cx !== Math.round(x) || cy !== Math.round(y),
  };
}

export function mapScreenshotPointToDisplay(
  x: number,
  y: number,
  geom: DisplayGeometry,
  options?: { respectSystemBars?: boolean }
): MappedCoordinateResult {
  const shotW = Math.max(1, geom.screenshotWidth || geom.realWidth);
  const shotH = Math.max(1, geom.screenshotHeight || geom.realHeight);
  const scaleX = geom.realWidth / shotW;
  const scaleY = geom.realHeight / shotH;
  const c = clampToDisplay(x * scaleX, y * scaleY, geom, options);
  return {
    x: c.x,
    y: c.y,
    clamped: c.clamped,
    sourceSpace: 'screenshot',
    displayWidth: geom.realWidth,
    displayHeight: geom.realHeight,
    orientation: inferOrientation(geom),
  };
}

export function mapNormalized1000ToDisplay(
  normX: number,
  normY: number,
  geom: DisplayGeometry,
  options?: { respectSystemBars?: boolean }
): MappedCoordinateResult {
  const rawX = (Math.max(0, Math.min(1000, normX)) / 1000) * geom.realWidth;
  const rawY = (Math.max(0, Math.min(1000, normY)) / 1000) * geom.realHeight;
  const c = clampToDisplay(rawX, rawY, geom, options);
  return {
    x: c.x,
    y: c.y,
    clamped: c.clamped,
    sourceSpace: 'normalized_1000',
    displayWidth: geom.realWidth,
    displayHeight: geom.realHeight,
    orientation: inferOrientation(geom),
  };
}

export function mapPercentToDisplay(
  xPct: number,
  yPct: number,
  geom: DisplayGeometry,
  options?: { respectSystemBars?: boolean }
): MappedCoordinateResult {
  const rawX = (Math.max(0, Math.min(100, xPct)) / 100) * geom.realWidth;
  const rawY = (Math.max(0, Math.min(100, yPct)) / 100) * geom.realHeight;
  const c = clampToDisplay(rawX, rawY, geom, options);
  return {
    x: c.x,
    y: c.y,
    clamped: c.clamped,
    sourceSpace: 'percent',
    displayWidth: geom.realWidth,
    displayHeight: geom.realHeight,
    orientation: inferOrientation(geom),
  };
}

export function dpToPx(dp: number, density?: number, densityDpi?: number): number {
  const scale = density && density > 0 ? density : densityDpi && densityDpi > 0 ? densityDpi / 160 : 1;
  return Math.round(dp * scale);
}

export function computeDirectionalSwipe(
  direction: 'up' | 'down' | 'left' | 'right',
  geom: DisplayGeometry
): { start: Point2D; end: Point2D; durationMs: number } {
  const w = Math.max(1, geom.realWidth);
  const h = Math.max(1, geom.realHeight);
  const safeTop = Math.max(16, geom.statusBarHeight || 0);
  const safeBottom = Math.max(16, geom.navigationBarHeight || 0);
  const usableH = Math.max(120, h - safeTop - safeBottom);
  const cx = Math.round(w * 0.5);
  const cy = Math.round(safeTop + usableH * 0.5);
  const dx = Math.round(w * 0.34);
  const dy = Math.round(usableH * 0.29);

  switch (direction) {
    case 'down':
      return { start: { x: cx, y: cy + dy }, end: { x: cx, y: cy - dy }, durationMs: 280 };
    case 'up':
      return { start: { x: cx, y: cy - dy }, end: { x: cx, y: cy + dy }, durationMs: 280 };
    case 'left':
      return { start: { x: cx + dx, y: cy }, end: { x: cx - dx, y: cy }, durationMs: 260 };
    case 'right':
      return { start: { x: cx - dx, y: cy }, end: { x: cx + dx, y: cy }, durationMs: 260 };
  }
}

export function isStaleGeometry(prev: DisplayGeometry | null, next: DisplayGeometry): boolean {
  if (!prev) return false;
  return (
    prev.realWidth !== next.realWidth ||
    prev.realHeight !== next.realHeight ||
    (prev.rotationDegrees ?? 0) !== (next.rotationDegrees ?? 0) ||
    inferOrientation(prev) !== inferOrientation(next)
  );
}

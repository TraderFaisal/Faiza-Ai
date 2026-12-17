export const NOKIA_CANVAS_WIDTH = 252;
export const NOKIA_CANVAS_HEIGHT = 168;

export const NOKIA_LCD_COLORS = {
  screenBg: '#9BBC0F',
  screenLight: '#8BAC0F',
  pixelMid: '#306230',
  pixelDark: '#0F380F',
} as const;

export function clearNokiaLcd(
  ctx: CanvasRenderingContext2D,
  width = NOKIA_CANVAS_WIDTH,
  height = NOKIA_CANVAS_HEIGHT
): void {
  ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
  ctx.fillRect(0, 0, width, height);

  // Subtle retro LCD matrix dot texture
  ctx.fillStyle = 'rgba(15, 56, 15, 0.045)';
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }
}

export function drawPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string = NOKIA_LCD_COLORS.pixelDark
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

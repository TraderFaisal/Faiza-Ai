/**
 * Pure client-side image utilities for FAIZA Poster Studio:
 * - Resize/compress uploaded portraits & backgrounds safely for storage
 * - Genuine edge-connected flood-fill background removal (with color distance + feathering)
 * - Global color-key removal option for uniform backdrops
 *
 * NOTE: Client-side segmentation handles solid, studio, white, green-screen, and uniform
 * backgrounds reliably. Complex multi-color scenes may require tolerance tuning or a
 * dedicated server-side neural matting API.
 */

export interface BackgroundRemovalOptions {
  /** Color distance tolerance (0–180). Higher removes more similar edge colors. */
  tolerance: number;
  /** Soft edge feathering range (0–60) beyond tolerance to avoid harsh jagged edges. */
  feather: number;
  /** 'flood' removes edge-connected background only; 'global' removes matching color anywhere. */
  mode: 'flood' | 'global';
  /** Optional explicit target RGB; when omitted, samples corners automatically. */
  targetRgb?: [number, number, number];
}

export function colorDistanceRgb(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Pure pixel buffer processor (exported separately for deterministic unit testing in Node).
 */
export function removeBackgroundFromRgbaBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: BackgroundRemovalOptions
): { removedPixels: number; sampledColor: [number, number, number] } {
  const tolerance = Math.max(4, Math.min(190, options.tolerance));
  const feather = Math.max(0, Math.min(70, options.feather));
  const maxDist = tolerance + feather;

  // Sample average border/corner color if targetRgb is not explicitly specified
  let target: [number, number, number];
  if (options.targetRgb) {
    target = options.targetRgb;
  } else {
    const sampleCoords = [
      [0, 0],
      [width - 1, 0],
      [0, Math.max(0, Math.floor(height * 0.1))],
      [width - 1, Math.max(0, Math.floor(height * 0.1))],
      [Math.floor(width / 2), 0],
    ];
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let count = 0;
    for (const [cx, cy] of sampleCoords) {
      const idx = (cy * width + cx) * 4;
      if (data[idx + 3] > 20) {
        sr += data[idx];
        sg += data[idx + 1];
        sb += data[idx + 2];
        count += 1;
      }
    }
    target =
      count > 0
        ? [Math.round(sr / count), Math.round(sg / count), Math.round(sb / count)]
        : [255, 255, 255];
  }

  let removedPixels = 0;

  if (options.mode === 'global') {
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const d = colorDistanceRgb(data[i], data[i + 1], data[i + 2], target[0], target[1], target[2]);
      if (d <= tolerance) {
        data[i + 3] = 0;
        removedPixels += 1;
      } else if (feather > 0 && d < maxDist) {
        const factor = (d - tolerance) / feather;
        data[i + 3] = Math.round(data[i + 3] * factor);
      }
    }
    return { removedPixels, sampledColor: target };
  }

  // Flood-fill BFS from all four image borders (keeps interior matching colors like white shirt/eyeballs!)
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    const i = p * 4;
    if (data[i + 3] === 0) {
      visited[p] = 1;
      queue[tail++] = p;
      return;
    }
    const d = colorDistanceRgb(data[i], data[i + 1], data[i + 2], target[0], target[1], target[2]);
    if (d <= maxDist) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    const i = p * 4;

    if (data[i + 3] > 0) {
      const d = colorDistanceRgb(data[i], data[i + 1], data[i + 2], target[0], target[1], target[2]);
      if (d <= tolerance) {
        data[i + 3] = 0;
        removedPixels += 1;
      } else if (feather > 0 && d < maxDist) {
        const factor = (d - tolerance) / feather;
        data[i + 3] = Math.round(data[i + 3] * factor);
      }
    }

    tryEnqueue(x - 1, y);
    tryEnqueue(x + 1, y);
    tryEnqueue(x, y - 1);
    tryEnqueue(x, y + 1);
  }

  return { removedPixels, sampledColor: target };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for processing.'));
    img.src = src;
  });
}

export async function processUploadImageFile(
  file: File,
  maxDimension = 1400
): Promise<{ dataUrl: string; width: number; height: number; mimeType: string }> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read uploaded image.'));
    reader.readAsDataURL(file);
  });

  const img = await loadImageElement(rawUrl);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    const scale = maxDimension / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawUrl, width, height, mimeType: file.type || 'image/png' };
  }
  ctx.drawImage(img, 0, 0, width, height);

  // Preserve transparency for PNG and WEBP
  const outMime =
    file.type === 'image/jpeg' ? 'image/jpeg' : file.type === 'image/webp' ? 'image/webp' : 'image/png';
  const dataUrl =
    outMime === 'image/jpeg'
      ? canvas.toDataURL('image/jpeg', 0.9)
      : canvas.toDataURL(outMime, 0.92);
  return { dataUrl, width, height, mimeType: outMime };
}

export async function removeImageBackgroundClient(
  src: string,
  options: BackgroundRemovalOptions
): Promise<{ dataUrl: string; removedRatio: number; sampledColor: [number, number, number] }> {
  const img = await loadImageElement(src);
  const maxSide = 1200;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxSide || height > maxSide) {
    const scale = maxSide / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const { removedPixels, sampledColor } = removeBackgroundFromRgbaBuffer(
    imageData.data,
    width,
    height,
    options
  );
  ctx.putImageData(imageData, 0, 0);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    removedRatio: Math.min(1, removedPixels / Math.max(1, width * height)),
    sampledColor,
  };
}

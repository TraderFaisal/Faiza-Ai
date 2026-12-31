import fs from 'node:fs';
import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';

/**
 * Generates a strictly bounded preview PDF containing ONLY the authorized pages
 * (e.g., pages 1–2 by default). The full premium PDF never leaves the server.
 */
export async function buildSlicedPreviewPdf(params: {
  sourcePath: string;
  startPage: number;
  pageLimit: number;
  watermark: boolean;
  storeName?: string;
}): Promise<{ buffer: Buffer; totalSourcePages: number; includedPages: number; startPage: number }> {
  if (params.pageLimit <= 0) {
    throw new Error('Preview is disabled for this book.');
  }

  const rawBytes = fs.readFileSync(params.sourcePath);
  const srcDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
  const totalSourcePages = srcDoc.getPageCount();
  if (totalSourcePages === 0) {
    throw new Error('PDF contains no readable pages.');
  }

  const safeStart = Math.min(totalSourcePages, Math.max(1, Math.floor(params.startPage || 1)));
  const count = Math.min(Math.floor(params.pageLimit), totalSourcePages - safeStart + 1);
  const indices: number[] = [];
  for (let i = 0; i < count; i += 1) {
    indices.push(safeStart - 1 + i);
  }

  const outDoc = await PDFDocument.create();
  const copiedPages = await outDoc.copyPages(srcDoc, indices);

  let font = null;
  if (params.watermark) {
    font = await outDoc.embedFont(StandardFonts.HelveticaBold);
  }

  const label = `PREVIEW ONLY — ${params.storeName || 'FAIZA BOOKS'}`;

  for (const p of copiedPages) {
    if (params.watermark && font) {
      const { width, height } = p.getSize();
      p.drawText(label, {
        x: Math.max(24, width * 0.12),
        y: height * 0.45,
        size: Math.min(36, Math.max(16, width * 0.048)),
        font,
        color: rgb(0.45, 0.42, 0.38),
        opacity: 0.14,
        rotate: degrees(32),
      });
      p.drawText(`Sample Preview • Full edition available at ${params.storeName || 'FAIZA BOOKS'}`, {
        x: 24,
        y: 16,
        size: 8,
        font,
        color: rgb(0.4, 0.4, 0.4),
        opacity: 0.55,
      });
    }
    outDoc.addPage(p);
  }

  const outBytes = await outDoc.save();
  return {
    buffer: Buffer.from(outBytes),
    totalSourcePages,
    includedPages: indices.length,
    startPage: safeStart,
  };
}

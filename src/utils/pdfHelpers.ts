/**
 * AutoBook Studio - Core PDF Imposition & Cover Generation Engine
 * 100% Client-Side powered by pdf-lib
 */
import {
  PDFDocument,
  rgb,
  degrees,
  StandardFonts,
  PDFEmbeddedPage,
  PDFImage,
} from 'pdf-lib';
import {
  InteriorSettings,
  CoverSettings,
  ImpositionStats,
  CoverCanvasElement,
} from '../types';
import { MM_TO_PT, ELEMENT_FONT_OPTIONS } from './constants';

export function parseHexColor(hex: string) {
  try {
    const clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16) / 255;
      const g = parseInt(clean[1] + clean[1], 16) / 255;
      const b = parseInt(clean[2] + clean[2], 16) / 255;
      return rgb(r, g, b);
    }
    const r = parseInt(clean.substring(0, 2), 16) / 255;
    const g = parseInt(clean.substring(2, 4), 16) / 255;
    const b = parseInt(clean.substring(4, 6), 16) / 255;
    return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
  } catch {
    return rgb(0.12, 0.16, 0.22);
  }
}

/**
 * Sanitize text so pdf-lib StandardFonts (WinAnsi encoding) never throw on emojis or special Unicode chars.
 */
export function sanitizePdfText(input: string): string {
  if (!input) return '';
  return input
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '');
}

/**
 * Clone a Uint8Array / ArrayBuffer into a standalone Uint8Array with byteOffset === 0.
 */
function toStandaloneBytes(input: Uint8Array | ArrayBuffer): Uint8Array {
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input.slice(0));
  }
  return input.slice();
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}


/**
 * Calculate imposition numbers:
 * padded_total = Math.ceil(total_pages / 4) * 4;
 * num_sheets = padded_total / 4;
 * half_stack = num_sheets * 2;
 * spine thickness = Math.ceil(total_pages / 2) * caliperMm
 */
export function calculateImpositionStats(
  totalPages: number,
  caliperMm: number = 0.105
): ImpositionStats {
  if (totalPages <= 0) {
    return {
      totalPages: 0,
      paddedTotal: 0,
      numSheets: 0,
      halfStack: 0,
      estimatedSpineMm: 0,
    };
  }
  const paddedTotal = Math.ceil(totalPages / 4) * 4;
  const numSheets = paddedTotal / 4;
  const halfStack = numSheets * 2;
  const numPaperSheets = Math.ceil(totalPages / 2);
  const estimatedSpineMm = Number((numPaperSheets * caliperMm).toFixed(2));

  return {
    totalPages,
    paddedTotal,
    numSheets,
    halfStack,
    estimatedSpineMm,
  };
}

/**
 * Generates an in-memory sample 16-page PDF book for instant testing
 */
export async function generateSampleBookPdf(pageCount: number = 16): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontTitle = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontBody = await doc.embedFont(StandardFonts.Helvetica);
  const fontMono = await doc.embedFont(StandardFonts.HelveticaBold);

  // Standard A5 page size (148 x 210 mm)
  const a5W = 148 * MM_TO_PT;
  const a5H = 210 * MM_TO_PT;

  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([a5W, a5H]);
    const isOdd = i % 2 === 1;

    // Header rule & page title
    page.drawLine({
      start: { x: 40, y: a5H - 45 },
      end: { x: a5W - 40, y: a5H - 45 },
      thickness: 0.5,
      color: rgb(0.8, 0.8, 0.8),
    });

    page.drawText('AUTOBOOK STUDIO SAMPLE BOOK', {
      x: isOdd ? a5W - 200 : 40,
      y: a5H - 40,
      size: 7,
      font: fontBody,
      color: rgb(0.45, 0.45, 0.45),
    });

    if (i === 1) {
      // Title page
      page.drawText('PEDOMAN PRAKTIS', {
        x: 40,
        y: a5H - 120,
        size: 14,
        font: fontTitle,
        color: rgb(0.2, 0.35, 0.6),
      });
      page.drawText('TATA LETAK BUKU & PERCETAKAN', {
        x: 40,
        y: a5H - 145,
        size: 18,
        font: fontTitle,
        color: rgb(0.1, 0.15, 0.25),
      });
      page.drawText('Solusi Cetak Cut & Stack Presisi F4 & Cover A3+', {
        x: 40,
        y: a5H - 170,
        size: 10,
        font: fontBody,
        color: rgb(0.3, 0.3, 0.3),
      });

      // Sample illustration box
      page.drawRectangle({
        x: 40,
        y: a5H - 360,
        width: a5W - 80,
        height: 160,
        color: rgb(0.95, 0.97, 1.0),
        borderColor: rgb(0.8, 0.87, 0.98),
        borderWidth: 1,
      });

      page.drawText('[ Ilustrasi / Diagram Cetak ]', {
        x: 75,
        y: a5H - 280,
        size: 11,
        font: fontMono,
        color: rgb(0.3, 0.45, 0.7),
      });
      page.drawText('Halaman 1 (Ganjil - Punggung Lem di Sisi Kiri)', {
        x: 55,
        y: a5H - 310,
        size: 9,
        font: fontBody,
        color: rgb(0.4, 0.5, 0.6),
      });
    } else {
      // Content page
      page.drawText(`BAB ${Math.ceil(i / 2)}: TEKNIK IMPOSISI BUKU`, {
        x: 40,
        y: a5H - 85,
        size: 12,
        font: fontTitle,
        color: rgb(0.15, 0.2, 0.3),
      });

      const paragraphs = [
        `Ini adalah contoh konten halaman ke-${i} dari ${pageCount} halaman buku.`,
        'Metode Cut & Stack memungkinkan pencetakan duplex bolak-balik tanpa',
        'perlu melipat kertas berkali-kali seperti lipatan kuras (signatures).',
        '',
        'Kertas F4 bentang landscape dibagi menjadi dua belahan (165 x 215 mm).',
        'Setelah seluruh lembar dicetak bolak-balik, kertas cukup dipotong tepat',
        'di garis tengah, lalu tumpukan belahan kiri langsung ditaruh di atas tumpukan',
        'belahan kanan untuk menghasilkan urutan halaman 1 sampai akhir yang runtut.',
        '',
        `Parameter cetak halaman ${i}:`,
        `- Status Halaman: ${isOdd ? 'Ganjil (Punggung Lem di KIRI)' : 'Genap (Punggung Lem di KANAN)'}`,
        `- Area Aman Teks: 130 mm x 180 mm`,
        `- Inner Margin (Lem): 22 mm`,
        `- Outer Margin: 13 mm`,
      ];

      let currentY = a5H - 120;
      for (const line of paragraphs) {
        if (line.startsWith('-')) {
          page.drawText(line, {
            x: 50,
            y: currentY,
            size: 9,
            font: fontMono,
            color: rgb(0.2, 0.4, 0.5),
          });
        } else {
          page.drawText(line, {
            x: 40,
            y: currentY,
            size: 9.5,
            font: fontBody,
            color: rgb(0.2, 0.2, 0.25),
          });
        }
        currentY -= 17;
      }
    }

    // Footer with page number
    page.drawLine({
      start: { x: 40, y: 45 },
      end: { x: a5W - 40, y: 45 },
      thickness: 0.5,
      color: rgb(0.8, 0.8, 0.8),
    });

    const pageNumText = `- ${i} -`;
    page.drawText(pageNumText, {
      x: isOdd ? a5W - 70 : 45,
      y: 32,
      size: 9,
      font: fontTitle,
      color: rgb(0.3, 0.3, 0.3),
    });
  }

  return await doc.save();
}

/**
 * Resolves effective horizontal/vertical offset (mm) for Front or Back sheet side.
 * - auto_mirror: negative X shifts Front LEFT and Back RIGHT (and positive X shifts Front RIGHT and Back LEFT); Y applies to both sides.
 * - separate: Front uses offsetXmm/offsetYmm; Back uses backOffsetXmm/backOffsetYmm.
 */
export function resolveInteriorSideOffsets(
  settings: InteriorSettings,
  side: 'front' | 'back'
): { offsetXmm: number; offsetYmm: number } {
  const mode = settings.offsetMode || 'auto_mirror';
  const frontX = settings.offsetXmm || 0;
  const frontY = settings.offsetYmm || 0;
  if (side === 'front') {
    return { offsetXmm: frontX, offsetYmm: frontY };
  }
  if (mode === 'separate') {
    return {
      offsetXmm: settings.backOffsetXmm ?? 0,
      offsetYmm: settings.backOffsetYmm ?? 0,
    };
  }
  // auto_mirror: avoid -0
  return {
    offsetXmm: frontX === 0 ? 0 : -frontX,
    offsetYmm: frontY,
  };
}

/**
 * Generate Imposed Interior PDF (Cut & Stack Duplex)
 * Exact algorithm matching specification:
 * - padded_total = Math.ceil(total_pages / 4) * 4;
 * - num_sheets = padded_total / 4;
 * - half_stack = num_sheets * 2;
 * - For sheet s:
 *     FRONT: Left = s * 2, Right = half_stack + s * 2
 *     BACK (Flip short edge): Left = half_stack + s * 2 + 1, Right = s * 2 + 1
 * - Scale & position inside Safe Box (SAFE_W x SAFE_H)
 * - Odd page (Ganjil): spine gutter on LEFT (Inner margin = 22 mm)
 * - Even page (Genap): spine gutter on RIGHT (Outer margin = 13 mm)
 */
export async function generateImposedBookPdf(
  sourcePdfBytes: Uint8Array | ArrayBuffer,
  settings: InteriorSettings,
  onProgress?: (percent: number, message: string) => void
): Promise<Uint8Array> {
  onProgress?.(5, 'Membaca file PDF asli...');
  const safeBytes = toStandaloneBytes(sourcePdfBytes);
  if (safeBytes.byteLength === 0) {
    throw new Error('Data file PDF kosong atau perlu diupload ulang.');
  }
  const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();

  if (totalPages === 0) {
    throw new Error('File PDF tidak memiliki halaman.');
  }

  const outDoc = await PDFDocument.create();

  // Paper & layout dimensions in points
  const W = settings.paperWidthMm * MM_TO_PT;
  const H = settings.paperHeightMm * MM_TO_PT;
  const HALF_W = W / 2;
  const SAFE_W = settings.safeWidthMm * MM_TO_PT;
  const SAFE_H = settings.safeHeightMm * MM_TO_PT;
  const INNER_MARGIN = settings.innerMarginMm * MM_TO_PT;
  const OUTER_MARGIN = settings.outerMarginMm * MM_TO_PT;
  const TOP_BOT_MARGIN = settings.topBotMarginMm * MM_TO_PT;

  const paddedTotal = Math.ceil(totalPages / 4) * 4;
  const numSheets = paddedTotal / 4;
  const halfStack = numSheets * 2;

  onProgress?.(15, `Menyiapkan ${totalPages} halaman untuk imposisi (${numSheets} lembar F4)...`);

  // Embed source pages
  const allIndices = Array.from({ length: totalPages }, (_, i) => i);
  const embeddedPages = await outDoc.embedPdf(srcDoc, allIndices);

  const cutLineColor = parseHexColor(settings.cutGuideColor || '#E6E6E6');

  // Helper to draw cut guide
  const drawCutGuide = (page: ReturnType<typeof outDoc.addPage>) => {
    if (settings.cutGuideType === 'line') {
      page.drawLine({
        start: { x: HALF_W, y: 0 },
        end: { x: HALF_W, y: H },
        thickness: 0.1, // 0.1 pt subtle
        color: cutLineColor,
      });
    } else if (settings.cutGuideType === 'dashed') {
      page.drawLine({
        start: { x: HALF_W, y: 0 },
        end: { x: HALF_W, y: H },
        thickness: 0.35,
        color: rgb(0.75, 0.75, 0.75),
        dashArray: [4, 4],
      });
    } else if (settings.cutGuideType === 'marks') {
      const markLength = 10 * MM_TO_PT;
      // Top crop mark
      page.drawLine({
        start: { x: HALF_W, y: H - markLength },
        end: { x: HALF_W, y: H },
        thickness: 0.4,
        color: rgb(0.6, 0.6, 0.6),
      });
      // Bottom crop mark
      page.drawLine({
        start: { x: HALF_W, y: 0 },
        end: { x: HALF_W, y: markLength },
        thickness: 0.4,
        color: rgb(0.6, 0.6, 0.6),
      });
    }
  };

  // Helper to draw a single page in a slot
  const drawSlot = (
    page: ReturnType<typeof outDoc.addPage>,
    srcIdx: number,
    isRightSlot: boolean,
    side: 'front' | 'back'
  ) => {
    if (srcIdx >= totalPages) {
      // Empty slot (padded blank page)
      return;
    }

    const embeddedPage = embeddedPages[srcIdx];
    const origW = embeddedPage.width;
    const origH = embeddedPage.height;

    // Scale to fit safe area or manual percentage
    const autoScale = Math.min(SAFE_W / origW, SAFE_H / origH);
    const scaleFactor = (settings.manualScalePercent || 100) / 100;

    let scale: number;
    if (settings.scaleMode === 'original') {
      scale = 1.0 * scaleFactor;
    } else {
      scale = autoScale * scaleFactor;
    }

    const newW = origW * scale;
    const newH = origH * scale;

    // Additional user offsets per side (mm to pt)
    const { offsetXmm, offsetYmm } = resolveInteriorSideOffsets(settings, side);
    const userOffX = offsetXmm * MM_TO_PT;
    const userOffY = offsetYmm * MM_TO_PT;

    // Vertical center in safe box (origin at bottom-left in PDF)
    const ty = TOP_BOT_MARGIN + (SAFE_H - newH) / 2 + userOffY;

    const pageNum = srcIdx + 1;
    const slotStart = isRightSlot ? HALF_W : 0;

    let tx: number;
    if (pageNum % 2 === 1) {
      // GANJIL (Odd): Area Lem ada di KIRI (INNER_MARGIN).
      // Saat teks diperbesar, sisi kiri tertahan di batas lem (tidak menabrak lem)
      // dan pelebaran diarahkan ke sisi KANAN.
      if (newW > SAFE_W) {
        tx = slotStart + INNER_MARGIN + userOffX;
      } else {
        tx = slotStart + INNER_MARGIN + (SAFE_W - newW) / 2 + userOffX;
      }
    } else {
      // GENAP (Even): Area Lem ada di KANAN (slotStart + HALF_W - INNER_MARGIN).
      // Saat teks diperbesar, sisi kanan tertahan di batas lem (tidak menabrak lem)
      // dan pelebaran diarahkan ke sisi KIRI.
      if (newW > SAFE_W) {
        tx = (slotStart + HALF_W - INNER_MARGIN) - newW + userOffX;
      } else {
        tx = slotStart + OUTER_MARGIN + (SAFE_W - newW) / 2 + userOffX;
      }
    }

    page.drawPage(embeddedPage, {
      x: tx,
      y: ty,
      width: newW,
      height: newH,
    });
  };

  // Process sheets
  for (let s = 0; s < numSheets; s++) {
    const progress = 20 + Math.round((s / numSheets) * 70);
    onProgress?.(progress, `Menyusun lembar ${s + 1} dari ${numSheets}...`);

    // SISI DEPAN (Front / Recto)
    const frontPage = outDoc.addPage([W, H]);
    drawCutGuide(frontPage);
    const frontLeftIdx = s * 2;
    const frontRightIdx = halfStack + s * 2;
    drawSlot(frontPage, frontLeftIdx, false, 'front');
    drawSlot(frontPage, frontRightIdx, true, 'front');

    // SISI BELAKANG (Back / Verso - Flip on Short Edge)
    const backPage = outDoc.addPage([W, H]);
    drawCutGuide(backPage);
    const backLeftIdx = halfStack + s * 2 + 1;
    const backRightIdx = s * 2 + 1;
    drawSlot(backPage, backLeftIdx, false, 'back');
    drawSlot(backPage, backRightIdx, true, 'back');
  }

  onProgress?.(95, 'Mengompresi dan menyimpan dokumen...');
  const resultBytes = await outDoc.save();
  onProgress?.(100, 'Selesai!');
  return resultBytes;
}

export interface CropBoxMm {
  leftMm: number;
  rightMm: number;
  bottomMm: number;
  topMm: number;
}

/**
 * Computes dynamic Crop Mark clusters (in mm, bottom-left origin) wrapping ALL
 * visible content (Back Cover, Spine, Front Cover, and every added extra element).
 * Touching/overlapping items (gap <= 2 mm) merge into a single cut block so
 * interior logos/text/barcodes never generate stray marks inside the cover, while
 * moved covers or separate designs placed elsewhere on the A3+ sheet each
 * automatically get their own corner crop marks!
 */
export function computeCoverCropClusters(
  settings: CoverSettings,
  extraElements: CoverCanvasElement[] = []
): {
  cropBoxes: CropBoxMm[];
  foldRef: {
    spineLeftMm: number;
    spineRightMm: number;
    bottomMm: number;
    topMm: number;
    show: boolean;
  };
} {
  const paperW = settings.paperWidthMm;
  const paperH = settings.paperHeightMm;
  const coverW = settings.coverWidthMm;
  const coverH = settings.coverHeightMm;
  const spineW = Math.max(1, settings.spineWidthMm);
  const totalCoverW = coverW * 2 + spineW;

  const baseStartX = (paperW - totalCoverW) / 2;
  const baseStartY = (paperH - coverH) / 2;

  const backW = settings.backCoverCustomWMm || coverW;
  const backH = settings.backCoverCustomHMm || coverH;
  const backX = baseStartX + (settings.backCoverOffsetXmm || 0);
  const backY = baseStartY + (settings.backCoverOffsetYmm || 0);

  const spineX = baseStartX + coverW + (settings.spineOffsetXmm || 0);
  const spineY = baseStartY + (settings.spineOffsetYmm || 0);

  const frontW = settings.frontCoverCustomWMm || coverW;
  const frontH = settings.frontCoverCustomHMm || coverH;
  const frontX = baseStartX + coverW + spineW + (settings.frontCoverOffsetXmm || 0);
  const frontY = baseStartY + (settings.frontCoverOffsetYmm || 0);

  const rawBoxes: CropBoxMm[] = [];

  if (settings.inputMode === 'full_spread') {
    if (settings.backCoverVisible !== false) {
      rawBoxes.push({
        leftMm: backX,
        rightMm: backX + totalCoverW,
        bottomMm: backY,
        topMm: backY + coverH,
      });
    }
  } else {
    if (settings.backCoverVisible !== false) {
      rawBoxes.push({
        leftMm: backX,
        rightMm: backX + backW,
        bottomMm: backY,
        topMm: backY + backH,
      });
    }
    if (settings.spineVisible !== false) {
      rawBoxes.push({
        leftMm: spineX,
        rightMm: spineX + spineW,
        bottomMm: spineY,
        topMm: spineY + coverH,
      });
    }
    if (settings.frontCoverVisible !== false) {
      rawBoxes.push({
        leftMm: frontX,
        rightMm: frontX + frontW,
        bottomMm: frontY,
        topMm: frontY + frontH,
      });
    }
  }

  for (const el of extraElements) {
    if (el.visible === false || el.type === 'text') continue;
    const rad = ((el.rotationDeg || 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const aabbW = el.widthMm * cos + el.heightMm * sin;
    const aabbH = el.widthMm * sin + el.heightMm * cos;
    const cx = el.xMm + el.widthMm / 2;
    const cy = el.yMm + el.heightMm / 2;
    rawBoxes.push({
      leftMm: cx - aabbW / 2,
      rightMm: cx + aabbW / 2,
      bottomMm: cy - aabbH / 2,
      topMm: cy + aabbH / 2,
    });
  }

  // Merge touching or overlapping boxes (within 2 mm gap tolerance)
  const gapTol = 2.0;
  const clusters: CropBoxMm[] = rawBoxes.map((b) => ({ ...b }));
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const a = clusters[i];
        const b = clusters[j];
        const overlaps = !(
          a.rightMm + gapTol < b.leftMm ||
          a.leftMm - gapTol > b.rightMm ||
          a.topMm + gapTol < b.bottomMm ||
          a.bottomMm - gapTol > b.topMm
        );
        if (overlaps) {
          a.leftMm = Math.min(a.leftMm, b.leftMm);
          a.rightMm = Math.max(a.rightMm, b.rightMm);
          a.bottomMm = Math.min(a.bottomMm, b.bottomMm);
          a.topMm = Math.max(a.topMm, b.topMm);
          clusters.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }

  const isFullSpread = settings.inputMode === 'full_spread';
  const showFold = isFullSpread
    ? settings.backCoverVisible !== false
    : settings.spineVisible !== false;
  const spineLeftMm = isFullSpread ? backX + coverW : spineX;
  const spineRightMm = spineLeftMm + spineW;
  let foldBottomMm = isFullSpread ? backY : spineY;
  let foldTopMm = foldBottomMm + coverH;

  const spineCenterX = (spineLeftMm + spineRightMm) / 2;
  const spineCenterY = (foldBottomMm + foldTopMm) / 2;
  const owningCluster = clusters.find(
    (c) =>
      spineCenterX >= c.leftMm &&
      spineCenterX <= c.rightMm &&
      spineCenterY >= c.bottomMm &&
      spineCenterY <= c.topMm
  );
  if (owningCluster) {
    foldBottomMm = owningCluster.bottomMm;
    foldTopMm = owningCluster.topMm;
  }

  return {
    cropBoxes: clusters,
    foldRef: {
      spineLeftMm,
      spineRightMm,
      bottomMm: foldBottomMm,
      topMm: foldTopMm,
      show: showFold,
    },
  };
}

/**
 * Generate Ready-to-Print A3+ Book Cover PDF
 * Layout:
 * [Back Cover 165mm] [Spine SPINE_W mm] [Front Cover 165mm]
 * Centered on A3+ sheet with dynamic Crop Marks & Fold Marks
 */
export async function generateCoverPdf(params: {
  settings: CoverSettings;
  frontCoverDoc?: PDFDocument | null;
  frontCoverImage?: { bytes: Uint8Array; format: 'png' | 'jpg' } | null;
  backCoverDoc?: PDFDocument | null;
  backCoverImage?: { bytes: Uint8Array; format: 'png' | 'jpg' } | null;
  spineCoverDoc?: PDFDocument | null;
  spineCoverImage?: { bytes: Uint8Array; format: 'png' | 'jpg' } | null;
  fullSpreadDoc?: PDFDocument | null;
  fullSpreadImage?: { bytes: Uint8Array; format: 'png' | 'jpg' } | null;
  paperBgImage?: { bytes: Uint8Array; format: 'png' | 'jpg' } | null;
  extraElements?: CoverCanvasElement[];
  onProgress?: (percent: number, message: string) => void;
}): Promise<Uint8Array> {
  const { settings, onProgress } = params;
  onProgress?.(10, 'Menyiapkan layout bentangan cover A3+...');

  const outDoc = await PDFDocument.create();

  // Sheet dimensions
  const PAPER_W = settings.paperWidthMm * MM_TO_PT;
  const PAPER_H = settings.paperHeightMm * MM_TO_PT;

  // Single cover side dimensions
  const COVER_W = settings.coverWidthMm * MM_TO_PT;
  const COVER_H = settings.coverHeightMm * MM_TO_PT;
  const SPINE_W = Math.max(2 * MM_TO_PT, settings.spineWidthMm * MM_TO_PT);

  // Safe area dimensions inside 1 cover side
  const SAFE_W = settings.safeWidthMm * MM_TO_PT;
  const SAFE_H = settings.safeHeightMm * MM_TO_PT;
  const SAFE_MARGIN_X = settings.safeMarginXMm * MM_TO_PT;
  const SAFE_MARGIN_Y = settings.safeMarginYMm * MM_TO_PT;

  // Total Cover Spread width
  const TOTAL_COVER_W = COVER_W * 2 + SPINE_W;

  // Base Centering on A3+ sheet
  const startX = (PAPER_W - TOTAL_COVER_W) / 2;
  const startY = (PAPER_H - COVER_H) / 2;

  // Custom draggable positions and sizes (Corel / Word style)
  const backW = (settings.backCoverCustomWMm ? settings.backCoverCustomWMm * MM_TO_PT : COVER_W);
  const backH = (settings.backCoverCustomHMm ? settings.backCoverCustomHMm * MM_TO_PT : COVER_H);
  const backX = startX + (settings.backCoverOffsetXmm || 0) * MM_TO_PT;
  const backY = startY + (settings.backCoverOffsetYmm || 0) * MM_TO_PT;

  const spineX = startX + COVER_W + (settings.spineOffsetXmm || 0) * MM_TO_PT;
  const spineY = startY + (settings.spineOffsetYmm || 0) * MM_TO_PT;

  const frontW = (settings.frontCoverCustomWMm ? settings.frontCoverCustomWMm * MM_TO_PT : COVER_W);
  const frontH = (settings.frontCoverCustomHMm ? settings.frontCoverCustomHMm * MM_TO_PT : COVER_H);
  const frontX = startX + COVER_W + SPINE_W + (settings.frontCoverOffsetXmm || 0) * MM_TO_PT;
  const frontY = startY + (settings.frontCoverOffsetYmm || 0) * MM_TO_PT;

  const page = outDoc.addPage([PAPER_W, PAPER_H]);

  onProgress?.(25, 'Menggambar latar belakang kanvas...');

  // 0. Draw Canvas / Paper Background (solid, gradient, or image)
  const bgVisible = settings.paperBgVisible !== false;
  const bgMode = settings.paperBgMode || 'solid';
  if (bgVisible && bgMode !== 'transparent') {
    if (bgMode === 'solid') {
      const col = (settings.paperBgColor || '#FFFFFF').trim();
      if (col.toUpperCase() !== '#FFFFFF' && col.toUpperCase() !== '#FFF') {
        page.drawRectangle({
          x: 0,
          y: 0,
          width: PAPER_W,
          height: PAPER_H,
          color: parseHexColor(col),
        });
      }
    } else if (bgMode === 'gradient') {
      let gradDrawn = false;
      if (typeof document !== 'undefined') {
        try {
          const gw = 960;
          const gh = Math.max(1, Math.round(gw * (PAPER_H / PAPER_W)));
          const off = document.createElement('canvas');
          off.width = gw;
          off.height = gh;
          const gctx = off.getContext('2d');
          if (gctx) {
            const ang = ((settings.paperBgGradientAngle ?? 135) * Math.PI) / 180;
            const cx = gw / 2;
            const cy = gh / 2;
            const halfLen = (Math.abs(gw * Math.cos(ang)) + Math.abs(gh * Math.sin(ang))) / 2;
            const dx = Math.sin(ang) * halfLen;
            const dy = -Math.cos(ang) * halfLen;
            const grad = gctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
            grad.addColorStop(0, settings.paperBgColor || '#FFFFFF');
            grad.addColorStop(1, settings.paperBgColor2 || '#CBD5E1');
            gctx.fillStyle = grad;
            gctx.fillRect(0, 0, gw, gh);
            const blob = await new Promise<Blob | null>((res) => off.toBlob(res, 'image/png'));
            if (blob) {
              const buf = await blob.arrayBuffer();
              const gradImg = await outDoc.embedPng(new Uint8Array(buf));
              page.drawImage(gradImg, { x: 0, y: 0, width: PAPER_W, height: PAPER_H });
              gradDrawn = true;
            }
          }
        } catch (err) {
          console.warn('Gagal render gradien latar PDF:', err);
        }
      }
      if (!gradDrawn) {
        page.drawRectangle({
          x: 0,
          y: 0,
          width: PAPER_W,
          height: PAPER_H,
          color: parseHexColor(settings.paperBgColor || '#FFFFFF'),
        });
      }
    } else if (bgMode === 'image' && params.paperBgImage) {
      try {
        const safeBgBytes = toStandaloneBytes(params.paperBgImage.bytes);
        const bgImg =
          params.paperBgImage.format === 'png'
            ? await outDoc.embedPng(safeBgBytes)
            : await outDoc.embedJpg(safeBgBytes);
        const scale = Math.max(PAPER_W / bgImg.width, PAPER_H / bgImg.height);
        const drawW = bgImg.width * scale;
        const drawH = bgImg.height * scale;
        page.drawImage(bgImg, {
          x: (PAPER_W - drawW) / 2,
          y: (PAPER_H - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      } catch (err) {
        console.warn('Gagal embed gambar latar PDF:', err);
      }
    }
  }

  onProgress?.(32, 'Menggambar latar punggung dan area cover...');

  // 1. Draw Spine Background
  const spineVisible = settings.spineVisible !== false;
  const frontVisible = settings.frontCoverVisible !== false;
  const backVisible = settings.backCoverVisible !== false;

  if (spineVisible) {
    const spineColor = parseHexColor(settings.spineColor || '#FFFFFF');
    page.drawRectangle({
      x: spineX,
      y: spineY,
      width: SPINE_W,
      height: COVER_H,
      color: spineColor,
    });

    // Optional subtle boundary lines on spine (if requested)
    if (settings.drawSpineBoundaryLines) {
      page.drawLine({
        start: { x: spineX, y: spineY },
        end: { x: spineX, y: spineY + COVER_H },
        thickness: 0.3,
        color: rgb(0.85, 0.85, 0.85),
        dashArray: [3, 3],
      });
      page.drawLine({
        start: { x: spineX + SPINE_W, y: spineY },
        end: { x: spineX + SPINE_W, y: spineY + COVER_H },
        thickness: 0.3,
        color: rgb(0.85, 0.85, 0.85),
        dashArray: [3, 3],
      });
    }
  }

  // 2. Embed and Draw Cover Content
  const drawCoverContent = async (
    targetX: number,
    targetY: number,
    targetW: number,
    targetH: number,
    docSource?: PDFDocument | null,
    docPageIndex: number = 0,
    imgSource?: { bytes: Uint8Array; format: 'png' | 'jpg' } | null,
    side: 'back' | 'front' | 'spine' | 'spread' = 'front'
  ) => {
    let embeddedPage: PDFEmbeddedPage | null = null;
    let embeddedImg: PDFImage | null = null;
    let origW = 0;
    let origH = 0;

    if (docSource) {
      try {
        const [p] = await outDoc.embedPdf(docSource, [docPageIndex]);
        embeddedPage = p;
        origW = p.width;
        origH = p.height;
      } catch (err) {
        console.warn('Gagal embed PDF cover:', err);
      }
    } else if (imgSource) {
      try {
        const safeImgBytes = toStandaloneBytes(imgSource.bytes);
        if (imgSource.format === 'png') {
          const img = await outDoc.embedPng(safeImgBytes);
          embeddedImg = img;
          origW = img.width;
          origH = img.height;
        } else {
          const img = await outDoc.embedJpg(safeImgBytes);
          embeddedImg = img;
          origW = img.width;
          origH = img.height;
        }
      } catch (err) {
        console.warn('Gagal embed Gambar cover:', err);
      }
    }

    if ((!embeddedPage && !embeddedImg) || origW <= 0 || origH <= 0) return;

    const layerStyle =
      side === 'back' || side === 'spread'
        ? settings.backCoverStyle
        : side === 'front'
          ? settings.frontCoverStyle
          : settings.spineStyle;

    // Bake image filter / flip if an image source is used with cover layer filters
    if (embeddedImg && imgSource && layerStyle && typeof document !== 'undefined') {
      const b = layerStyle.filterBrightness ?? 100;
      const c = layerStyle.filterContrast ?? 100;
      const s = layerStyle.filterSaturation ?? 100;
      const g = layerStyle.filterGrayscale ?? 0;
      const sp = layerStyle.filterSepia ?? 0;
      const bl = layerStyle.filterBlurPx ?? 0;
      const needsBake =
        layerStyle.flipX || layerStyle.flipY || b !== 100 || c !== 100 || s !== 100 || g > 0 || sp > 0 || bl > 0;
      if (needsBake) {
        try {
          const blobSrc = new Blob([new Uint8Array(imgSource.bytes)], {
            type: imgSource.format === 'png' ? 'image/png' : 'image/jpeg',
          });
          const url = URL.createObjectURL(blobSrc);
          const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = reject;
            i.src = url;
          });
          URL.revokeObjectURL(url);
          const off = document.createElement('canvas');
          off.width = Math.max(1, imgEl.naturalWidth || 600);
          off.height = Math.max(1, imgEl.naturalHeight || 600);
          const octx = off.getContext('2d');
          if (octx) {
            octx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) grayscale(${g}%) sepia(${sp}%) blur(${bl}px)`;
            octx.translate(layerStyle.flipX ? off.width : 0, layerStyle.flipY ? off.height : 0);
            octx.scale(layerStyle.flipX ? -1 : 1, layerStyle.flipY ? -1 : 1);
            octx.drawImage(imgEl, 0, 0, off.width, off.height);
          }
          const outBlob = await new Promise<Blob | null>((res) => off.toBlob(res, 'image/png'));
          if (outBlob) {
            embeddedImg = await outDoc.embedPng(new Uint8Array(await outBlob.arrayBuffer()));
          }
        } catch (err) {
          console.warn('Gagal memproses filter cover:', err);
        }
      }
    }

    const coverOpacity = layerStyle?.opacity ?? 1;
    const coverDeg = -(layerStyle?.rotationDeg || 0);
    const rotObj = degrees(coverDeg);
    const rotAround = (x: number, y: number, w: number, h: number) => {
      if (!coverDeg) return { x, y };
      const rad = (coverDeg * Math.PI) / 180;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const dx = -w / 2;
      const dy = -h / 2;
      return {
        x: cx + dx * Math.cos(rad) - dy * Math.sin(rad),
        y: cy + dx * Math.sin(rad) + dy * Math.cos(rad),
      };
    };

    const drawFXAndContent = (posX: number, posY: number, newW: number, newH: number) => {
      if (layerStyle?.glowEnabled) {
        const pad = (layerStyle.glowBlurMm ?? 4) * MM_TO_PT * 0.5;
        const gp = rotAround(posX - pad, posY - pad, newW + pad * 2, newH + pad * 2);
        page.drawRectangle({
          x: gp.x,
          y: gp.y,
          width: newW + pad * 2,
          height: newH + pad * 2,
          color: parseHexColor(layerStyle.glowColor || '#FDE047'),
          opacity: 0.25 * coverOpacity,
          rotate: rotObj,
        });
      } else if (layerStyle?.shadowEnabled) {
        const sx = (layerStyle.shadowOffsetXMm ?? 1.5) * MM_TO_PT;
        const sy = -(layerStyle.shadowOffsetYMm ?? 1.5) * MM_TO_PT;
        const sp = rotAround(posX + sx, posY + sy, newW, newH);
        page.drawRectangle({
          x: sp.x,
          y: sp.y,
          width: newW,
          height: newH,
          color: parseHexColor(layerStyle.shadowColor || '#000000'),
          opacity: 0.22 * coverOpacity,
          rotate: rotObj,
        });
      }

      const rp = rotAround(posX, posY, newW, newH);
      if (embeddedImg) {
        page.drawImage(embeddedImg, { x: rp.x, y: rp.y, width: newW, height: newH, opacity: coverOpacity, rotate: rotObj });
      } else if (embeddedPage) {
        page.drawPage(embeddedPage, { x: rp.x, y: rp.y, width: newW, height: newH, opacity: coverOpacity });
      }

      if (layerStyle?.strokeEnabled && (layerStyle.strokeWidthMm ?? 1) > 0) {
        const bp = rotAround(targetX, targetY, targetW, targetH);
        page.drawRectangle({
          x: bp.x,
          y: bp.y,
          width: targetW,
          height: targetH,
          borderColor: parseHexColor(layerStyle.strokeColor || '#111827'),
          borderWidth: (layerStyle.strokeWidthMm ?? 1) * MM_TO_PT,
          opacity: coverOpacity,
          borderOpacity: coverOpacity,
          rotate: rotObj,
        });
      }
    };

    if (settings.fitMode === 'safe_area' && (side === 'back' || side === 'front')) {
      const safeScaleX = targetW / COVER_W;
      const safeScaleY = targetH / COVER_H;
      const localSafeW = SAFE_W * safeScaleX;
      const localSafeH = SAFE_H * safeScaleY;
      // Back cover safe area flush RIGHT to spine; Front cover safe area flush LEFT to spine
      const safeBoxX = side === 'back' ? targetX + (targetW - localSafeW) : targetX;
      const safeBoxY = targetY + SAFE_MARGIN_Y * safeScaleY;
      const scale = Math.min(localSafeW / origW, localSafeH / origH);
      const newW = origW * scale;
      const newH = origH * scale;
      const posX = safeBoxX + (localSafeW - newW) / 2;
      const posY = safeBoxY + (localSafeH - newH) / 2;
      drawFXAndContent(posX, posY, newW, newH);
    } else {
      const scale = Math.max(targetW / origW, targetH / origH);
      const newW = origW * scale;
      const newH = origH * scale;
      const posX = targetX + (targetW - newW) / 2;
      const posY = targetY + (targetH - newH) / 2;
      drawFXAndContent(posX, posY, newW, newH);
    }
  };

  onProgress?.(50, 'Menempatkan cover depan dan belakang...');

  if (settings.inputMode === 'full_spread') {
    await drawCoverContent(
      startX + (settings.backCoverOffsetXmm || 0) * MM_TO_PT,
      startY + (settings.backCoverOffsetYmm || 0) * MM_TO_PT,
      TOTAL_COVER_W,
      COVER_H,
      params.fullSpreadDoc,
      0,
      params.fullSpreadImage,
      'spread'
    );
  } else if (settings.inputMode === 'two_page_pdf' && params.frontCoverDoc) {
    if (frontVisible) {
      await drawCoverContent(
        frontX,
        frontY,
        frontW,
        frontH,
        params.frontCoverDoc,
        0,
        null,
        'front'
      );
    }

    if (backVisible && params.frontCoverDoc.getPageCount() > 1) {
      await drawCoverContent(
        backX,
        backY,
        backW,
        backH,
        params.frontCoverDoc,
        1,
        null,
        'back'
      );
    }
  } else {
    if (backVisible && (params.backCoverDoc || params.backCoverImage)) {
      await drawCoverContent(
        backX,
        backY,
        backW,
        backH,
        params.backCoverDoc,
        0,
        params.backCoverImage,
        'back'
      );
    }

    if (frontVisible && (params.frontCoverDoc || params.frontCoverImage)) {
      await drawCoverContent(
        frontX,
        frontY,
        frontW,
        frontH,
        params.frontCoverDoc,
        0,
        params.frontCoverImage,
        'front'
      );
    }
  }

  // 3. Draw Uploaded Spine Design
  if (spineVisible && settings.spineUploadMode === 'uploaded_design' && (params.spineCoverDoc || params.spineCoverImage)) {
    onProgress?.(65, 'Menempatkan desain grafis khusus punggung buku...');
    await drawCoverContent(
      spineX,
      spineY,
      SPINE_W,
      COVER_H,
      params.spineCoverDoc,
      0,
      params.spineCoverImage,
      'spine'
    );
  }

  // 4. Draw Spine Title Text (if provided)
  const spineTitleText = sanitizePdfText(settings.spineTitle.trim());
  if (spineVisible && spineTitleText && settings.spineUploadMode === 'color_text') {
    onProgress?.(70, 'Merender judul vertikal pada punggung buku...');
    const font = await outDoc.embedFont(StandardFonts.HelveticaBold);
    const textColor = parseHexColor(settings.spineTextColor || '#1F2937');

    let fontSize = settings.spineFontSizePt;
    const maxSpineH = COVER_H - 40 * MM_TO_PT;
    let textWidth = font.widthOfTextAtSize(spineTitleText, fontSize);

    if (textWidth > maxSpineH) {
      fontSize = Math.max(7, Math.floor(fontSize * (maxSpineH / textWidth)));
      textWidth = font.widthOfTextAtSize(spineTitleText, fontSize);
    }

    const spineCenterX = spineX + SPINE_W / 2;
    const spineCenterY = spineY + COVER_H / 2;
    const textHeight = font.heightAtSize(fontSize);

    if (settings.spineTextRotation === '270') {
      const tx = spineCenterX + textHeight * 0.35;
      const ty = spineCenterY + textWidth / 2;
      page.drawText(spineTitleText, {
        x: tx,
        y: ty,
        size: fontSize,
        font: font,
        color: textColor,
        rotate: degrees(270),
      });
    } else {
      const tx = spineCenterX - textHeight * 0.35;
      const ty = spineCenterY - textWidth / 2;
      page.drawText(spineTitleText, {
        x: tx,
        y: ty,
        size: fontSize,
        font: font,
        color: textColor,
        rotate: degrees(90),
      });
    }
  }

  // 5. Render Flexible Extra Elements (matching Canvas Studio 1:1)
  if (params.extraElements && params.extraElements.length > 0) {
    onProgress?.(75, 'Merender elemen desain tambahan fleksibel...');

    const helveticaSet = {
      normal: await outDoc.embedFont(StandardFonts.Helvetica),
      bold: await outDoc.embedFont(StandardFonts.HelveticaBold),
      italic: await outDoc.embedFont(StandardFonts.HelveticaOblique),
      boldItalic: await outDoc.embedFont(StandardFonts.HelveticaBoldOblique),
    };
    const timesSet = {
      normal: await outDoc.embedFont(StandardFonts.TimesRoman),
      bold: await outDoc.embedFont(StandardFonts.TimesRomanBold),
      italic: await outDoc.embedFont(StandardFonts.TimesRomanItalic),
      boldItalic: await outDoc.embedFont(StandardFonts.TimesRomanBoldItalic),
    };
    const courierSet = {
      normal: await outDoc.embedFont(StandardFonts.Courier),
      bold: await outDoc.embedFont(StandardFonts.CourierBold),
      italic: await outDoc.embedFont(StandardFonts.CourierOblique),
      boldItalic: await outDoc.embedFont(StandardFonts.CourierBoldOblique),
    };
    const resolveFontSet = (famKey?: string) => {
      const opt = ELEMENT_FONT_OPTIONS.find((f) => f.value === (famKey || 'inter'));
      if (opt?.pdfCategory === 'serif') return timesSet;
      if (opt?.pdfCategory === 'mono') return courierSet;
      return helveticaSet;
    };

    // Helper: compute rotated bottom-left point around box center for pdf-lib
    const rotateAroundCenter = (x: number, y: number, w: number, h: number, degCCW: number) => {
      const rad = (degCCW * Math.PI) / 180;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const dx = -w / 2;
      const dy = -h / 2;
      return {
        x: cx + dx * Math.cos(rad) - dy * Math.sin(rad),
        y: cy + dx * Math.sin(rad) + dy * Math.cos(rad),
      };
    };

    for (const el of params.extraElements) {
      if (el.visible === false) continue;

      const elX = el.xMm * MM_TO_PT;
      const elY = el.yMm * MM_TO_PT;
      const elW = el.widthMm * MM_TO_PT;
      const elH = el.heightMm * MM_TO_PT;
      // Canvas rotates clockwise for positive degrees; PDF rotates counter-clockwise
      const pdfDeg = -(el.rotationDeg || 0);
      const elRot = degrees(pdfDeg);
      const opacity = el.opacity ?? 1;

      if (el.type === 'image' && (el.bytes || el.dataUrl)) {
        try {
          const needsCanvasBake =
            el.flipX ||
            el.flipY ||
            (el.filterBrightness !== undefined && el.filterBrightness !== 100) ||
            (el.filterContrast !== undefined && el.filterContrast !== 100) ||
            (el.filterSaturation !== undefined && el.filterSaturation !== 100) ||
            (el.filterGrayscale !== undefined && el.filterGrayscale > 0) ||
            (el.filterSepia !== undefined && el.filterSepia > 0) ||
            (el.filterBlurPx !== undefined && el.filterBlurPx > 0);

          let img: PDFImage;
          if (needsCanvasBake && el.dataUrl && typeof document !== 'undefined') {
            const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
              const i = new Image();
              i.crossOrigin = 'anonymous';
              i.onload = () => resolve(i);
              i.onerror = reject;
              i.src = el.dataUrl!;
            });
            const off = document.createElement('canvas');
            off.width = Math.max(1, imgEl.naturalWidth || 400);
            off.height = Math.max(1, imgEl.naturalHeight || 400);
            const octx = off.getContext('2d');
            if (octx) {
              const blur = el.filterBlurPx ?? 0;
              octx.filter = `brightness(${el.filterBrightness ?? 100}%) contrast(${el.filterContrast ?? 100}%) saturate(${el.filterSaturation ?? 100}%) grayscale(${el.filterGrayscale ?? 0}%) sepia(${el.filterSepia ?? 0}%) blur(${blur}px)`;
              octx.translate(el.flipX ? off.width : 0, el.flipY ? off.height : 0);
              octx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
              octx.drawImage(imgEl, 0, 0, off.width, off.height);
            }
            const blob = await new Promise<Blob | null>((res) => off.toBlob(res, 'image/png'));
            if (blob) {
              const buf = await blob.arrayBuffer();
              img = await outDoc.embedPng(new Uint8Array(buf));
            } else if (el.bytes) {
              const safeElBytes = toStandaloneBytes(el.bytes);
              img =
                el.format === 'png'
                  ? await outDoc.embedPng(safeElBytes)
                  : await outDoc.embedJpg(safeElBytes);
            } else {
              continue;
            }
          } else if (el.bytes) {
            const safeElBytes = toStandaloneBytes(el.bytes);
            img =
              el.format === 'png'
                ? await outDoc.embedPng(safeElBytes)
                : await outDoc.embedJpg(safeElBytes);
          } else {
            continue;
          }

          if (el.shadowEnabled) {
            const sx = (el.shadowOffsetXMm ?? 1.5) * MM_TO_PT;
            const sy = -(el.shadowOffsetYMm ?? 1.5) * MM_TO_PT;
            const shPos = el.rotationDeg
              ? rotateAroundCenter(elX + sx, elY + sy, elW, elH, pdfDeg)
              : { x: elX + sx, y: elY + sy };
            page.drawRectangle({
              x: shPos.x,
              y: shPos.y,
              width: elW,
              height: elH,
              color: parseHexColor(el.shadowColor || '#000000'),
              opacity: 0.22 * opacity,
              rotate: elRot,
            });
          }

          const pos = el.rotationDeg ? rotateAroundCenter(elX, elY, elW, elH, pdfDeg) : { x: elX, y: elY };
          page.drawImage(img, {
            x: pos.x,
            y: pos.y,
            width: elW,
            height: elH,
            rotate: elRot,
            opacity,
          });
        } catch (e) {
          console.warn('Gagal render extra image element:', e);
        }
      } else if (el.type === 'shape') {
        const fill = el.fillColor && el.fillColor !== 'transparent' ? parseHexColor(el.fillColor) : undefined;
        const border = el.borderColor && (el.borderWidthMm ?? 0) > 0 ? parseHexColor(el.borderColor) : undefined;
        const borderWidth = (el.borderWidthMm ?? 0) * MM_TO_PT;
        const kind = el.shapeKind || 'rect';

        if (el.shadowEnabled && kind !== 'line') {
          const sx = (el.shadowOffsetXMm ?? 1.5) * MM_TO_PT;
          const sy = -(el.shadowOffsetYMm ?? 1.5) * MM_TO_PT;
          const shColor = parseHexColor(el.shadowColor || '#000000');
          if (kind === 'ellipse') {
            page.drawEllipse({
              x: elX + elW / 2 + sx,
              y: elY + elH / 2 + sy,
              xScale: elW / 2,
              yScale: elH / 2,
              color: shColor,
              opacity: 0.2 * opacity,
            });
          } else {
            const shPos = el.rotationDeg
              ? rotateAroundCenter(elX + sx, elY + sy, elW, elH, pdfDeg)
              : { x: elX + sx, y: elY + sy };
            page.drawRectangle({
              x: shPos.x,
              y: shPos.y,
              width: elW,
              height: elH,
              color: shColor,
              opacity: 0.2 * opacity,
              rotate: elRot,
            });
          }
        }

        if (kind === 'ellipse') {
          page.drawEllipse({
            x: elX + elW / 2,
            y: elY + elH / 2,
            xScale: elW / 2,
            yScale: elH / 2,
            color: fill,
            borderColor: border,
            borderWidth: border ? borderWidth : 0,
            opacity,
            borderOpacity: opacity,
          });
        } else if (kind === 'line') {
          const lineThickness = Math.max(0.5, (el.borderWidthMm || 0.8) * MM_TO_PT);
          const lineColor = parseHexColor(el.borderColor || el.fillColor || '#1F2937');
          const rad = (pdfDeg * Math.PI) / 180;
          const cx = elX + elW / 2;
          const cy = elY + elH / 2;
          const halfLen = elW / 2;
          page.drawLine({
            start: {
              x: cx - halfLen * Math.cos(rad),
              y: cy - halfLen * Math.sin(rad),
            },
            end: {
              x: cx + halfLen * Math.cos(rad),
              y: cy + halfLen * Math.sin(rad),
            },
            thickness: lineThickness,
            color: lineColor,
            opacity,
          });
        } else if (kind === 'rounded') {
          const r = Math.min((el.cornerRadiusMm ?? 4) * MM_TO_PT, elW / 2, elH / 2);
          const svgPath = `M ${r} 0 L ${elW - r} 0 Q ${elW} 0 ${elW} ${r} L ${elW} ${elH - r} Q ${elW} ${elH} ${elW - r} ${elH} L ${r} ${elH} Q 0 ${elH} 0 ${elH - r} L 0 ${r} Q 0 0 ${r} 0 Z`;
          const pos = el.rotationDeg ? rotateAroundCenter(elX, elY, elW, elH, pdfDeg) : { x: elX, y: elY };
          page.drawSvgPath(svgPath, {
            x: pos.x,
            y: pos.y + elH,
            color: fill,
            borderColor: border,
            borderWidth: border ? borderWidth : 0,
            opacity,
            borderOpacity: opacity,
            rotate: elRot,
          });
        } else {
          const pos = el.rotationDeg ? rotateAroundCenter(elX, elY, elW, elH, pdfDeg) : { x: elX, y: elY };
          page.drawRectangle({
            x: pos.x,
            y: pos.y,
            width: elW,
            height: elH,
            color: fill,
            borderColor: border,
            borderWidth: border ? borderWidth : 0,
            opacity,
            borderOpacity: opacity,
            rotate: elRot,
          });
        }
      } else if (el.type === 'text' && el.text) {
        const fam = resolveFontSet(el.fontFamily);
        const font =
          el.fontBold && el.fontItalic
            ? fam.boldItalic
            : el.fontBold
              ? fam.bold
              : el.fontItalic
                ? fam.italic
                : fam.normal;
        const size = el.fontSizePt || 14;
        const color = parseHexColor(el.textColor || '#1F2937');
        const lines = el.text.split('\n');
        const lineHeight = size * 1.25;

        if (el.textBgColor && el.textBgColor !== 'transparent') {
          const bgPos = el.rotationDeg ? rotateAroundCenter(elX, elY, elW, elH, pdfDeg) : { x: elX, y: elY };
          page.drawRectangle({
            x: bgPos.x,
            y: bgPos.y,
            width: elW,
            height: elH,
            color: parseHexColor(el.textBgColor),
            opacity,
            rotate: elRot,
          });
        }

        const align = el.textAlign || 'left';
        const capHeight = size * 0.72;
        const totalTextH = (lines.length - 1) * lineHeight + capHeight;
        const topBaselineY = elY + elH / 2 + totalTextH / 2 - capHeight;
        lines.forEach((rawLine, idx) => {
          const line = sanitizePdfText(rawLine);
          if (!line) return;
          const lineW = font.widthOfTextAtSize(line, size);
          let lx = elX;
          if (align === 'center') lx = elX + (elW - lineW) / 2;
          else if (align === 'right') lx = elX + elW - lineW;
          const ly = topBaselineY - idx * lineHeight;

          page.drawText(line, {
            x: lx,
            y: ly,
            size,
            font,
            color,
            rotate: elRot,
            opacity,
          });
        });
      } else if (el.type === 'barcode') {
        const bgCol = parseHexColor(el.barcodeBgColor || '#FFFFFF');
        const fgCol = parseHexColor(el.barcodeFgColor || '#000000');
        page.drawRectangle({
          x: elX,
          y: elY,
          width: elW,
          height: elH,
          color: bgCol,
          borderColor: rgb(0.75, 0.75, 0.75),
          borderWidth: 0.5,
          opacity,
        });
        const numBars = 24;
        const padX = 4 * MM_TO_PT;
        const barSpacing = Math.max(1, (elW - padX * 2) / numBars);
        const textVal = sanitizePdfText(el.text || 'ISBN 978-623-0000-00-0') || 'ISBN';
        for (let b = 0; b < numBars; b++) {
          const seed = (b * 7 + (textVal.charCodeAt(b % textVal.length) || 3)) % 5;
          const barW = seed === 0 ? 1.8 : seed === 1 ? 1.2 : 0.7;
          page.drawRectangle({
            x: elX + padX + b * barSpacing,
            y: elY + 11,
            width: Math.min(barW, barSpacing * 0.8),
            height: Math.max(4, elH - 16),
            color: fgCol,
            opacity,
          });
        }
        const bcFont = helveticaSet.bold;
        const bcTextW = bcFont.widthOfTextAtSize(textVal, 7);
        page.drawText(textVal, {
          x: elX + (elW - bcTextW) / 2,
          y: elY + 3,
          size: 7,
          font: bcFont,
          color: fgCol,
          opacity,
        });
      }

      if (el.strokeEnabled && (el.strokeWidthMm ?? 1) > 0) {
        const sp = el.rotationDeg ? rotateAroundCenter(elX, elY, elW, elH, pdfDeg) : { x: elX, y: elY };
        page.drawRectangle({
          x: sp.x,
          y: sp.y,
          width: elW,
          height: elH,
          borderColor: parseHexColor(el.strokeColor || '#111827'),
          borderWidth: (el.strokeWidthMm ?? 1) * MM_TO_PT,
          opacity,
          borderOpacity: opacity,
          rotate: elRot,
        });
      }
    }
  }

  // 4 & 5. Dynamic Crop Marks & Fold Marks (automatically follow ALL visible content & added elements)
  const { cropBoxes, foldRef } = computeCoverCropClusters(
    settings,
    params.extraElements || []
  );

  // Precision Crop Marks (Tanda Potong) — 6 mm length, 3 mm offset
  if (settings.showCropMarks && cropBoxes.length > 0) {
    onProgress?.(80, 'Menambahkan tanda potong presisi...');
    const markLen = 6 * MM_TO_PT;
    const markDist = 3 * MM_TO_PT;
    const markColor = rgb(0.2, 0.2, 0.2);
    const markThickness = 0.4;

    for (const box of cropBoxes) {
      const leftX = box.leftMm * MM_TO_PT;
      const rightX = box.rightMm * MM_TO_PT;
      const bottomY = box.bottomMm * MM_TO_PT;
      const topY = box.topMm * MM_TO_PT;

      // Bottom-Left Corner
      page.drawLine({
        start: { x: leftX - markDist - markLen, y: bottomY },
        end: { x: leftX - markDist, y: bottomY },
        thickness: markThickness,
        color: markColor,
      });
      page.drawLine({
        start: { x: leftX, y: bottomY - markDist - markLen },
        end: { x: leftX, y: bottomY - markDist },
        thickness: markThickness,
        color: markColor,
      });

      // Top-Left Corner
      page.drawLine({
        start: { x: leftX - markDist - markLen, y: topY },
        end: { x: leftX - markDist, y: topY },
        thickness: markThickness,
        color: markColor,
      });
      page.drawLine({
        start: { x: leftX, y: topY + markDist },
        end: { x: leftX, y: topY + markDist + markLen },
        thickness: markThickness,
        color: markColor,
      });

      // Bottom-Right Corner
      page.drawLine({
        start: { x: rightX + markDist, y: bottomY },
        end: { x: rightX + markDist + markLen, y: bottomY },
        thickness: markThickness,
        color: markColor,
      });
      page.drawLine({
        start: { x: rightX, y: bottomY - markDist - markLen },
        end: { x: rightX, y: bottomY - markDist },
        thickness: markThickness,
        color: markColor,
      });

      // Top-Right Corner
      page.drawLine({
        start: { x: rightX + markDist, y: topY },
        end: { x: rightX + markDist + markLen, y: topY },
        thickness: markThickness,
        color: markColor,
      });
      page.drawLine({
        start: { x: rightX, y: topY + markDist },
        end: { x: rightX, y: topY + markDist + markLen },
        thickness: markThickness,
        color: markColor,
      });
    }
  }

  // Precision Fold Marks (Tanda Lipat / Rel Punggung) — dynamically follows actual spine
  if (settings.showFoldMarks && foldRef.show) {
    onProgress?.(88, 'Menambahkan tanda lipat rel punggung...');
    const markLen = 6 * MM_TO_PT;
    const markDist = 3 * MM_TO_PT;
    const foldColor = rgb(0.35, 0.35, 0.35);
    const foldThickness = 0.35;

    const spineLeftX = foldRef.spineLeftMm * MM_TO_PT;
    const spineRightX = foldRef.spineRightMm * MM_TO_PT;
    const bottomY = foldRef.bottomMm * MM_TO_PT;
    const topY = foldRef.topMm * MM_TO_PT;

    // Spine Left Fold Marks (dashed)
    page.drawLine({
      start: { x: spineLeftX, y: bottomY - markDist - markLen },
      end: { x: spineLeftX, y: bottomY - markDist },
      thickness: foldThickness,
      color: foldColor,
      dashArray: [2, 1.5],
    });
    page.drawLine({
      start: { x: spineLeftX, y: topY + markDist },
      end: { x: spineLeftX, y: topY + markDist + markLen },
      thickness: foldThickness,
      color: foldColor,
      dashArray: [2, 1.5],
    });

    // Spine Right Fold Marks (dashed)
    page.drawLine({
      start: { x: spineRightX, y: bottomY - markDist - markLen },
      end: { x: spineRightX, y: bottomY - markDist },
      thickness: foldThickness,
      color: foldColor,
      dashArray: [2, 1.5],
    });
    page.drawLine({
      start: { x: spineRightX, y: topY + markDist },
      end: { x: spineRightX, y: topY + markDist + markLen },
      thickness: foldThickness,
      color: foldColor,
      dashArray: [2, 1.5],
    });
  }

  onProgress?.(95, 'Mengompresi PDF Cover A3+...');
  const resultBytes = await outDoc.save();
  onProgress?.(100, 'Selesai!');
  return resultBytes;
}

export interface DownloadResult {
  url: string;
  filename: string;
  sizeBytes: number;
}

/**
 * Triggers a browser download for any Blob and returns its Object URL so callers
 * can keep a manual fallback link visible if auto-download is blocked by a browser or iframe.
 */
export function downloadBlobFile(
  blob: Blob,
  filename: string,
  autoRevokeMs: number = 60000
): DownloadResult {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  try {
    a.click();
  } catch {
    // Fallback link remains usable via returned URL
  }
  setTimeout(() => {
    try {
      if (a.parentNode) a.parentNode.removeChild(a);
    } catch {
      // ignore
    }
  }, 1500);
  if (autoRevokeMs > 0) {
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }, autoRevokeMs);
  }
  return { url, filename, sizeBytes: blob.size };
}

/**
 * Triggers browser download of a byte array as a PDF file (safe even for sliced Uint8Array views)
 */
export function downloadPdfBlob(bytes: Uint8Array, filename: string): DownloadResult {
  const safeBytes = toStandaloneBytes(bytes);
  const safeName = (filename.endsWith('.pdf') ? filename : `${filename}.pdf`).replace(
    /[<>:"/\\|?*\x00-\x1F]/g,
    '_'
  );
  const blob = new Blob([safeBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  return downloadBlobFile(blob, safeName, 60000);
}


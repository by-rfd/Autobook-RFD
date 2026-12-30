/**
 * AutoBook Studio - Interactive Interior Imposition Canvas Preview (Tab 1)
 * Renders Front & Back sides of selected sheet with accurate proportions,
 * glue margin (orange), safe area (green), and cut line guides.
 * Scaling applies consistently across ALL pages (both PDF and simulated preview).
 */
import React, { useEffect, useRef, useState } from 'react';
import { InteriorSettings } from '../types';
import { MM_TO_PT } from '../utils/constants';
import { resolveInteriorSideOffsets } from '../utils/pdfHelpers';
import { ZoomIn, ZoomOut, RotateCcw, Eye, EyeOff, Layers } from 'lucide-react';

interface Props {
  settings: InteriorSettings;
  totalPages: number;
  pdfDocProxy: any | null; // PDF.js PDFDocumentProxy
}

interface PreparedSlot {
  slotX: number;
  srcIdx: number;
  isOdd: boolean;
  isBlank: boolean;
  safeBoxX: number;
  safeBoxY: number;
  safeBoxW: number;
  safeBoxH: number;
  glueRibbonX: number;
  glueRibbonW: number;
  offCanvas: HTMLCanvasElement | null;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  scalePct: number;
}

export const InteriorPreviewCanvas: React.FC<Props> = ({
  settings,
  totalPages,
  pdfDocProxy,
}) => {
  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [currentSheet, setCurrentSheet] = useState<number>(0);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const paddedTotal = totalPages > 0 ? Math.ceil(totalPages / 4) * 4 : 16;
  const numSheets = paddedTotal / 4;
  const halfStack = numSheets * 2;
  const displayTotalPages = totalPages > 0 ? totalPages : 16;

  // Ensure currentSheet is within bounds
  useEffect(() => {
    if (currentSheet >= numSheets) {
      setCurrentSheet(Math.max(0, numSheets - 1));
    }
  }, [numSheets, currentSheet]);

  // Determine slot indices for current sheet and side
  // Front: Left = s * 2, Right = half_stack + s * 2
  // Back: Left = half_stack + s * 2 + 1, Right = s * 2 + 1
  const leftIdx =
    activeSide === 'front'
      ? currentSheet * 2
      : halfStack + currentSheet * 2 + 1;
  const rightIdx =
    activeSide === 'front'
      ? halfStack + currentSheet * 2
      : currentSheet * 2 + 1;

  const leftPageNum = leftIdx + 1;
  const rightPageNum = rightIdx + 1;

  const leftIsOdd = leftPageNum % 2 === 1;
  const rightIsOdd = rightPageNum % 2 === 1;

  // Render canvas atomically so both slots always reflect the exact same global scale
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isCancelled = false;

    const paperW = settings.paperWidthMm;
    const paperH = settings.paperHeightMm;
    const halfW = paperW / 2;

    const dpr = window.devicePixelRatio || 1;
    const baseWidthPx = 1000;
    const pxPerMm = baseWidthPx / paperW;
    const canvasWPx = baseWidthPx;
    const canvasHPx = paperH * pxPerMm;

    const toPx = (mm: number) => mm * pxPerMm;
    const scalePct = settings.manualScalePercent || 100;
    const scaleMult = scalePct / 100;

    // Shared glue-anchored placement math (matches pdfHelpers.ts 1:1)
    const computePlacement = (
      origWPx: number,
      origHPx: number,
      safeBoxX: number,
      safeBoxY: number,
      safeBoxW: number,
      safeBoxH: number,
      glueRibbonX: number,
      isOdd: boolean
    ) => {
      const autoScale = Math.min(safeBoxW / origWPx, safeBoxH / origHPx);
      const baseScale = settings.scaleMode === 'original' ? 1.0 : autoScale;
      const contentScale = baseScale * scaleMult;

      const drawW = origWPx * contentScale;
      const drawH = origHPx * contentScale;
      const sideOffsets = resolveInteriorSideOffsets(settings, activeSide);
      const userOffX = toPx(sideOffsets.offsetXmm);
      const userOffY = toPx(sideOffsets.offsetYmm);

      let drawX: number;
      if (isOdd) {
        // Halaman Ganjil: Area Lem di KIRI.
        // Saat teks diperbesar melewati area aman, sisi kiri terkunci di batas lem
        // sehingga pembesaran hanya mengarah ke KANAN, ATAS, dan BAWAH.
        if (drawW > safeBoxW) {
          drawX = safeBoxX + userOffX;
        } else {
          drawX = safeBoxX + (safeBoxW - drawW) / 2 + userOffX;
        }
      } else {
        // Halaman Genap: Area Lem di KANAN (glueRibbonX).
        // Saat teks diperbesar melewati area aman, sisi kanan terkunci di batas lem
        // sehingga pembesaran hanya mengarah ke KIRI, ATAS, dan BAWAH.
        if (drawW > safeBoxW) {
          drawX = glueRibbonX - drawW + userOffX;
        } else {
          drawX = safeBoxX + (safeBoxW - drawW) / 2 + userOffX;
        }
      }

      const drawY = safeBoxY + (safeBoxH - drawH) / 2 - userOffY;
      return { drawX, drawY, drawW, drawH };
    };

    const prepareSlot = async (
      slotX: number,
      srcIdx: number,
      isOdd: boolean
    ): Promise<PreparedSlot> => {
      const isBlank = totalPages > 0 && srcIdx >= totalPages;

      const safeW = settings.safeWidthMm;
      const safeH = settings.safeHeightMm;
      const innerM = settings.innerMarginMm;
      const outerM = settings.outerMarginMm;
      const topBotM = settings.topBotMarginMm;

      const safeBoxY = toPx(topBotM);
      const safeBoxH = toPx(safeH);
      const safeBoxW = toPx(safeW);
      const glueRibbonW = toPx(innerM);

      let safeBoxX: number;
      let glueRibbonX: number;

      if (isOdd) {
        glueRibbonX = toPx(slotX);
        safeBoxX = toPx(slotX + innerM);
      } else {
        safeBoxX = toPx(slotX + outerM);
        glueRibbonX = toPx(slotX + halfW - innerM);
      }

      let offCanvas: HTMLCanvasElement | null = null;
      let origWPx = safeBoxW;
      let origHPx = safeBoxH;

      if (pdfDocProxy && !isBlank && srcIdx < totalPages) {
        try {
          const pdfPage = await pdfDocProxy.getPage(srcIdx + 1);
          if (!isCancelled) {
            const vp = pdfPage.getViewport({ scale: 1 });
            // PDF.js returns points (1 pt = 1 / 2.83465 mm)
            origWPx = (vp.width / MM_TO_PT) * pxPerMm;
            origHPx = (vp.height / MM_TO_PT) * pxPerMm;

            const renderScale = 2;
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = Math.max(1, Math.round(vp.width * renderScale));
            tempCanvas.height = Math.max(1, Math.round(vp.height * renderScale));
            const offCtx = tempCanvas.getContext('2d');
            if (offCtx) {
              await pdfPage.render({
                canvasContext: offCtx,
                viewport: pdfPage.getViewport({ scale: renderScale }),
              }).promise;
              if (!isCancelled) {
                offCanvas = tempCanvas;
              }
            }
          }
        } catch (err) {
          console.warn('Gagal merender halaman preview:', err);
        }
      }

      const placement = computePlacement(
        origWPx,
        origHPx,
        safeBoxX,
        safeBoxY,
        safeBoxW,
        safeBoxH,
        glueRibbonX,
        isOdd
      );

      return {
        slotX,
        srcIdx,
        isOdd,
        isBlank,
        safeBoxX,
        safeBoxY,
        safeBoxW,
        safeBoxH,
        glueRibbonX,
        glueRibbonW,
        offCanvas,
        ...placement,
        scalePct,
      };
    };

    const drawSimulatedPage = (slot: PreparedSlot) => {
      const { drawX, drawY, drawW, drawH, srcIdx, isOdd } = slot;

      // Page content frame (scales identically to real PDF content)
      ctx.save();
      ctx.fillStyle = '#FAF9FF';
      ctx.fillRect(drawX, drawY, drawW, drawH);
      ctx.strokeStyle = 'rgba(124, 93, 242, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(drawX, drawY, drawW, drawH);

      // Clip interior text gently inside simulated content box
      ctx.beginPath();
      ctx.rect(drawX, drawY, drawW, drawH);
      ctx.clip();

      const s = drawW / Math.max(1, slot.safeBoxW);
      const cx = drawX + drawW / 2;
      const topPad = drawH * 0.14;

      // Simulated book running header
      ctx.fillStyle = '#9CA3AF';
      ctx.font = `${Math.max(8, 10 * s)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('JUDUL BUKU • BAB CONTOH', cx, drawY + topPad * 0.65);

      // Simulated main title
      ctx.fillStyle = '#111827';
      ctx.font = `bold ${Math.max(11, 20 * s)}px Inter, sans-serif`;
      ctx.fillText(`Halaman ${srcIdx + 1}`, cx, drawY + topPad + 16 * s);

      ctx.fillStyle = '#5B46C6';
      ctx.font = `600 ${Math.max(8, 11.5 * s)}px Inter, sans-serif`;
      ctx.fillText(
        isOdd ? 'Ganjil • Lem KIRI • Melebar ke Kanan' : 'Genap • Lem KANAN • Melebar ke Kiri',
        cx,
        drawY + topPad + 36 * s
      );

      ctx.fillStyle = '#6B7280';
      ctx.font = `${Math.max(8, 10.5 * s)}px Inter, sans-serif`;
      ctx.fillText(
        `Skala aktif: ${slot.scalePct}% (semua halaman)`,
        cx,
        drawY + topPad + 54 * s
      );

      // Simulated paragraph lines that visibly enlarge/shrink with slider
      const lineStartY = drawY + topPad + 78 * s;
      const lineX = drawX + drawW * 0.08;
      const lineMaxW = drawW * 0.84;
      const lineH = Math.max(3, 6.5 * s);
      const lineGap = Math.max(7, 14 * s);

      for (let l = 0; l < 11; l++) {
        const y = lineStartY + l * lineGap;
        if (y + lineH > drawY + drawH - 22 * s) break;
        ctx.fillStyle = l === 5 ? 'rgba(124, 93, 242, 0.25)' : '#E5E7EB';
        const wFactor = l === 4 || l === 10 ? 0.62 : l === 7 ? 0.78 : 1;
        ctx.fillRect(lineX, y, lineMaxW * wFactor, lineH);
      }

      // Simulated folio page number at bottom
      ctx.fillStyle = '#374151';
      ctx.font = `bold ${Math.max(8, 11 * s)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`— ${srcIdx + 1} —`, cx, drawY + drawH - Math.max(8, 14 * s));

      ctx.restore();
    };

    const drawGuidesForSlot = (slot: PreparedSlot) => {
      const {
        safeBoxX,
        safeBoxY,
        safeBoxW,
        safeBoxH,
        glueRibbonX,
        glueRibbonW,
        drawX,
        drawW,
        isOdd,
        isBlank,
      } = slot;

      // Orange translucent band for Inner Gutter (Area Lem)
      ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
      ctx.fillRect(glueRibbonX, 0, glueRibbonW, canvasHPx);

      ctx.strokeStyle = 'rgba(234, 88, 12, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(glueRibbonX, 0, glueRibbonW, canvasHPx);

      ctx.save();
      ctx.translate(glueRibbonX + glueRibbonW / 2, canvasHPx / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#C2410C';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`AREA LEM (${settings.innerMarginMm} mm)`, 0, 4);
      ctx.restore();

      // Green translucent box for Safe Area
      ctx.fillStyle = 'rgba(34, 197, 94, 0.07)';
      ctx.fillRect(safeBoxX, safeBoxY, safeBoxW, safeBoxH);

      ctx.strokeStyle = 'rgba(22, 163, 74, 0.65)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(safeBoxX, safeBoxY, safeBoxW, safeBoxH);
      ctx.setLineDash([]);

      ctx.fillStyle = '#15803D';
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `Area Aman: ${settings.safeWidthMm} x ${settings.safeHeightMm} mm`,
        safeBoxX + 6,
        safeBoxY + 14
      );

      // Expansion arrow badge when scaled > 100% (shows direction away from glue)
      if (!isBlank && drawW > safeBoxW + 1) {
        const overflowPx = drawW - safeBoxW;
        const overflowMm = (overflowPx / pxPerMm).toFixed(1);
        ctx.save();
        ctx.fillStyle = 'rgba(124, 93, 242, 0.9)';
        ctx.strokeStyle = 'rgba(124, 93, 242, 0.9)';
        ctx.lineWidth = 2;
        const arrowY = safeBoxY + safeBoxH - 18;
        if (isOdd) {
          const ax1 = safeBoxX + safeBoxW;
          const ax2 = Math.min(toPx(slot.slotX + halfW) - 4, drawX + drawW);
          ctx.beginPath();
          ctx.moveTo(ax1, arrowY);
          ctx.lineTo(ax2, arrowY);
          ctx.stroke();
          ctx.font = 'bold 10px Inter, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(`+${overflowMm} mm ke kanan →`, ax2 - 2, arrowY - 6);
        } else {
          const ax1 = safeBoxX;
          const ax2 = Math.max(toPx(slot.slotX) + 4, drawX);
          ctx.beginPath();
          ctx.moveTo(ax1, arrowY);
          ctx.lineTo(ax2, arrowY);
          ctx.stroke();
          ctx.font = 'bold 10px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`← +${overflowMm} mm ke kiri`, ax2 + 2, arrowY - 6);
        }
        ctx.restore();
      }
    };

    (async () => {
      const [leftSlot, rightSlot] = await Promise.all([
        prepareSlot(0, leftIdx, leftIsOdd),
        prepareSlot(halfW, rightIdx, rightIsOdd),
      ]);

      if (isCancelled) return;

      // Resize and paint everything atomically in one synchronous frame
      canvas.width = Math.round(canvasWPx * dpr);
      canvas.height = Math.round(canvasHPx * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Paper background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasWPx, canvasHPx);
      ctx.strokeStyle = '#DDD6FE';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, canvasWPx, canvasHPx);

      // 2. Both slots content
      [leftSlot, rightSlot].forEach((slot) => {
        if (slot.offCanvas) {
          ctx.drawImage(
            slot.offCanvas,
            slot.drawX,
            slot.drawY,
            slot.drawW,
            slot.drawH
          );
        } else if (slot.isBlank) {
          ctx.fillStyle = '#F9FAFB';
          ctx.fillRect(toPx(slot.slotX) + 2, 2, toPx(halfW) - 4, canvasHPx - 4);
          ctx.fillStyle = '#9CA3AF';
          ctx.font = '14px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            'Halaman Kosong (Pelengkap Kuras)',
            toPx(slot.slotX + halfW / 2),
            canvasHPx / 2
          );
        } else {
          drawSimulatedPage(slot);
        }
      });

      // 3. Guides overlay (on top of content so area lem & safe box are always legible)
      if (showGuides) {
        drawGuidesForSlot(leftSlot);
        drawGuidesForSlot(rightSlot);
      }

      // 4. Middle Cut Line Guide
      const cutX = toPx(halfW);
      if (settings.cutGuideType === 'line') {
        ctx.strokeStyle = settings.cutGuideColor || '#E6E6E6';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cutX, 0);
        ctx.lineTo(cutX, canvasHPx);
        ctx.stroke();
      } else if (settings.cutGuideType === 'dashed') {
        ctx.strokeStyle = '#9CA3AF';
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cutX, 0);
        ctx.lineTo(cutX, canvasHPx);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (settings.cutGuideType === 'marks') {
        ctx.strokeStyle = '#4B5563';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cutX, 0);
        ctx.lineTo(cutX, toPx(10));
        ctx.moveTo(cutX, canvasHPx - toPx(10));
        ctx.lineTo(cutX, canvasHPx);
        ctx.stroke();
      }

      if (showGuides) {
        ctx.fillStyle = '#6B7280';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GARIS POTONG TENGAH', cutX, 22);
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [
    settings,
    totalPages,
    pdfDocProxy,
    activeSide,
    currentSheet,
    showGuides,
    leftIdx,
    rightIdx,
    leftIsOdd,
    rightIsOdd,
  ]);

  return (
    <div className="flex flex-col gap-3">
      {/* Top Preview Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#F7F5FE] rounded-2xl border border-[#ECE7FC]">
        {/* Side Selector (Front / Back) */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#ECE7FC] shadow-xs">
          <button
            type="button"
            onClick={() => setActiveSide('front')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeSide === 'front'
                ? 'bg-[#10131B] text-white shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Sisi Depan (Front)
          </button>
          <button
            type="button"
            onClick={() => setActiveSide('back')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeSide === 'back'
                ? 'bg-[#10131B] text-white shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Sisi Belakang (Back)
          </button>
        </div>

        {/* Sheet Pager */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-600 font-medium">Lembar:</span>
          <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-[#ECE7FC] shadow-xs">
            <button
              type="button"
              disabled={currentSheet <= 0}
              onClick={() => setCurrentSheet((s) => Math.max(0, s - 1))}
              className="px-2 py-0.5 text-neutral-700 hover:bg-[#F2EEFD] rounded disabled:opacity-30 disabled:pointer-events-none font-bold"
            >
              ‹
            </button>
            <span className="tabular-nums font-semibold px-1 text-neutral-900">
              {currentSheet + 1} / {numSheets}
            </span>
            <button
              type="button"
              disabled={currentSheet >= numSheets - 1}
              onClick={() => setCurrentSheet((s) => Math.min(numSheets - 1, s + 1))}
              className="px-2 py-0.5 text-neutral-700 hover:bg-[#F2EEFD] rounded disabled:opacity-30 disabled:pointer-events-none font-bold"
            >
              ›
            </button>
          </div>
        </div>

        {/* View toggles & Zoom */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGuides(!showGuides)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
              showGuides
                ? 'bg-purple-100/80 text-purple-900 border-purple-300'
                : 'bg-white text-neutral-700 border-[#ECE7FC] hover:bg-neutral-50'
            }`}
            title="Sembunyikan/Tampilkan panduan visual area lem dan kotak area aman"
          >
            {showGuides ? (
              <Eye className="w-3.5 h-3.5 text-purple-600" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-neutral-500" />
            )}
            <span>{showGuides ? 'Panduan Aktif' : 'Panduan Nonaktif'}</span>
          </button>

          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#ECE7FC]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))))}
              className="p-1 text-neutral-600 hover:text-neutral-900 hover:bg-[#F2EEFD] rounded-lg"
              title="Perkecil"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] tabular-nums px-1 text-neutral-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
              className="p-1 text-neutral-600 hover:text-neutral-900 hover:bg-[#F2EEFD] rounded-lg"
              title="Perbesar"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="p-1 text-neutral-600 hover:text-neutral-900 hover:bg-[#F2EEFD] rounded-lg"
              title="Reset Zoom"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Global Scaling Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#F2EEFD]/80 border border-[#E5DEFA] rounded-xl text-xs">
        <div className="flex items-center gap-2 text-[#4B37B3] font-semibold">
          <Layers className="w-3.5 h-3.5 text-[#7C5DF2]" />
          <span>
            Skala <span className="tabular-nums">{settings.manualScalePercent}%</span> aktif di{' '}
            <span className="underline decoration-[#7C5DF2]/50">
              SEMUA {displayTotalPages} halaman
            </span>
            {settings.scaleMode === 'original' ? ' (Ukuran Asli 1:1)' : ' (Auto-Fit Area Aman)'}
          </span>
        </div>
        <span className="text-[11px] text-[#6B5B9E] tabular-nums">
          {(() => {
            const eff = resolveInteriorSideOffsets(settings, activeSide);
            const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
            return `Geser ${activeSide === 'front' ? 'Depan' : 'Belakang'}: X ${fmt(eff.offsetXmm)} mm · Y ${fmt(eff.offsetYmm)} mm`;
          })()}
        </span>
      </div>

      {/* Main Canvas Container */}
      <div className="relative overflow-auto p-5 bg-[#F2EEFD]/60 rounded-3xl border border-[#E5DEFA] flex items-center justify-center min-h-[380px] max-h-[560px] shadow-inner">
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 0.15s ease-out',
          }}
          className="shadow-xl rounded-sm bg-white"
        >
          <canvas
            ref={canvasRef}
            className="block max-w-full h-auto cursor-default"
            style={{ width: '720px', height: 'auto' }}
          />
        </div>
      </div>

      {/* Sheet Summary & Visual Indicator Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="p-3 bg-[#FAF9FF] rounded-2xl border border-[#ECE7FC]">
          <div className="font-semibold text-neutral-900 mb-0.5">
            Belahan Kiri ({activeSide === 'front' ? 'Front Slot 1' : 'Back Slot 1'}):
          </div>
          <div className="text-neutral-600 flex items-center gap-1.5">
            <span className="tabular-nums font-semibold text-neutral-900">Hal #{leftPageNum}</span>
            <span className="text-neutral-300">·</span>
            <span className={leftIsOdd ? 'text-amber-700 font-medium' : 'text-[#6A4CE5] font-medium'}>
              {leftIsOdd
                ? `Ganjil (Lem KIRI ${settings.innerMarginMm} mm)`
                : `Genap (Lem KANAN ${settings.innerMarginMm} mm)`}
            </span>
          </div>
        </div>

        <div className="p-3 bg-[#FAF9FF] rounded-2xl border border-[#ECE7FC]">
          <div className="font-semibold text-neutral-900 mb-0.5">
            Belahan Kanan ({activeSide === 'front' ? 'Front Slot 2' : 'Back Slot 2'}):
          </div>
          <div className="text-neutral-600 flex items-center gap-1.5">
            <span className="tabular-nums font-semibold text-neutral-900">Hal #{rightPageNum}</span>
            <span className="text-neutral-300">·</span>
            <span className={rightIsOdd ? 'text-amber-700 font-medium' : 'text-[#6A4CE5] font-medium'}>
              {rightIsOdd
                ? `Ganjil (Lem KIRI ${settings.innerMarginMm} mm)`
                : `Genap (Lem KANAN ${settings.innerMarginMm} mm)`}
            </span>
          </div>
        </div>
      </div>

      {/* Note about guides */}
      <p className="text-[11px] text-neutral-500 italic">
        * Kotak hijau area aman ({settings.safeWidthMm} × {settings.safeHeightMm} mm) dan pita oranye area lem ({settings.innerMarginMm} mm) hanya tampil di pratinjau dan tidak ikut tercetak pada file PDF. Coba pindah lembar ({currentSheet + 1}/{numSheets}) untuk memastikan semua halaman ikut terskala.
      </p>
    </div>
  );
};

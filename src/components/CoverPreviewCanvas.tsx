/**
 * AutoBook Studio - Interactive Cover Canvas Studio (Tab 2)
 * Full-featured Canva/CorelDRAW-style canvas supporting:
 * - Multi-select (Shift+Click & Marquee drag-box)
 * - Group dragging of cover sides, spine, and extra elements
 * - Smart snap alignment guides
 * - 4-corner resize handles + rotation handle
 * - Cached image rendering (flicker-free dragging)
 * - Rulers (cm), Grid (5mm/10mm), Crop & Fold marks, Safe Area guides
 * - Shapes (rect, rounded, ellipse, line), rich multiline Text, Barcode ISBN, Images
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CoverSettings, CoverCanvasElement, PreviewColorMode } from '../types';
import { computeCoverCropClusters } from '../utils/pdfHelpers';
import { ELEMENT_FONT_OPTIONS } from '../utils/constants';
import { Lock } from 'lucide-react';

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export interface ItemRect {
  id: string;
  xMm: number; // bottom-left X
  yMm: number; // bottom-left Y
  wMm: number;
  hMm: number;
  kind: 'cover_front' | 'cover_back' | 'cover_spine' | 'extra';
  locked: boolean;
  visible: boolean;
}

interface SnapLine {
  axis: 'x' | 'y';
  mm: number;
  label?: string;
}

interface Props {
  settings: CoverSettings;
  onSettingsChange: (settings: CoverSettings) => void;
  frontPreviewUrl?: string | null;
  backPreviewUrl?: string | null;
  spinePreviewUrl?: string | null;
  fullSpreadPreviewUrl?: string | null;
  extraElements: CoverCanvasElement[];
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onUpdateElement: (id: string, updates: Partial<CoverCanvasElement>) => void;
  onUpdateElementsBatch: (updates: Array<{ id: string; changes: Partial<CoverCanvasElement> }>) => void;
  onBeforeMutate: () => void;
  showGuides: boolean;
  showGrid: boolean;
  showRulers: boolean;
  snapEnabled: boolean;
  zoom: number;
  colorMode?: PreviewColorMode;
  activeTool?: string;
  autoSelectMode?: 'layer' | 'group';
  bgImageUrl?: string | null;
  onEyedropperPick?: (hex: string) => void;
  onZoomChange?: (z: number) => void;
  onCursorMove?: (coords: { xMm: number; yMm: number } | null) => void;
  canvasExportRef?: React.MutableRefObject<HTMLCanvasElement | null>;
}

interface DragState {
  mode: 'none' | 'move' | 'resize' | 'rotate' | 'marquee' | 'pan';
  startPxX: number;
  startPxY: number;
  currentPxX: number;
  currentPxY: number;
  startClientX?: number;
  startClientY?: number;
  startScrollLeft?: number;
  startScrollTop?: number;
  historyCommitted: boolean;
  corner?: ResizeCorner;
  targetId?: string;
  centerMmX?: number;
  centerMmY?: number;
  initialAngleRad?: number;
  initialRotationDeg?: number;
  initialRects: Record<
    string,
    {
      xMm: number;
      yMm: number;
      wMm: number;
      hMm: number;
      offsetXmm?: number;
      offsetYmm?: number;
      keepAspectRatio?: boolean;
    }
  >;
  shiftAtStart?: boolean;
  additiveIds?: string[];
}

function getCssFont(el: CoverCanvasElement, fontSizePx: number): string {
  const opt = ELEMENT_FONT_OPTIONS.find((f) => f.value === (el.fontFamily || 'inter'));
  const family = opt ? opt.cssFamily : '"Inter", system-ui, -apple-system, sans-serif';
  const style = el.fontItalic ? 'italic' : 'normal';
  const weight = el.fontBold ? '700' : '400';
  return `${style} ${weight} ${fontSizePx}px ${family}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export const CoverPreviewCanvas: React.FC<Props> = ({
  settings,
  onSettingsChange,
  frontPreviewUrl,
  backPreviewUrl,
  spinePreviewUrl,
  fullSpreadPreviewUrl,
  extraElements,
  selectedIds,
  onSelectIds,
  onUpdateElement,
  onUpdateElementsBatch,
  onBeforeMutate,
  showGuides,
  showGrid,
  showRulers,
  snapEnabled,
  zoom,
  colorMode = 'normal',
  activeTool = 'move',
  autoSelectMode = 'group',
  bgImageUrl = null,
  onEyedropperPick,
  onZoomChange,
  onCursorMove,
  canvasExportRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (canvasExportRef) {
      canvasExportRef.current = canvasRef.current;
    }
  });
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [imgTick, setImgTick] = useState(0);
  const [snapLines, setSnapLines] = useState<SnapLine[]>([]);
  const [marqueeBox, setMarqueeBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [hoverCursor, setHoverCursor] = useState<string>('default');

  const dragRef = useRef<DragState>({
    mode: 'none',
    startPxX: 0,
    startPxY: 0,
    currentPxX: 0,
    currentPxY: 0,
    historyCommitted: false,
    initialRects: {},
  });

  // Dimensions in mm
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

  // Canvas pixel scale
  const baseWidthPx = 1100;
  const pxPerMm = baseWidthPx / paperW;
  const canvasWPx = baseWidthPx;
  const canvasHPx = paperH * pxPerMm;

  const toPx = useCallback((mm: number) => mm * pxPerMm, [pxPerMm]);
  const toMm = useCallback((px: number) => px / pxPerMm, [pxPerMm]);

  // Cached image loader (triggers clean redraw once loaded)
  const getCachedImage = useCallback((url?: string | null): HTMLImageElement | null => {
    if (!url) return null;
    const cached = imgCacheRef.current.get(url);
    if (cached) {
      return cached.complete && cached.naturalWidth > 0 ? cached : null;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setImgTick((t) => t + 1);
    };
    img.src = url;
    imgCacheRef.current.set(url, img);
    return img.complete && img.naturalWidth > 0 ? img : null;
  }, []);

  // All interactive items with bounding boxes (mm, bottom-left origin)
  const getAllItems = useCallback((): ItemRect[] => {
    const list: ItemRect[] = [
      {
        id: 'cover_back',
        xMm: backX,
        yMm: backY,
        wMm: backW,
        hMm: backH,
        kind: 'cover_back',
        locked: !!settings.backCoverLocked,
        visible: settings.backCoverVisible !== false,
      },
      {
        id: 'cover_spine',
        xMm: spineX,
        yMm: spineY,
        wMm: spineW,
        hMm: coverH,
        kind: 'cover_spine',
        locked: !!settings.spineLocked,
        visible: settings.spineVisible !== false,
      },
      {
        id: 'cover_front',
        xMm: frontX,
        yMm: frontY,
        wMm: frontW,
        hMm: frontH,
        kind: 'cover_front',
        locked: !!settings.frontCoverLocked,
        visible: settings.frontCoverVisible !== false,
      },
    ];
    extraElements.forEach((el) => {
      list.push({
        id: el.id,
        xMm: el.xMm,
        yMm: el.yMm,
        wMm: el.widthMm,
        hMm: el.heightMm,
        kind: 'extra',
        locked: !!el.locked,
        visible: el.visible !== false,
      });
    });
    return list;
  }, [
    backX,
    backY,
    backW,
    backH,
    spineX,
    spineY,
    spineW,
    coverH,
    frontX,
    frontY,
    frontW,
    frontH,
    settings.backCoverLocked,
    settings.backCoverVisible,
    settings.spineLocked,
    settings.spineVisible,
    settings.frontCoverLocked,
    settings.frontCoverVisible,
    extraElements,
  ]);

  // Compute combined bounding box for a set of ids
  const getSelectionBounds = useCallback(
    (ids: string[]) => {
      const items = getAllItems().filter((it) => ids.includes(it.id) && it.visible);
      if (items.length === 0) return null;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      items.forEach((it) => {
        minX = Math.min(minX, it.xMm);
        minY = Math.min(minY, it.yMm);
        maxX = Math.max(maxX, it.xMm + it.wMm);
        maxY = Math.max(maxY, it.yMm + it.hMm);
      });
      return {
        xMm: minX,
        yMm: minY,
        wMm: maxX - minX,
        hMm: maxY - minY,
        count: items.length,
      };
    },
    [getAllItems]
  );

  // Main Canvas Render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvasWPx * dpr);
    canvas.height = Math.round(canvasHPx * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Paper / Canvas Background Layer (solid, gradient, transparent, or image)
    ctx.clearRect(0, 0, canvasWPx, canvasHPx);
    const bgVisible = settings.paperBgVisible !== false;
    const bgMode = settings.paperBgMode || 'solid';
    const bgColor1 = settings.paperBgColor || '#FFFFFF';
    const bgColor2 = settings.paperBgColor2 || '#CBD5E1';

    let isDarkBg = false;
    if (bgVisible && bgMode !== 'transparent') {
      const cleanHex = bgColor1.replace('#', '');
      const fullHex = cleanHex.length === 3 ? cleanHex.split('').map((c) => c + c).join('') : cleanHex.padEnd(6, 'F');
      const rVal = parseInt(fullHex.slice(0, 2), 16) || 0;
      const gVal = parseInt(fullHex.slice(2, 4), 16) || 0;
      const bVal = parseInt(fullHex.slice(4, 6), 16) || 0;
      isDarkBg = (rVal * 0.299 + gVal * 0.587 + bVal * 0.114) < 128;

      if (bgMode === 'solid') {
        ctx.fillStyle = bgColor1;
        ctx.fillRect(0, 0, canvasWPx, canvasHPx);
      } else if (bgMode === 'gradient') {
        const ang = ((settings.paperBgGradientAngle ?? 135) * Math.PI) / 180;
        const cx = canvasWPx / 2;
        const cy = canvasHPx / 2;
        const halfLen = (Math.abs(canvasWPx * Math.cos(ang)) + Math.abs(canvasHPx * Math.sin(ang))) / 2;
        const dx = Math.sin(ang) * halfLen;
        const dy = -Math.cos(ang) * halfLen;
        const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
        grad.addColorStop(0, bgColor1);
        grad.addColorStop(1, bgColor2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvasWPx, canvasHPx);
      } else if (bgMode === 'image') {
        ctx.fillStyle = bgColor1;
        ctx.fillRect(0, 0, canvasWPx, canvasHPx);
        const bgImg = getCachedImage(bgImageUrl);
        if (bgImg) {
          const scale = Math.max(canvasWPx / bgImg.naturalWidth, canvasHPx / bgImg.naturalHeight);
          const dw = bgImg.naturalWidth * scale;
          const dh = bgImg.naturalHeight * scale;
          ctx.drawImage(bgImg, (canvasWPx - dw) / 2, (canvasHPx - dh) / 2, dw, dh);
          isDarkBg = false;
        }
      }
    }

    // 2. Optional Grid (5mm minor, 10mm major)
    if (showGrid) {
      for (let gx = 0; gx <= paperW; gx += 5) {
        const px = toPx(gx);
        ctx.strokeStyle = isDarkBg
          ? (gx % 10 === 0 ? 'rgba(255, 255, 255, 0.20)' : 'rgba(255, 255, 255, 0.09)')
          : (gx % 10 === 0 ? 'rgba(124, 93, 242, 0.16)' : 'rgba(124, 93, 242, 0.07)');
        ctx.lineWidth = gx % 10 === 0 ? 0.9 : 0.6;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, canvasHPx);
        ctx.stroke();
      }
      for (let gy = 0; gy <= paperH; gy += 5) {
        const py = toPx(gy);
        ctx.strokeStyle = isDarkBg
          ? (gy % 10 === 0 ? 'rgba(255, 255, 255, 0.20)' : 'rgba(255, 255, 255, 0.09)')
          : (gy % 10 === 0 ? 'rgba(124, 93, 242, 0.16)' : 'rgba(124, 93, 242, 0.07)');
        ctx.lineWidth = gy % 10 === 0 ? 0.9 : 0.6;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(canvasWPx, py);
        ctx.stroke();
      }
    }

    // Subtle paper border
    ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.22)' : '#DDD6FE';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(0, 0, canvasWPx, canvasHPx);

    // Corner label
    ctx.fillStyle = isDarkBg ? 'rgba(241, 245, 249, 0.85)' : '#64748B';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `Kertas Cetak: ${paperW} x ${paperH} mm (${settings.paperKey})`,
      14,
      20
    );

    const cBackX = toPx(backX);
    const cBackY = toPx(paperH - backY - backH);
    const cBackW = toPx(backW);
    const cBackH = toPx(backH);

    const cSpineX = toPx(spineX);
    const cSpineY = toPx(paperH - spineY - coverH);
    const cSpineW = toPx(spineW);
    const cSpineH = toPx(coverH);

    const cFrontX = toPx(frontX);
    const cFrontY = toPx(paperH - frontY - frontH);
    const cFrontW = toPx(frontW);
    const cFrontH = toPx(frontH);

    const buildCssFilter = (st?: {
      filterBrightness?: number;
      filterContrast?: number;
      filterSaturation?: number;
      filterGrayscale?: number;
      filterSepia?: number;
      filterBlurPx?: number;
    }) => {
      if (!st) return 'none';
      const b = st.filterBrightness ?? 100;
      const c = st.filterContrast ?? 100;
      const s = st.filterSaturation ?? 100;
      const g = st.filterGrayscale ?? 0;
      const sp = st.filterSepia ?? 0;
      const bl = st.filterBlurPx ?? 0;
      if (b === 100 && c === 100 && s === 100 && g === 0 && sp === 0 && bl === 0) return 'none';
      return `brightness(${b}%) contrast(${c}%) saturate(${s}%) grayscale(${g}%) sepia(${sp}%) blur(${bl}px)`;
    };

    const withCoverStyle = (
      x: number,
      y: number,
      w: number,
      h: number,
      st: CoverSettings['frontCoverStyle'] | undefined,
      drawFn: () => void
    ) => {
      ctx.save();
      if (st) {
        ctx.globalAlpha = st.opacity ?? 1;
        if (st.blendMode && st.blendMode !== 'normal') {
          ctx.globalCompositeOperation = st.blendMode as GlobalCompositeOperation;
        }
        const cx = x + w / 2;
        const cy = y + h / 2;
        if (st.rotationDeg || st.flipX || st.flipY) {
          ctx.translate(cx, cy);
          if (st.rotationDeg) ctx.rotate((st.rotationDeg * Math.PI) / 180);
          if (st.flipX || st.flipY) ctx.scale(st.flipX ? -1 : 1, st.flipY ? -1 : 1);
          ctx.translate(-cx, -cy);
        }
        if (st.glowEnabled) {
          ctx.shadowColor = st.glowColor || '#FDE047';
          ctx.shadowBlur = toPx(st.glowBlurMm ?? 4);
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;
        } else if (st.shadowEnabled) {
          ctx.shadowColor = st.shadowColor || 'rgba(16, 19, 27, 0.35)';
          ctx.shadowBlur = toPx(st.shadowBlurMm ?? 2.5);
          ctx.shadowOffsetX = toPx(st.shadowOffsetXMm ?? 1.5);
          ctx.shadowOffsetY = toPx(st.shadowOffsetYMm ?? 1.5);
        }
        const flt = buildCssFilter(st);
        if (flt !== 'none') ctx.filter = flt;
      }
      drawFn();
      ctx.filter = 'none';
      ctx.shadowColor = 'transparent';
      if (st?.strokeEnabled && (st.strokeWidthMm ?? 1) > 0) {
        ctx.strokeStyle = st.strokeColor || '#111827';
        ctx.lineWidth = toPx(st.strokeWidthMm ?? 1);
        ctx.strokeRect(x, y, w, h);
      }
      ctx.restore();
    };

    const drawSideContent = (
      x: number,
      y: number,
      w: number,
      h: number,
      title: string,
      imgUrl?: string | null,
      side: 'back' | 'front' = 'front'
    ) => {
      const styleObj = side === 'back' ? settings.backCoverStyle : settings.frontCoverStyle;
      withCoverStyle(x, y, w, h, styleObj, () => {
        const img = getCachedImage(imgUrl);
        if (img) {
          if (settings.fitMode === 'safe_area') {
            const sxRatio = w / toPx(coverW);
            const syRatio = h / toPx(coverH);
            const sMarginY = toPx(settings.safeMarginYMm) * syRatio;
            const sW = toPx(settings.safeWidthMm) * sxRatio;
            const sH = toPx(settings.safeHeightMm) * syRatio;
            // Back cover safe area flush RIGHT to spine; Front cover safe area flush LEFT to spine
            const sBoxX = side === 'back' ? x + (w - sW) : x;
            const sBoxY = y + sMarginY;

            const scale = Math.min(sW / img.naturalWidth, sH / img.naturalHeight);
            const nw = img.naturalWidth * scale;
            const nh = img.naturalHeight * scale;
            ctx.drawImage(img, sBoxX + (sW - nw) / 2, sBoxY + (sH - nh) / 2, nw, nh);
          } else {
            ctx.drawImage(img, x, y, w, h);
          }
        } else {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, w, h);

          ctx.fillStyle = '#64748B';
          ctx.font = 'bold 14px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(title, x + w / 2, y + h / 2 - 8);

          ctx.font = '12px Inter, sans-serif';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText(`${toMm(w).toFixed(0)} × ${toMm(h).toFixed(0)} mm`, x + w / 2, y + h / 2 + 12);
        }
      });
    };

    // 3. Draw Cover Sides & Spine
    if (settings.inputMode === 'full_spread' && fullSpreadPreviewUrl) {
      if (settings.backCoverVisible !== false) {
        withCoverStyle(cBackX, cBackY, toPx(totalCoverW), toPx(coverH), settings.backCoverStyle, () => {
          const img = getCachedImage(fullSpreadPreviewUrl);
          if (img) {
            ctx.drawImage(img, cBackX, cBackY, toPx(totalCoverW), toPx(coverH));
          }
        });
      }
    } else {
      if (settings.backCoverVisible !== false) {
        drawSideContent(cBackX, cBackY, cBackW, cBackH, 'Cover Belakang', backPreviewUrl, 'back');
      }

      if (settings.spineVisible !== false) {
        withCoverStyle(cSpineX, cSpineY, cSpineW, cSpineH, settings.spineStyle, () => {
          if (settings.spineUploadMode === 'uploaded_design' && spinePreviewUrl) {
            const spineImg = getCachedImage(spinePreviewUrl);
            if (spineImg) {
              ctx.drawImage(spineImg, cSpineX, cSpineY, cSpineW, cSpineH);
            } else {
              ctx.fillStyle = '#F1F5F9';
              ctx.fillRect(cSpineX, cSpineY, cSpineW, cSpineH);
            }
          } else {
            ctx.fillStyle = settings.spineColor || '#FFFFFF';
            ctx.fillRect(cSpineX, cSpineY, cSpineW, cSpineH);
          }
        });

        if (settings.drawSpineBoundaryLines || showGuides) {
          ctx.strokeStyle = settings.drawSpineBoundaryLines ? '#64748B' : '#CBD5E1';
          ctx.lineWidth = 1;
          ctx.setLineDash(settings.drawSpineBoundaryLines ? [4, 3] : []);
          ctx.beginPath();
          ctx.moveTo(cSpineX, cSpineY);
          ctx.lineTo(cSpineX, cSpineY + cSpineH);
          ctx.moveTo(cSpineX + cSpineW, cSpineY);
          ctx.lineTo(cSpineX + cSpineW, cSpineY + cSpineH);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Spine text
        const spineText = settings.spineTitle.trim();
        if (spineText && settings.spineUploadMode === 'color_text') {
          ctx.save();
          ctx.translate(cSpineX + cSpineW / 2, cSpineY + cSpineH / 2);
          ctx.rotate(settings.spineTextRotation === '270' ? Math.PI / 2 : -Math.PI / 2);
          ctx.fillStyle = settings.spineTextColor || '#1F2937';
          const fontPx = Math.max(8, Math.min(cSpineW * 0.72, toPx(settings.spineFontSizePt * 0.352)));
          ctx.font = `bold ${fontPx}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(spineText, 0, 0);
          ctx.restore();
        }
      }

      if (settings.frontCoverVisible !== false) {
        drawSideContent(cFrontX, cFrontY, cFrontW, cFrontH, 'Cover Depan', frontPreviewUrl, 'front');
      }
    }

    // 4. Visual Guides (Safe Area flush to spine & Spine highlight)
    if (showGuides) {
      const sMarginY = toPx(settings.safeMarginYMm);
      const sW = toPx(settings.safeWidthMm);
      const sH = toPx(settings.safeHeightMm);

      const drawSafeBox = (bx: number, by: number, bw: number, bh: number, label: string) => {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.06)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = 'rgba(22, 163, 74, 0.65)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);
        ctx.fillStyle = '#15803D';
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, bx + bw / 2, by + 15);
      };

      if (settings.backCoverVisible !== false) {
        const localBackSafeW = sW * (cBackW / toPx(coverW));
        drawSafeBox(
          cBackX + (cBackW - localBackSafeW),
          cBackY + sMarginY * (cBackH / toPx(coverH)),
          localBackSafeW,
          sH * (cBackH / toPx(coverH)),
          `Area Aman Belakang (${settings.safeWidthMm}×${settings.safeHeightMm})`
        );
      }
      if (settings.frontCoverVisible !== false) {
        drawSafeBox(
          cFrontX,
          cFrontY + sMarginY * (cFrontH / toPx(coverH)),
          sW * (cFrontW / toPx(coverW)),
          sH * (cFrontH / toPx(coverH)),
          `Area Aman Depan (${settings.safeWidthMm}×${settings.safeHeightMm})`
        );
      }
      if (settings.spineVisible !== false) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.13)';
        ctx.fillRect(cSpineX, cSpineY, cSpineW, cSpineH);
        ctx.fillStyle = '#C2410C';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${spineW.toFixed(1)}mm`, cSpineX + cSpineW / 2, cSpineY + 18);
      }
    }

    // 5. Render Extra Studio Elements
    extraElements.forEach((el) => {
      if (el.visible === false) return;

      const elX = toPx(el.xMm);
      const elY = toPx(paperH - el.yMm - el.heightMm);
      const elW = toPx(el.widthMm);
      const elH = toPx(el.heightMm);
      const cx = elX + elW / 2;
      const cy = elY + elH / 2;

      ctx.save();
      ctx.globalAlpha = el.opacity ?? 1;
      if (el.blendMode && el.blendMode !== 'normal') {
        ctx.globalCompositeOperation = el.blendMode as GlobalCompositeOperation;
      }

      if (el.glowEnabled) {
        ctx.shadowColor = el.glowColor || '#FDE047';
        ctx.shadowBlur = toPx(el.glowBlurMm ?? 4);
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      } else if (el.shadowEnabled) {
        ctx.shadowColor = el.shadowColor || 'rgba(16, 19, 27, 0.35)';
        ctx.shadowBlur = toPx(el.shadowBlurMm ?? 2.5);
        ctx.shadowOffsetX = toPx(el.shadowOffsetXMm ?? 1.5);
        ctx.shadowOffsetY = toPx(el.shadowOffsetYMm ?? 1.5);
      }

      if (el.rotationDeg || el.flipX || el.flipY) {
        ctx.translate(cx, cy);
        if (el.rotationDeg) ctx.rotate((el.rotationDeg * Math.PI) / 180);
        if (el.flipX || el.flipY) ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
        ctx.translate(-cx, -cy);
      }

      if (el.type === 'image' && el.dataUrl) {
        const img = getCachedImage(el.dataUrl);
        if (img) {
          const b = el.filterBrightness ?? 100;
          const c = el.filterContrast ?? 100;
          const s = el.filterSaturation ?? 100;
          const g = el.filterGrayscale ?? 0;
          const sp = el.filterSepia ?? 0;
          const bl = el.filterBlurPx ?? 0;
          if (b !== 100 || c !== 100 || s !== 100 || g > 0 || sp > 0 || bl > 0) {
            ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) grayscale(${g}%) sepia(${sp}%) blur(${bl}px)`;
          }
          ctx.drawImage(img, elX, elY, elW, elH);
          ctx.filter = 'none';
        } else {
          ctx.fillStyle = '#F3F4F6';
          ctx.fillRect(elX, elY, elW, elH);
          ctx.strokeStyle = '#CBD5E1';
          ctx.strokeRect(elX, elY, elW, elH);
        }
      } else if (el.type === 'shape') {
        const kind = el.shapeKind || 'rect';
        const fill = el.fillColor ?? el.textColor ?? '#8E6FF5';
        const border = el.borderColor;
        const borderPx = el.borderWidthMm ? toPx(el.borderWidthMm) : 0;

        if (kind === 'line') {
          ctx.strokeStyle = border || fill;
          ctx.lineWidth = Math.max(1.5, borderPx || elH);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(elX, elY + elH / 2);
          ctx.lineTo(elX + elW, elY + elH / 2);
          ctx.stroke();
        } else if (kind === 'ellipse') {
          ctx.beginPath();
          ctx.ellipse(cx, cy, elW / 2, elH / 2, 0, 0, Math.PI * 2);
          if (fill && fill !== 'transparent') {
            ctx.fillStyle = fill;
            ctx.fill();
          }
          if (border && borderPx > 0) {
            ctx.strokeStyle = border;
            ctx.lineWidth = borderPx;
            ctx.stroke();
          }
        } else if (kind === 'rounded') {
          drawRoundedRectPath(ctx, elX, elY, elW, elH, toPx(el.cornerRadiusMm ?? 4));
          if (fill && fill !== 'transparent') {
            ctx.fillStyle = fill;
            ctx.fill();
          }
          if (border && borderPx > 0) {
            ctx.strokeStyle = border;
            ctx.lineWidth = borderPx;
            ctx.stroke();
          }
        } else {
          if (fill && fill !== 'transparent') {
            ctx.fillStyle = fill;
            ctx.fillRect(elX, elY, elW, elH);
          }
          if (border && borderPx > 0) {
            ctx.strokeStyle = border;
            ctx.lineWidth = borderPx;
            ctx.strokeRect(elX, elY, elW, elH);
          }
        }
      } else if (el.type === 'text') {
        if (el.textBgColor && el.textBgColor !== 'transparent') {
          ctx.fillStyle = el.textBgColor;
          ctx.fillRect(elX, elY, elW, elH);
        }

        const fontSizePx = Math.max(6, toPx((el.fontSizePt || 14) * 0.3527));
        const lineHeightPx = fontSizePx * 1.25;
        ctx.font = getCssFont(el, fontSizePx);
        ctx.fillStyle = el.textColor || '#111827';
        ctx.textBaseline = 'middle';

        const align = el.textAlign || 'left';
        ctx.textAlign = align;

        const lines = (el.text || '').split('\n');
        const padX = toPx(1.2);
        const tx =
          align === 'center' ? elX + elW / 2 : align === 'right' ? elX + elW - padX : elX + padX;
        const startY = elY + elH / 2 - ((lines.length - 1) * lineHeightPx) / 2;

        lines.forEach((line, idx) => {
          ctx.fillText(line, tx, startY + idx * lineHeightPx);
        });
      } else if (el.type === 'barcode') {
        const bg = el.barcodeBgColor || '#FFFFFF';
        const fg = el.barcodeFgColor || '#000000';
        ctx.fillStyle = bg;
        ctx.fillRect(elX, elY, elW, elH);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1;
        ctx.strokeRect(elX, elY, elW, elH);

        // Deterministic EAN/ISBN-style barcode bars from text
        const code = el.text || 'ISBN 978-623-0000-00-0';
        const bars = 34;
        const innerX = elX + elW * 0.08;
        const innerW = elW * 0.84;
        const barH = Math.max(6, elH * 0.64);
        const step = innerW / bars;
        ctx.fillStyle = fg;
        for (let b = 0; b < bars; b++) {
          const ch = code.charCodeAt(b % code.length);
          const isGuard = b === 0 || b === 1 || b === 16 || b === 17 || b === bars - 1 || b === bars - 2;
          const drawBar = isGuard || (ch + b * 7) % 3 !== 0;
          if (!drawBar) continue;
          const bw = Math.max(1, step * (isGuard ? 0.58 : (ch % 2 === 0 ? 0.72 : 0.42)));
          ctx.fillRect(innerX + b * step, elY + elH * 0.1, bw, isGuard ? barH + elH * 0.06 : barH);
        }

        ctx.font = `600 ${Math.max(8, Math.min(13, elH * 0.18))}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(code, cx, elY + elH - elH * 0.06);
      }

      if (el.strokeEnabled && (el.strokeWidthMm ?? 1) > 0) {
        ctx.shadowColor = 'transparent';
        ctx.filter = 'none';
        ctx.strokeStyle = el.strokeColor || '#111827';
        ctx.lineWidth = toPx(el.strokeWidthMm ?? 1);
        ctx.strokeRect(elX, elY, elW, elH);
      }

      ctx.restore();
    });

    // 6 & 7. Dynamic Crop Marks & Fold Marks (automatically follow ALL visible content & added elements)
    const { cropBoxes, foldRef } = computeCoverCropClusters(settings, extraElements);

    // Crop Marks (6 mm length, 3 mm offset)
    if (settings.showCropMarks && cropBoxes.length > 0) {
      const markLen = toPx(6);
      const markDist = toPx(3);
      ctx.strokeStyle = '#1F2937';
      ctx.lineWidth = 1;

      ctx.beginPath();
      cropBoxes.forEach((box) => {
        const lx = toPx(box.leftMm);
        const rx = toPx(box.rightMm);
        const by = toPx(paperH - box.bottomMm);
        const ty = toPx(paperH - box.topMm);

        ctx.moveTo(lx - markDist - markLen, ty);
        ctx.lineTo(lx - markDist, ty);
        ctx.moveTo(lx, ty - markDist - markLen);
        ctx.lineTo(lx, ty - markDist);

        ctx.moveTo(lx - markDist - markLen, by);
        ctx.lineTo(lx - markDist, by);
        ctx.moveTo(lx, by + markDist);
        ctx.lineTo(lx, by + markDist + markLen);

        ctx.moveTo(rx + markDist, ty);
        ctx.lineTo(rx + markDist + markLen, ty);
        ctx.moveTo(rx, ty - markDist - markLen);
        ctx.lineTo(rx, ty - markDist);

        ctx.moveTo(rx + markDist, by);
        ctx.lineTo(rx + markDist + markLen, by);
        ctx.moveTo(rx, by + markDist);
        ctx.lineTo(rx, by + markDist + markLen);
      });
      ctx.stroke();
    }

    // Fold Marks (Spine boundaries — dynamically follow spine position & cluster height)
    if (settings.showFoldMarks && foldRef.show) {
      const markLen = toPx(6);
      const markDist = toPx(3);
      ctx.strokeStyle = '#4B5563';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      const fxL = toPx(foldRef.spineLeftMm);
      const fxR = toPx(foldRef.spineRightMm);
      const ty = toPx(paperH - foldRef.topMm);
      const by = toPx(paperH - foldRef.bottomMm);
      ctx.beginPath();
      ctx.moveTo(fxL, ty - markDist - markLen);
      ctx.lineTo(fxL, ty - markDist);
      ctx.moveTo(fxL, by + markDist);
      ctx.lineTo(fxL, by + markDist + markLen);
      ctx.moveTo(fxR, ty - markDist - markLen);
      ctx.lineTo(fxR, ty - markDist);
      ctx.moveTo(fxR, by + markDist);
      ctx.lineTo(fxR, by + markDist + markLen);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 8. Smart Snap Guides (active while dragging)
    if (snapLines.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#D946EF'; // vibrant magenta snap line
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      snapLines.forEach((line) => {
        ctx.beginPath();
        if (line.axis === 'x') {
          const sx = toPx(line.mm);
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, canvasHPx);
        } else {
          const sy = toPx(paperH - line.mm);
          ctx.moveTo(0, sy);
          ctx.lineTo(canvasWPx, sy);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 9. Selection Highlights (single & multi-select!)
    const allItems = getAllItems();
    const selectedItems = allItems.filter((it) => selectedIds.includes(it.id) && it.visible);

    selectedItems.forEach((it) => {
      const bx = toPx(it.xMm);
      const by = toPx(paperH - it.yMm - it.hMm);
      const bw = toPx(it.wMm);
      const bh = toPx(it.hMm);

      ctx.save();
      ctx.strokeStyle = it.locked ? '#94A3B8' : '#7C5DF2';
      ctx.lineWidth = selectedItems.length > 1 ? 1.5 : 2;
      ctx.setLineDash(selectedItems.length > 1 ? [3, 3] : it.locked ? [4, 4] : []);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.setLineDash([]);

      // Draw handles ONLY when 1 unlocked item is selected
      if (selectedItems.length === 1 && !it.locked) {
        const hs = 9;
        const corners: Array<[number, number]> = [
          [bx, by],
          [bx + bw, by],
          [bx, by + bh],
          [bx + bw, by + bh],
        ];
        // Don't draw corner resize for spine (width controlled by spineWidthMm)
        if (it.kind !== 'cover_spine') {
          corners.forEach(([hx, hy]) => {
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = '#7C5DF2';
            ctx.lineWidth = 2;
            ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
            ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
          });
        }

        // Top Rotation handle for extra elements
        if (it.kind === 'extra') {
          const rotX = bx + bw / 2;
          const rotY = by - 22;
          ctx.beginPath();
          ctx.strokeStyle = '#7C5DF2';
          ctx.lineWidth = 1.5;
          ctx.moveTo(bx + bw / 2, by);
          ctx.lineTo(rotX, rotY);
          ctx.stroke();

          ctx.beginPath();
          ctx.fillStyle = '#FFFFFF';
          ctx.arc(rotX, rotY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Label pill
        const label =
          it.kind === 'cover_front'
            ? 'Cover Depan'
            : it.kind === 'cover_back'
              ? 'Cover Belakang'
              : it.kind === 'cover_spine'
                ? 'Punggung'
                : extraElements.find((e) => e.id === it.id)?.name || 'Elemen';
        ctx.font = 'bold 10px Inter, sans-serif';
        const tw = ctx.measureText(label).width;
        const pillW = tw + 12;
        const pillX = bx;
        const pillY = Math.max(2, by - (it.kind === 'extra' ? 42 : 20));
        ctx.fillStyle = '#7C5DF2';
        drawRoundedRectPath(ctx, pillX, pillY, pillW, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pillX + 6, pillY + 8);
      }
      ctx.restore();
    });

    // Multi-selection combined bounding box
    if (selectedItems.length > 1) {
      const bounds = getSelectionBounds(selectedIds);
      if (bounds) {
        const bx = toPx(bounds.xMm);
        const by = toPx(paperH - bounds.yMm - bounds.hMm);
        const bw = toPx(bounds.wMm);
        const bh = toPx(bounds.hMm);

        ctx.save();
        ctx.strokeStyle = '#6A4CE5';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 3, by - 3, bw + 6, bh + 6);

        const tag = `${selectedItems.length} item terpilih (seret untuk pindah bersama)`;
        ctx.font = 'bold 10.5px Inter, sans-serif';
        const tw = ctx.measureText(tag).width;
        const pillY = Math.max(4, by - 23);
        ctx.fillStyle = '#10131B';
        drawRoundedRectPath(ctx, bx - 3, pillY, tw + 14, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, bx + 4, pillY + 9);
        ctx.restore();
      }
    }

    // 10. Marquee Selection Box
    if (marqueeBox) {
      ctx.save();
      ctx.fillStyle = 'rgba(124, 93, 242, 0.14)';
      ctx.strokeStyle = '#7C5DF2';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.fillRect(marqueeBox.x, marqueeBox.y, marqueeBox.w, marqueeBox.h);
      ctx.strokeRect(marqueeBox.x, marqueeBox.y, marqueeBox.w, marqueeBox.h);
      ctx.setLineDash([]);
      ctx.restore();
    }
  }, [
    settings,
    frontPreviewUrl,
    backPreviewUrl,
    spinePreviewUrl,
    fullSpreadPreviewUrl,
    bgImageUrl,
    extraElements,
    selectedIds,
    showGuides,
    showGrid,
    snapLines,
    marqueeBox,
    imgTick,
    paperW,
    paperH,
    coverW,
    coverH,
    spineW,
    totalCoverW,
    baseStartX,
    baseStartY,
    backX,
    backY,
    backW,
    backH,
    spineX,
    spineY,
    frontX,
    frontY,
    frontW,
    frontH,
    toPx,
    toMm,
    canvasWPx,
    canvasHPx,
    getCachedImage,
    getAllItems,
    getSelectionBounds,
  ]);

  // Coordinate helper
  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { pxX: 0, pxY: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      pxX: ((e.clientX - rect.left) / rect.width) * canvasWPx,
      pxY: ((e.clientY - rect.top) / rect.height) * canvasHPx,
    };
  };

  // Hit-test resize corner / rotate handle for single selected item
  const hitTestHandles = (pxX: number, pxY: number) => {
    if (selectedIds.length !== 1) return null;
    const it = getAllItems().find((x) => x.id === selectedIds[0]);
    if (!it || !it.visible || it.locked) return null;

    const bx = toPx(it.xMm);
    const by = toPx(paperH - it.yMm - it.hMm);
    const bw = toPx(it.wMm);
    const bh = toPx(it.hMm);

    // Rotation handle (extra only)
    if (it.kind === 'extra') {
      const rotX = bx + bw / 2;
      const rotY = by - 22;
      if (Math.hypot(pxX - rotX, pxY - rotY) <= 10) {
        return { type: 'rotate' as const, item: it };
      }
    }

    // 4-corner resize handles (except spine)
    if (it.kind !== 'cover_spine') {
      const corners: Array<{ corner: ResizeCorner; hx: number; hy: number }> = [
        { corner: 'nw', hx: bx, hy: by },
        { corner: 'ne', hx: bx + bw, hy: by },
        { corner: 'sw', hx: bx, hy: by + bh },
        { corner: 'se', hx: bx + bw, hy: by + bh },
      ];
      for (const c of corners) {
        if (Math.abs(pxX - c.hx) <= 9 && Math.abs(pxY - c.hy) <= 9) {
          return { type: 'resize' as const, corner: c.corner, item: it };
        }
      }
    }
    return null;
  };

  // Hit-test topmost item at canvas pixel
  const hitTestItem = (pxX: number, pxY: number): ItemRect | null => {
    // Check extra elements top-to-bottom first
    for (let i = extraElements.length - 1; i >= 0; i--) {
      const el = extraElements[i];
      if (el.visible === false) continue;
      const bx = toPx(el.xMm);
      const by = toPx(paperH - el.yMm - el.heightMm);
      const bw = toPx(el.widthMm);
      const bh = toPx(el.heightMm);
      if (pxX >= bx && pxX <= bx + bw && pxY >= by && pxY <= by + bh) {
        return {
          id: el.id,
          xMm: el.xMm,
          yMm: el.yMm,
          wMm: el.widthMm,
          hMm: el.heightMm,
          kind: 'extra',
          locked: !!el.locked,
          visible: true,
        };
      }
    }

    // Then Front, Spine, Back
    const covers = getAllItems().filter((x) => x.kind !== 'extra' && x.visible).reverse();
    for (const c of covers) {
      const bx = toPx(c.xMm);
      const by = toPx(paperH - c.yMm - c.hMm);
      const bw = toPx(c.wMm);
      const bh = toPx(c.hMm);
      if (pxX >= bx && pxX <= bx + bw && pxY >= by && pxY <= by + bh) {
        return c;
      }
    }
    return null;
  };

  // Snapshot initial rects for selected items
  const buildInitialRects = (ids: string[]) => {
    const rects: DragState['initialRects'] = {};
    getAllItems().forEach((it) => {
      if (!ids.includes(it.id)) return;
      if (it.kind === 'cover_front') {
        rects[it.id] = {
          xMm: it.xMm,
          yMm: it.yMm,
          wMm: it.wMm,
          hMm: it.hMm,
          offsetXmm: settings.frontCoverOffsetXmm || 0,
          offsetYmm: settings.frontCoverOffsetYmm || 0,
        };
      } else if (it.kind === 'cover_back') {
        rects[it.id] = {
          xMm: it.xMm,
          yMm: it.yMm,
          wMm: it.wMm,
          hMm: it.hMm,
          offsetXmm: settings.backCoverOffsetXmm || 0,
          offsetYmm: settings.backCoverOffsetYmm || 0,
        };
      } else if (it.kind === 'cover_spine') {
        rects[it.id] = {
          xMm: it.xMm,
          yMm: it.yMm,
          wMm: it.wMm,
          hMm: it.hMm,
          offsetXmm: settings.spineOffsetXmm || 0,
          offsetYmm: settings.spineOffsetYmm || 0,
        };
      } else {
        const el = extraElements.find((e) => e.id === it.id);
        rects[it.id] = {
          xMm: it.xMm,
          yMm: it.yMm,
          wMm: it.wMm,
          hMm: it.hMm,
          keepAspectRatio: el?.keepAspectRatio,
        };
      }
    });
    return rects;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { pxX, pxY } = getCoords(e);

    // Special Photoshop Tool Modes: Hand (Pan), Zoom, Eyedropper
    if (activeTool === 'hand') {
      const vp = scrollViewportRef.current;
      if (vp) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
          mode: 'pan',
          startPxX: pxX,
          startPxY: pxY,
          currentPxX: pxX,
          currentPxY: pxY,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startScrollLeft: vp.scrollLeft,
          startScrollTop: vp.scrollTop,
          historyCommitted: false,
          initialRects: {},
        };
        setHoverCursor('grabbing');
      }
      return;
    }

    if (activeTool === 'zoom') {
      const delta = e.altKey || e.shiftKey ? -0.15 : 0.15;
      const nextZoom = Math.max(0.4, Math.min(2.0, Number((zoom + delta).toFixed(2))));
      onZoomChange?.(nextZoom);
      return;
    }

    if (activeTool === 'eyedropper') {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = window.devicePixelRatio || 1;
        const sx = Math.max(0, Math.min(canvas.width - 1, Math.round(pxX * dpr)));
        const sy = Math.max(0, Math.min(canvas.height - 1, Math.round(pxY * dpr)));
        try {
          const data = ctx.getImageData(sx, sy, 1, 1).data;
          if (data[3] === 0) {
            onEyedropperPick?.('#FFFFFF');
          } else {
            const hex =
              '#' +
              [data[0], data[1], data[2]]
                .map((v) => v.toString(16).padStart(2, '0'))
                .join('')
                .toUpperCase();
            onEyedropperPick?.(hex);
          }
        } catch {
          // ignore tainted canvas security errors if any
        }
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    // 1. Check handles first
    const handleHit = hitTestHandles(pxX, pxY);
    if (handleHit) {
      if (handleHit.type === 'rotate') {
        const el = extraElements.find((x) => x.id === handleHit.item.id);
        const cx = toPx(handleHit.item.xMm + handleHit.item.wMm / 2);
        const cy = toPx(paperH - handleHit.item.yMm - handleHit.item.hMm / 2);
        dragRef.current = {
          mode: 'rotate',
          startPxX: pxX,
          startPxY: pxY,
          currentPxX: pxX,
          currentPxY: pxY,
          historyCommitted: false,
          targetId: handleHit.item.id,
          centerMmX: cx,
          centerMmY: cy,
          initialAngleRad: Math.atan2(pxY - cy, pxX - cx),
          initialRotationDeg: el?.rotationDeg || 0,
          initialRects: {},
        };
        return;
      }

      if (handleHit.type === 'resize') {
        dragRef.current = {
          mode: 'resize',
          startPxX: pxX,
          startPxY: pxY,
          currentPxX: pxX,
          currentPxY: pxY,
          historyCommitted: false,
          corner: handleHit.corner,
          targetId: handleHit.item.id,
          initialRects: buildInitialRects([handleHit.item.id]),
          shiftAtStart: e.shiftKey,
        };
        return;
      }
    }

    // 2. Check items (respecting Options Bar Auto-Select: 'group' vs 'layer'!)
    const hit = hitTestItem(pxX, pxY);
    if (hit) {
      const hitExtra = extraElements.find((x) => x.id === hit.id);
      const groupMembers =
        autoSelectMode === 'group' && hitExtra?.groupId
          ? extraElements.filter((x) => x.groupId === hitExtra.groupId && x.visible !== false).map((x) => x.id)
          : [hit.id];

      let nextIds: string[];
      if (e.shiftKey) {
        const allIncluded = groupMembers.every((gid) => selectedIds.includes(gid));
        nextIds = allIncluded
          ? selectedIds.filter((id) => !groupMembers.includes(id))
          : Array.from(new Set([...selectedIds, ...groupMembers]));
        onSelectIds(nextIds);
      } else if (groupMembers.every((gid) => selectedIds.includes(gid))) {
        nextIds = selectedIds;
      } else {
        nextIds = groupMembers;
        onSelectIds(nextIds);
      }

      // Only drag unlocked items in current selection
      const movableIds = getAllItems()
        .filter((it) => nextIds.includes(it.id) && it.visible && !it.locked)
        .map((it) => it.id);

      if (movableIds.length > 0 && !hit.locked) {
        dragRef.current = {
          mode: 'move',
          startPxX: pxX,
          startPxY: pxY,
          currentPxX: pxX,
          currentPxY: pxY,
          historyCommitted: false,
          initialRects: buildInitialRects(movableIds),
        };
      }
      return;
    }

    // 3. Empty paper -> start Marquee selection
    if (!e.shiftKey) {
      onSelectIds([]);
    }
    dragRef.current = {
      mode: 'marquee',
      startPxX: pxX,
      startPxY: pxY,
      currentPxX: pxX,
      currentPxY: pxY,
      historyCommitted: false,
      initialRects: {},
      additiveIds: e.shiftKey ? [...selectedIds] : [],
    };
    setMarqueeBox({ x: pxX, y: pxY, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { pxX, pxY } = getCoords(e);
    if (onCursorMove) {
      onCursorMove({
        xMm: Math.round(toMm(pxX) * 10) / 10,
        yMm: Math.round((paperH - toMm(pxY)) * 10) / 10,
      });
    }
    const drag = dragRef.current;

    if (drag.mode === 'pan') {
      const vp = scrollViewportRef.current;
      if (vp && drag.startClientX !== undefined && drag.startClientY !== undefined) {
        vp.scrollLeft = (drag.startScrollLeft || 0) - (e.clientX - drag.startClientX);
        vp.scrollTop = (drag.startScrollTop || 0) - (e.clientY - drag.startClientY);
      }
      return;
    }

    if (drag.mode === 'none') {
      if (activeTool === 'hand') {
        setHoverCursor('grab');
        return;
      }
      if (activeTool === 'zoom') {
        setHoverCursor(e.altKey || e.shiftKey ? 'zoom-out' : 'zoom-in');
        return;
      }
      if (activeTool === 'eyedropper') {
        setHoverCursor('crosshair');
        return;
      }
      const h = hitTestHandles(pxX, pxY);
      if (h?.type === 'rotate') {
        setHoverCursor('grab');
      } else if (h?.type === 'resize') {
        setHoverCursor(h.corner === 'nw' || h.corner === 'se' ? 'nwse-resize' : 'nesw-resize');
      } else {
        const item = hitTestItem(pxX, pxY);
        setHoverCursor(item ? (item.locked ? 'not-allowed' : 'move') : 'crosshair');
      }
      return;
    }

    if (drag.mode === 'marquee') {
      const x = Math.min(drag.startPxX, pxX);
      const y = Math.min(drag.startPxY, pxY);
      const w = Math.abs(pxX - drag.startPxX);
      const h = Math.abs(pxY - drag.startPxY);
      setMarqueeBox({ x, y, w, h });
      drag.currentPxX = pxX;
      drag.currentPxY = pxY;
      return;
    }

    const dxPx = pxX - drag.startPxX;
    const dyPx = pxY - drag.startPxY;
    if (!drag.historyCommitted && Math.hypot(dxPx, dyPx) > 1.5) {
      onBeforeMutate();
      drag.historyCommitted = true;
    }

    if (drag.mode === 'move') {
      let dxMm = toMm(dxPx);
      let dyMm = -toMm(dyPx);
      const movingIds = Object.keys(drag.initialRects);

      // Compute smart snap guides against paper center, spine edges, cover edges, & unselected items
      const activeSnaps: SnapLine[] = [];
      if (snapEnabled && movingIds.length > 0 && !e.altKey) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        movingIds.forEach((id) => {
          const r = drag.initialRects[id];
          minX = Math.min(minX, r.xMm);
          minY = Math.min(minY, r.yMm);
          maxX = Math.max(maxX, r.xMm + r.wMm);
          maxY = Math.max(maxY, r.yMm + r.hMm);
        });

        const candLeft = minX + dxMm;
        const candRight = maxX + dxMm;
        const candCx = (candLeft + candRight) / 2;
        const candBottom = minY + dyMm;
        const candTop = maxY + dyMm;
        const candCy = (candBottom + candTop) / 2;

        const targetXs = [
          paperW / 2,
          baseStartX,
          baseStartX + coverW,
          baseStartX + coverW + spineW,
          baseStartX + totalCoverW,
        ];
        const targetYs = [paperH / 2, baseStartY, baseStartY + coverH];

        getAllItems().forEach((it) => {
          if (movingIds.includes(it.id) || !it.visible) return;
          targetXs.push(it.xMm, it.xMm + it.wMm, it.xMm + it.wMm / 2);
          targetYs.push(it.yMm, it.yMm + it.hMm, it.yMm + it.hMm / 2);
        });

        const thresh = 2.2; // mm
        let bestDx = Infinity;
        let snapXVal: number | null = null;
        for (const tx of targetXs) {
          for (const edge of [candLeft, candCx, candRight]) {
            const diff = tx - edge;
            if (Math.abs(diff) < thresh && Math.abs(diff) < Math.abs(bestDx)) {
              bestDx = diff;
              snapXVal = tx;
            }
          }
        }
        if (snapXVal !== null) {
          dxMm += bestDx;
          activeSnaps.push({ axis: 'x', mm: snapXVal });
        }

        let bestDy = Infinity;
        let snapYVal: number | null = null;
        for (const ty of targetYs) {
          for (const edge of [candBottom, candCy, candTop]) {
            const diff = ty - edge;
            if (Math.abs(diff) < thresh && Math.abs(diff) < Math.abs(bestDy)) {
              bestDy = diff;
              snapYVal = ty;
            }
          }
        }
        if (snapYVal !== null) {
          dyMm += bestDy;
          activeSnaps.push({ axis: 'y', mm: snapYVal });
        }
      }
      setSnapLines(activeSnaps);

      // Apply movement atomically to cover settings & extra elements
      const round = (v: number) => Math.round(v * 10) / 10;
      let nextSettings: CoverSettings | null = null;
      const extraUpdates: Array<{ id: string; changes: Partial<CoverCanvasElement> }> = [];

      movingIds.forEach((id) => {
        const init = drag.initialRects[id];
        if (id === 'cover_front') {
          nextSettings = {
            ...(nextSettings || settings),
            frontCoverOffsetXmm: round((init.offsetXmm || 0) + dxMm),
            frontCoverOffsetYmm: round((init.offsetYmm || 0) + dyMm),
          };
        } else if (id === 'cover_back') {
          nextSettings = {
            ...(nextSettings || settings),
            backCoverOffsetXmm: round((init.offsetXmm || 0) + dxMm),
            backCoverOffsetYmm: round((init.offsetYmm || 0) + dyMm),
          };
        } else if (id === 'cover_spine') {
          nextSettings = {
            ...(nextSettings || settings),
            spineOffsetXmm: round((init.offsetXmm || 0) + dxMm),
            spineOffsetYmm: round((init.offsetYmm || 0) + dyMm),
          };
        } else {
          extraUpdates.push({
            id,
            changes: {
              xMm: round(init.xMm + dxMm),
              yMm: round(init.yMm + dyMm),
            },
          });
        }
      });

      if (nextSettings) onSettingsChange(nextSettings);
      if (extraUpdates.length > 0) onUpdateElementsBatch(extraUpdates);
      return;
    }

    if (drag.mode === 'resize' && drag.targetId && drag.corner) {
      const init = drag.initialRects[drag.targetId];
      if (!init) return;
      const dxMm = toMm(dxPx);
      const dyMm = toMm(dyPx); // positive = downward in canvas
      const minSize = drag.targetId.startsWith('cover_') ? 40 : 4;

      let newX = init.xMm;
      let newY = init.yMm;
      let newW = init.wMm;
      let newH = init.hMm;

      if (drag.corner === 'se') {
        newW = Math.max(minSize, init.wMm + dxMm);
        newH = Math.max(minSize, init.hMm + dyMm);
        newY = init.yMm + (init.hMm - newH);
      } else if (drag.corner === 'ne') {
        newW = Math.max(minSize, init.wMm + dxMm);
        newH = Math.max(minSize, init.hMm - dyMm);
      } else if (drag.corner === 'sw') {
        newW = Math.max(minSize, init.wMm - dxMm);
        newX = init.xMm + (init.wMm - newW);
        newH = Math.max(minSize, init.hMm + dyMm);
        newY = init.yMm + (init.hMm - newH);
      } else if (drag.corner === 'nw') {
        newW = Math.max(minSize, init.wMm - dxMm);
        newX = init.xMm + (init.wMm - newW);
        newH = Math.max(minSize, init.hMm - dyMm);
      }

      if (init.keepAspectRatio || e.shiftKey) {
        const aspect = init.wMm / Math.max(1, init.hMm);
        const targetH = newW / aspect;
        if (drag.corner === 'sw' || drag.corner === 'se') {
          newY = init.yMm + (init.hMm - targetH);
        }
        newH = Math.max(minSize, targetH);
      }

      const r = (v: number) => Math.round(v * 10) / 10;
      if (drag.targetId === 'cover_front') {
        onSettingsChange({
          ...settings,
          frontCoverCustomWMm: r(newW),
          frontCoverCustomHMm: r(newH),
          frontCoverOffsetXmm: r((init.offsetXmm || 0) + (newX - init.xMm)),
          frontCoverOffsetYmm: r((init.offsetYmm || 0) + (newY - init.yMm)),
        });
      } else if (drag.targetId === 'cover_back') {
        onSettingsChange({
          ...settings,
          backCoverCustomWMm: r(newW),
          backCoverCustomHMm: r(newH),
          backCoverOffsetXmm: r((init.offsetXmm || 0) + (newX - init.xMm)),
          backCoverOffsetYmm: r((init.offsetYmm || 0) + (newY - init.yMm)),
        });
      } else {
        onUpdateElement(drag.targetId, {
          xMm: r(newX),
          yMm: r(newY),
          widthMm: r(newW),
          heightMm: r(newH),
        });
      }
      return;
    }

    if (drag.mode === 'rotate' && drag.targetId && drag.centerMmX !== undefined && drag.centerMmY !== undefined) {
      const curAngle = Math.atan2(pxY - drag.centerMmY, pxX - drag.centerMmX);
      const deltaDeg = ((curAngle - (drag.initialAngleRad || 0)) * 180) / Math.PI;
      let nextDeg = Math.round(((drag.initialRotationDeg || 0) + deltaDeg) % 360);
      if (nextDeg < 0) nextDeg += 360;
      if (e.shiftKey) {
        nextDeg = Math.round(nextDeg / 15) * 15;
      } else {
        for (const snapDeg of [0, 45, 90, 135, 180, 225, 270, 315, 360]) {
          if (Math.abs(nextDeg - snapDeg) <= 4) {
            nextDeg = snapDeg % 360;
            break;
          }
        }
      }
      onUpdateElement(drag.targetId, { rotationDeg: nextDeg });
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;

    if (drag.mode === 'marquee') {
      const x = Math.min(drag.startPxX, drag.currentPxX);
      const y = Math.min(drag.startPxY, drag.currentPxY);
      const w = Math.abs(drag.currentPxX - drag.startPxX);
      const h = Math.abs(drag.currentPxY - drag.startPxY);

      if (w > 4 || h > 4) {
        const hitIds: string[] = [];
        getAllItems().forEach((it) => {
          if (!it.visible || it.locked) return;
          const bx = toPx(it.xMm);
          const by = toPx(paperH - it.yMm - it.hMm);
          const bw = toPx(it.wMm);
          const bh = toPx(it.hMm);
          const intersects = !(bx + bw < x || bx > x + w || by + bh < y || by > y + h);
          if (intersects) hitIds.push(it.id);
        });
        const merged = Array.from(new Set([...(drag.additiveIds || []), ...hitIds]));
        onSelectIds(merged);
      }
      setMarqueeBox(null);
    }

    setSnapLines([]);
    if (drag.mode === 'pan') setHoverCursor('grab');
    dragRef.current = {
      mode: 'none',
      startPxX: 0,
      startPxY: 0,
      currentPxX: 0,
      currentPxY: 0,
      historyCommitted: false,
      initialRects: {},
    };
  };

  // Ruler tick arrays (every 10mm = 1cm)
  const xTicks = Array.from({ length: Math.floor(paperW / 10) + 1 }, (_, i) => i * 10);
  const yTicks = Array.from({ length: Math.floor(paperH / 10) + 1 }, (_, i) => i * 10);

  const selectedLocked =
    selectedIds.length === 1 &&
    getAllItems().some((it) => it.id === selectedIds[0] && it.locked);

  const isCheckerboardBg =
    settings.paperBgVisible === false || settings.paperBgMode === 'transparent';

  return (
    <div className="relative flex-1 min-h-0 flex flex-col bg-[#282828] overflow-hidden select-none">
      {/* Main Interactive Pasteboard Viewport */}
      <div
        ref={scrollViewportRef}
        className="relative flex-1 min-h-0 overflow-auto ps-scroll p-6 flex items-center justify-center bg-[#282828]"
      >
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 0.12s ease-out',
          }}
          className="relative shrink-0"
        >
          {/* Optional Top & Left cm Rulers (Photoshop CS6 dark gray #383838) */}
          {showRulers && (
            <>
              {/* Ruler corner square */}
              <div className="absolute left-0 top-0 w-5 h-5 bg-[#383838] border-r border-b border-[#222222] flex items-center justify-center text-[7px] text-[#9A9A9A] tabular-nums">
                cm
              </div>
              {/* Top horizontal ruler */}
              <div
                className="relative h-5 ml-5 bg-[#383838] border-b border-[#222222] overflow-hidden text-[8.5px] font-normal tabular-nums text-[#BDBDBD]"
                style={{ width: '760px' }}
              >
                {xTicks.map((mm) => (
                  <div
                    key={mm}
                    style={{ left: `${(mm / paperW) * 100}%` }}
                    className="absolute bottom-0 flex flex-col items-start"
                  >
                    {mm % 20 === 0 && (
                      <span className="pl-0.5 leading-none mb-0.5 text-[#C8C8C8]">{mm / 10}</span>
                    )}
                    <div
                      className={
                        mm % 50 === 0
                          ? 'w-px h-2 bg-[#CFCFCF]'
                          : 'w-px h-1 bg-[#7A7A7A]'
                      }
                    />
                  </div>
                ))}
              </div>
              {/* Left vertical ruler */}
              <div
                className="absolute left-0 top-5 bottom-0 w-5 bg-[#383838] border-r border-[#222222] overflow-hidden text-[8.5px] font-normal tabular-nums text-[#BDBDBD]"
              >
                {yTicks.map((mm) => (
                  <div
                    key={mm}
                    style={{ top: `${(mm / paperH) * 100}%` }}
                    className="absolute right-0 flex items-center"
                  >
                    {mm % 50 === 0 && (
                      <span className="pr-0.5 leading-none text-[#C8C8C8]">{mm / 10}</span>
                    )}
                    <div
                      className={
                        mm % 50 === 0
                          ? 'h-px w-2 bg-[#CFCFCF]'
                          : 'h-px w-1 bg-[#7A7A7A]'
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Crisp A3+ Artboard Sheet with Photoshop Drop Shadow & Optional Transparency Checkerboard */}
          <div
            className={`${showRulers ? 'ml-5' : ''} ${
              isCheckerboardBg ? '' : 'bg-white'
            } shadow-[0_14px_42px_rgba(0,0,0,0.68)] ring-1 ring-black/40 overflow-hidden`}
            style={
              isCheckerboardBg
                ? {
                    backgroundColor: '#FFFFFF',
                    backgroundImage:
                      'linear-gradient(45deg, #D4D4D8 25%, transparent 25%), linear-gradient(-45deg, #D4D4D8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #D4D4D8 75%), linear-gradient(-45deg, transparent 75%, #D4D4D8 75%)',
                    backgroundSize: '18px 18px',
                    backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
                  }
                : undefined
            }
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={() => onCursorMove?.(null)}
              style={{
                width: '760px',
                height: 'auto',
                cursor: hoverCursor,
                filter:
                  colorMode === 'grayscale'
                    ? 'grayscale(100%)'
                    : colorMode === 'print_contrast'
                      ? 'contrast(120%) saturate(92%)'
                      : 'none',
              }}
              className="block max-w-full h-auto touch-none"
            />
          </div>
        </div>

        {/* Locked Layer Hint */}
        {selectedLocked && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#1F1F1F]/95 border border-[#5A5A5A] text-[#EAEAEA] text-[10.5px] font-medium px-3 py-1 rounded-[2px] shadow-lg flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-[#7BC4FF]" />
            <span>Layer ini terkunci. Buka kunci di panel Layers untuk menggeser.</span>
          </div>
        )}
      </div>
    </div>
  );
};

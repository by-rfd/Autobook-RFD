/**
 * AutoBook Studio - Photoshop CS6-style Color & Swatches Panel
 * Interactive HSV gradient picker, Hue rainbow slider, RGB/Hex readouts,
 * Foreground/Background swatch sync, and print-ready color swatches.
 */
import React, { useEffect, useRef, useState } from 'react';

interface ColorPanelProps {
  mode: 'color' | 'swatches';
  fgColor: string;
  bgColor: string;
  onFgColorChange: (hex: string) => void;
  onBgColorChange: (hex: string) => void;
  onSwapColors: () => void;
  onResetColors: () => void;
  hasTarget: boolean;
  targetType?: 'text' | 'shape' | 'barcode' | 'spine' | 'shadow' | 'other';
  onApplyToTarget?: (hex: string, slot: 'fill' | 'stroke' | 'text' | 'bg') => void;
  onApplyToPaperBg?: (hex: string) => void;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return {
    r: Number.isFinite(n) ? (n >> 16) & 255 : 0,
    g: Number.isFinite(n) ? (n >> 8) & 255 : 0,
    b: Number.isFinite(n) ? n & 255 : 0,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (h < 60) [rn, gn, bn] = [c, x, 0];
  else if (h < 120) [rn, gn, bn] = [x, c, 0];
  else if (h < 180) [rn, gn, bn] = [0, c, x];
  else if (h < 240) [rn, gn, bn] = [0, x, c];
  else if (h < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

const PRINT_SWATCHES = [
  '#000000', '#1F2937', '#374151', '#6B7280', '#9CA3AF', '#D1D5DB', '#E5E7EB', '#F3F4F6', '#FFFFFF',
  '#7F1D1D', '#B91C1C', '#DC2626', '#EF4444', '#F87171', '#FCA5A5', '#FEE2E2', '#991B1B', '#450A0A',
  '#7C2D12', '#C2410C', '#EA580C', '#F97316', '#FB923C', '#FDBA74', '#FFEDD5', '#D97706', '#F59E0B',
  '#713F12', '#A16207', '#CA8A04', '#EAB308', '#FACC15', '#FDE047', '#FEF9C3', '#FBBF24', '#FDE68A',
  '#14532D', '#15803D', '#16A34A', '#22C55E', '#4ADE80', '#86EFAC', '#DCFCE7', '#059669', '#10B981',
  '#134E4A', '#0F766E', '#0D9488', '#14B8A6', '#2DD4BF', '#5EEAD4', '#CCFBF1', '#0891B2', '#06B6D4',
  '#1E3A8A', '#1D4ED8', '#2563EB', '#3B82F6', '#60A5FA', '#93C5FD', '#DBEAFE', '#0284C7', '#0EA5E9',
  '#312E81', '#4338CA', '#4F46E5', '#6366F1', '#7C5DF2', '#8B5CF6', '#C4B5FD', '#EDE9FE', '#5B21B6',
  '#701A75', '#A21CAF', '#C026D3', '#D946EF', '#EC4899', '#F472B6', '#FBCFE8', '#BE123C', '#E11D48',
  '#3E2723', '#5D4037', '#795548', '#8D6E63', '#A1887F', '#D7CCC8', '#EFEBE9', '#1B263B', '#415A77',
];

export const PhotoshopColorPanel: React.FC<ColorPanelProps> = ({
  mode,
  fgColor,
  bgColor,
  onFgColorChange,
  onBgColorChange,
  onSwapColors,
  onResetColors,
  hasTarget,
  targetType,
  onApplyToTarget,
  onApplyToPaperBg,
}) => {
  const [activeSlot, setActiveSlot] = useState<'fg' | 'bg'>('fg');
  const currentHex = activeSlot === 'fg' ? fgColor : bgColor;
  const setCurrentHex = activeSlot === 'fg' ? onFgColorChange : onBgColorChange;

  const rgb = hexToRgb(currentHex);
  const [hsv, setHsv] = useState(() => rgbToHsv(rgb.r, rgb.g, rgb.b));
  const [hexDraft, setHexDraft] = useState(currentHex.toUpperCase());

  useEffect(() => {
    setHexDraft(currentHex.toUpperCase());
    const nextRgb = hexToRgb(currentHex);
    const nextHsv = rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b);
    setHsv((prev) => ({
      h: nextHsv.s === 0 ? prev.h : nextHsv.h,
      s: nextHsv.s,
      v: nextHsv.v,
    }));
  }, [currentHex]);

  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<'none' | 'sv' | 'hue'>('none');

  const pickSv = (clientX: number, clientY: number) => {
    const el = svBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const next = { ...hsv, s, v };
    setHsv(next);
    const c = hsvToRgb(next.h, next.s, next.v);
    setCurrentHex(rgbToHex(c.r, c.g, c.b));
  };

  const pickHue = (clientY: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const h = Math.max(0, Math.min(359.9, ((clientY - rect.top) / rect.height) * 360));
    const next = { ...hsv, h };
    setHsv(next);
    const c = hsvToRgb(next.h, next.s, next.v);
    setCurrentHex(rgbToHex(c.r, c.g, c.b));
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (draggingRef.current === 'sv') pickSv(e.clientX, e.clientY);
      if (draggingRef.current === 'hue') pickHue(e.clientY);
    };
    const onUp = () => {
      draggingRef.current = 'none';
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  const hueBase = hsvToRgb(hsv.h, 1, 1);
  const hueCss = `rgb(${hueBase.r}, ${hueBase.g}, ${hueBase.b})`;

  return (
    <div className="p-2.5 space-y-2.5 text-[11px] text-[#DCDCDC]">
      {mode === 'color' ? (
        <>
          <div className="flex gap-2 items-start">
            {/* Overlapping FG / BG Swatches (Photoshop CS6 signature) */}
            <div className="flex flex-col items-center gap-1.5 shrink-0 pt-0.5">
              <div className="relative w-10 h-10">
                <button
                  type="button"
                  onClick={() => setActiveSlot('bg')}
                  title="Warna Latar (Background)"
                  className={`absolute bottom-0 right-0 w-6 h-6 border ${
                    activeSlot === 'bg' ? 'border-white ring-1 ring-[#68B2F8]' : 'border-[#252525]'
                  }`}
                  style={{ backgroundColor: bgColor }}
                />
                <button
                  type="button"
                  onClick={() => setActiveSlot('fg')}
                  title="Warna Depan (Foreground)"
                  className={`absolute top-0 left-0 w-6 h-6 border shadow-sm ${
                    activeSlot === 'fg' ? 'border-white ring-1 ring-[#68B2F8]' : 'border-[#252525]'
                  }`}
                  style={{ backgroundColor: fgColor }}
                />
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onResetColors}
                  title="Reset Hitam/Putih"
                  className="px-1 py-0.5 rounded bg-[#424242] hover:bg-[#5E5E5E] border border-[#2C2C2C] text-[9px] text-[#D4D4D4]"
                >
                  D
                </button>
                <button
                  type="button"
                  onClick={onSwapColors}
                  title="Tukar Warna"
                  className="px-1 py-0.5 rounded bg-[#424242] hover:bg-[#5E5E5E] border border-[#2C2C2C] text-[9px] text-[#D4D4D4]"
                >
                  ⇄
                </button>
              </div>
            </div>

            {/* 2D Saturation / Brightness Square */}
            <div
              ref={svBoxRef}
              onPointerDown={(e) => {
                draggingRef.current = 'sv';
                pickSv(e.clientX, e.clientY);
              }}
              className="relative flex-1 h-[108px] border border-[#262626] cursor-crosshair select-none overflow-hidden"
              style={{
                background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueCss})`,
              }}
            >
              <div
                className="w-2.5 h-2.5 rounded-full border-2 border-white shadow-[0_0_0_1px_#000] pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${hsv.s * 100}%`,
                  top: `${(1 - hsv.v) * 100}%`,
                }}
              />
            </div>

            {/* Vertical Rainbow Hue Slider */}
            <div
              ref={hueRef}
              onPointerDown={(e) => {
                draggingRef.current = 'hue';
                pickHue(e.clientY);
              }}
              className="relative w-3.5 h-[108px] border border-[#262626] cursor-ns-resize select-none shrink-0"
              style={{
                background:
                  'linear-gradient(to bottom, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
              }}
            >
              <div
                className="absolute -left-0.5 -right-0.5 h-1 border border-white shadow-[0_0_0_1px_#000] pointer-events-none -translate-y-1/2"
                style={{ top: `${(hsv.h / 360) * 100}%` }}
              />
            </div>
          </div>

          {/* Hex & RGB Inputs */}
          <div className="grid grid-cols-4 gap-1 tabular-nums text-[10px]">
            <label className="col-span-2 flex items-center gap-1 bg-[#383838] border border-[#2B2B2B] px-1.5 py-0.5 rounded-sm">
              <span className="text-[#9E9E9E]">#</span>
              <input
                type="text"
                value={hexDraft.replace('#', '')}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                  setHexDraft('#' + val);
                  if (val.length === 6) setCurrentHex('#' + val.toUpperCase());
                }}
                className="w-full bg-transparent text-[#ECECEC] focus:outline-hidden uppercase"
              />
            </label>
            <span className="flex items-center justify-center bg-[#383838] border border-[#2B2B2B] rounded-sm text-[#CFCFCF]">
              R {rgb.r}
            </span>
            <span className="flex items-center justify-center bg-[#383838] border border-[#2B2B2B] rounded-sm text-[#CFCFCF]">
              G {rgb.g}
            </span>
          </div>
        </>
      ) : (
        /* Swatches Grid */
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] text-[#B8B8B8]">
            <span>Palet Warna Cetak</span>
            <span className="tabular-nums text-[#E6E6E6]">{currentHex}</span>
          </div>
          <div className="grid grid-cols-9 gap-[2px] p-1 bg-[#383838] border border-[#2B2B2B]">
            {PRINT_SWATCHES.map((hex, i) => (
              <button
                key={`${hex}_${i}`}
                type="button"
                title={hex}
                onClick={() => setCurrentHex(hex)}
                className={`w-full aspect-square border hover:scale-110 transition-transform ${
                  currentHex.toUpperCase() === hex.toUpperCase()
                    ? 'border-white z-10'
                    : 'border-[#252525]'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Quick Apply to Active Layer or Canvas Background */}
      {((hasTarget && onApplyToTarget) || onApplyToPaperBg) && (
        <div className="pt-1.5 border-t border-[#3F3F3F] space-y-1">
          {hasTarget && onApplyToTarget && (
            <div className="flex flex-wrap gap-1">
              {targetType === 'text' && (
                <>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'text')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Terapkan Teks
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'bg')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Latar Teks
                  </button>
                </>
              )}
              {targetType === 'shape' && (
                <>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'fill')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Isi Shape
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'stroke')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Garis Tepi
                  </button>
                </>
              )}
              {targetType === 'barcode' && (
                <>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'fill')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Warna Garis
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'bg')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Latar Barcode
                  </button>
                </>
              )}
              {targetType === 'spine' && (
                <>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'bg')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Latar Punggung
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyToTarget(currentHex, 'text')}
                    className="flex-1 py-1 px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] rounded-sm text-[10px] font-medium"
                  >
                    Teks Punggung
                  </button>
                </>
              )}
            </div>
          )}
          {onApplyToPaperBg && (
            <button
              type="button"
              onClick={() => onApplyToPaperBg(currentHex)}
              className="w-full py-1 px-2 bg-[#3A6EA5] hover:bg-[#4980BD] border border-[#22456B] text-white rounded-sm text-[10px] font-medium transition-colors"
            >
              Terapkan ke Latar Kanvas ({currentHex})
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * AutoBook Studio - Photoshop CS6-style Layer Style (fx) Dialog
 * Supports Drop Shadow, Outer Glow, Stroke, Color Adjustments/Filters,
 * and Blending Mode / Opacity on both extra elements and built-in cover layers.
 */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, SunMedium, Square, Palette, RotateCcw } from 'lucide-react';
import { BlendModeKind, CoverLayerStyle } from '../types';
import { FilterPresetKey } from './StudioMenuBar';

interface LayerStyleModalProps {
  isOpen: boolean;
  layerName: string;
  layerTypeLabel: string;
  style: CoverLayerStyle;
  onChange: (patch: Partial<CoverLayerStyle>) => void;
  onApplyFilterPreset: (preset: FilterPresetKey) => void;
  onResetAll: () => void;
  onClose: () => void;
}

type StyleTab = 'blending' | 'shadow' | 'glow' | 'stroke' | 'filter';

const FILTER_PRESETS: Array<{ key: FilterPresetKey; label: string }> = [
  { key: 'auto_contrast', label: 'Auto Kontras' },
  { key: 'bw', label: 'Hitam Putih' },
  { key: 'sepia', label: 'Sepia' },
  { key: 'bright', label: 'Cerah +15%' },
  { key: 'vivid', label: 'Vivid' },
  { key: 'blur_soft', label: 'Blur 2px' },
  { key: 'reset', label: 'Reset Filter' },
];

export const LayerStyleModal: React.FC<LayerStyleModalProps> = ({
  isOpen,
  layerName,
  layerTypeLabel,
  style,
  onChange,
  onApplyFilterPreset,
  onResetAll,
  onClose,
}) => {
  const [tab, setTab] = useState<StyleTab>('shadow');

  if (!isOpen) return null;

  const navItems: Array<{
    id: StyleTab;
    label: string;
    enabled?: boolean;
    toggle?: () => void;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'blending', label: 'Blending Options', icon: Palette },
    {
      id: 'shadow',
      label: 'Drop Shadow',
      enabled: !!style.shadowEnabled,
      toggle: () => onChange({ shadowEnabled: !style.shadowEnabled }),
      icon: Sparkles,
    },
    {
      id: 'glow',
      label: 'Outer Glow',
      enabled: !!style.glowEnabled,
      toggle: () => onChange({ glowEnabled: !style.glowEnabled }),
      icon: SunMedium,
    },
    {
      id: 'stroke',
      label: 'Stroke (Garis Tepi)',
      enabled: !!style.strokeEnabled,
      toggle: () => onChange({ strokeEnabled: !style.strokeEnabled }),
      icon: Square,
    },
    {
      id: 'filter',
      label: 'Filter & Warna',
      enabled:
        (style.filterBrightness ?? 100) !== 100 ||
        (style.filterContrast ?? 100) !== 100 ||
        (style.filterSaturation ?? 100) !== 100 ||
        (style.filterGrayscale ?? 0) > 0 ||
        (style.filterSepia ?? 0) > 0 ||
        (style.filterBlurPx ?? 0) > 0,
      icon: Palette,
    },
  ];

  const inputCls =
    'bg-[#383838] border border-[#262626] rounded-[2px] px-1.5 py-1 text-[11px] text-[#EDEDED] tabular-nums focus:outline-hidden focus:border-[#68B2F8]';

  return createPortal(
    <div
      className="fixed inset-0 z-[270] bg-black/55 flex items-center justify-center p-4 select-none"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-[540px] bg-[#464646] border border-[#222222] shadow-[0_20px_50px_rgba(0,0,0,0.75)] text-[#E6E6E6] overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="h-[34px] px-3 bg-[#3A3A3A] border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-0.5 bg-[#3A6EA5] text-white text-[10px] italic font-bold rounded-[2px]">
              fx
            </span>
            <span className="text-[11.5px] font-semibold truncate">
              Layer Style — {layerName}
            </span>
            <span className="text-[9.5px] text-[#B8B8B8] bg-[#2F2F2F] px-1.5 py-0.5 rounded-[2px] shrink-0">
              {layerTypeLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-[#5E5E5E] text-[#CFCFCF] rounded-[2px]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Style List + Right Controls */}
        <div className="grid grid-cols-12 min-h-[300px]">
          <div className="col-span-5 bg-[#3E3E3E] border-r border-[#2B2B2B] p-1.5 space-y-0.5">
            <div className="px-2 py-1 text-[9.5px] uppercase tracking-wider text-[#A8A8A8]">
              Styles
            </div>
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-[2px] text-[11px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#3A6EA5] text-white'
                      : 'text-[#DCDCDC] hover:bg-[#4F4F4F]'
                  }`}
                >
                  {item.toggle ? (
                    <input
                      type="checkbox"
                      checked={!!item.enabled}
                      onChange={(e) => {
                        e.stopPropagation();
                        item.toggle?.();
                        setTab(item.id);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="accent-[#68B2F8] w-3 h-3 cursor-pointer"
                    />
                  ) : (
                    <span className="w-3 h-3 flex items-center justify-center">
                      {item.enabled ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#68B2F8]" />
                      ) : null}
                    </span>
                  )}
                  <span className="truncate flex-1">{item.label}</span>
                </div>
              );
            })}
          </div>

          <div className="col-span-7 p-3.5 space-y-3 text-[11px]">
            {tab === 'blending' && (
              <div className="space-y-3">
                <div className="text-[11px] font-semibold text-white border-b border-[#555555] pb-1">
                  General Blending
                </div>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#C8C8C8]">Blend Mode</span>
                  <select
                    value={style.blendMode || 'normal'}
                    onChange={(e) => onChange({ blendMode: e.target.value as BlendModeKind })}
                    className={`w-full cursor-pointer ${inputCls}`}
                  >
                    <option value="normal">Normal</option>
                    <option value="multiply">Multiply</option>
                    <option value="screen">Screen</option>
                    <option value="overlay">Overlay</option>
                    <option value="darken">Darken</option>
                    <option value="lighten">Lighten</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#C8C8C8]">
                    <span>Opacity</span>
                    <span className="tabular-nums text-white font-medium">
                      {Math.round((style.opacity ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.01}
                    value={style.opacity ?? 1}
                    onChange={(e) => onChange({ opacity: Number(e.target.value) })}
                    className="w-full ps-slider"
                  />
                </label>
              </div>
            )}

            {tab === 'shadow' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#555555] pb-1">
                  <span className="font-semibold text-white">Drop Shadow</span>
                  <label className="flex items-center gap-1.5 text-[10px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!style.shadowEnabled}
                      onChange={(e) => onChange({ shadowEnabled: e.target.checked })}
                      className="accent-[#68B2F8]"
                    />
                    <span>Aktif</span>
                  </label>
                </div>
                <label className="flex items-center justify-between bg-[#3A3A3A] px-2 py-1.5 border border-[#2B2B2B] rounded-[2px]">
                  <span className="text-[10.5px]">Warna Bayangan</span>
                  <input
                    type="color"
                    value={style.shadowColor?.startsWith('#') ? style.shadowColor : '#10131B'}
                    onChange={(e) => onChange({ shadowEnabled: true, shadowColor: e.target.value })}
                    className="w-7 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[10px] text-[#C8C8C8]">
                    <span>Blur (mm)</span>
                    <span className="tabular-nums">{(style.shadowBlurMm ?? 2.5).toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={0.5}
                    value={style.shadowBlurMm ?? 2.5}
                    onChange={(e) => onChange({ shadowEnabled: true, shadowBlurMm: Number(e.target.value) })}
                    className="w-full ps-slider mt-1"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <div className="flex justify-between text-[10px] text-[#C8C8C8]">
                      <span>Jarak X</span>
                      <span className="tabular-nums">{(style.shadowOffsetXMm ?? 1.5).toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={-10}
                      max={10}
                      step={0.5}
                      value={style.shadowOffsetXMm ?? 1.5}
                      onChange={(e) => onChange({ shadowEnabled: true, shadowOffsetXMm: Number(e.target.value) })}
                      className="w-full ps-slider mt-1"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-[10px] text-[#C8C8C8]">
                      <span>Jarak Y</span>
                      <span className="tabular-nums">{(style.shadowOffsetYMm ?? 1.5).toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={-10}
                      max={10}
                      step={0.5}
                      value={style.shadowOffsetYMm ?? 1.5}
                      onChange={(e) => onChange({ shadowEnabled: true, shadowOffsetYMm: Number(e.target.value) })}
                      className="w-full ps-slider mt-1"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 'glow' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#555555] pb-1">
                  <span className="font-semibold text-white">Outer Glow (Cahaya Luar)</span>
                  <label className="flex items-center gap-1.5 text-[10px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!style.glowEnabled}
                      onChange={(e) => onChange({ glowEnabled: e.target.checked })}
                      className="accent-[#68B2F8]"
                    />
                    <span>Aktif</span>
                  </label>
                </div>
                <label className="flex items-center justify-between bg-[#3A3A3A] px-2 py-1.5 border border-[#2B2B2B] rounded-[2px]">
                  <span className="text-[10.5px]">Warna Glow</span>
                  <input
                    type="color"
                    value={style.glowColor || '#FDE047'}
                    onChange={(e) => onChange({ glowEnabled: true, glowColor: e.target.value })}
                    className="w-7 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[10px] text-[#C8C8C8]">
                    <span>Ukuran Sebaran (mm)</span>
                    <span className="tabular-nums">{(style.glowBlurMm ?? 4).toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={15}
                    step={0.5}
                    value={style.glowBlurMm ?? 4}
                    onChange={(e) => onChange({ glowEnabled: true, glowBlurMm: Number(e.target.value) })}
                    className="w-full ps-slider mt-1"
                  />
                </label>
              </div>
            )}

            {tab === 'stroke' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#555555] pb-1">
                  <span className="font-semibold text-white">Stroke (Garis Tepi)</span>
                  <label className="flex items-center gap-1.5 text-[10px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!style.strokeEnabled}
                      onChange={(e) => onChange({ strokeEnabled: e.target.checked })}
                      className="accent-[#68B2F8]"
                    />
                    <span>Aktif</span>
                  </label>
                </div>
                <label className="flex items-center justify-between bg-[#3A3A3A] px-2 py-1.5 border border-[#2B2B2B] rounded-[2px]">
                  <span className="text-[10.5px]">Warna Garis</span>
                  <input
                    type="color"
                    value={style.strokeColor || '#111827'}
                    onChange={(e) => onChange({ strokeEnabled: true, strokeColor: e.target.value })}
                    className="w-7 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[10px] text-[#C8C8C8]">
                    <span>Tebal Garis (mm)</span>
                    <span className="tabular-nums">{(style.strokeWidthMm ?? 1).toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={8}
                    step={0.2}
                    value={style.strokeWidthMm ?? 1}
                    onChange={(e) => onChange({ strokeEnabled: true, strokeWidthMm: Number(e.target.value) })}
                    className="w-full ps-slider mt-1"
                  />
                </label>
              </div>
            )}

            {tab === 'filter' && (
              <div className="space-y-2">
                <div className="font-semibold text-white border-b border-[#555555] pb-1">
                  Preset & Filter Warna
                </div>
                <div className="flex flex-wrap gap-1">
                  {FILTER_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => onApplyFilterPreset(p.key)}
                      className="px-2 py-0.5 bg-[#3A3A3A] hover:bg-[#3A6EA5] border border-[#272727] rounded-[2px] text-[10px] text-[#EAEAEA] transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5 pt-1">
                  {[
                    { key: 'filterBrightness', label: 'Kecerahan', min: 20, max: 200, def: 100, unit: '%' },
                    { key: 'filterContrast', label: 'Kontras', min: 20, max: 200, def: 100, unit: '%' },
                    { key: 'filterSaturation', label: 'Saturasi', min: 0, max: 200, def: 100, unit: '%' },
                    { key: 'filterGrayscale', label: 'Grayscale', min: 0, max: 100, def: 0, unit: '%' },
                    { key: 'filterSepia', label: 'Sepia', min: 0, max: 100, def: 0, unit: '%' },
                    { key: 'filterBlurPx', label: 'Blur Halus', min: 0, max: 12, def: 0, unit: 'px' },
                  ].map((s) => {
                    const val = (style as Record<string, number | undefined>)[s.key] ?? s.def;
                    return (
                      <label key={s.key} className="block">
                        <div className="flex justify-between text-[9.5px] text-[#C8C8C8]">
                          <span>{s.label}</span>
                          <span className="tabular-nums text-white">{val}{s.unit}</span>
                        </div>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          step={s.key === 'filterBlurPx' ? 0.5 : 1}
                          value={val}
                          onChange={(e) => onChange({ [s.key]: Number(e.target.value) })}
                          className="w-full ps-slider"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-3 py-2 bg-[#3A3A3A] border-t border-[#262626] flex items-center justify-between">
          <button
            type="button"
            onClick={onResetAll}
            className="px-2.5 py-1 bg-[#4C4C4C] hover:bg-[#5E5E5E] border border-[#2A2A2A] rounded-[2px] text-[10.5px] text-[#EAEAEA] flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Semua FX</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1 bg-[#3A6EA5] hover:bg-[#4980BD] border border-[#22456B] rounded-[2px] text-[11px] font-semibold text-white"
          >
            OK / Selesai
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

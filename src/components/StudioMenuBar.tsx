/**
 * AutoBook Studio - Adobe Photoshop CS6-style Application Menu Bar
 * Provides File, Edit, Gambar, Layer, Teks, Seleksi, Filter, Tampilan, Jendela, Bantuan
 * plus Workspace switcher and Keyboard Shortcuts modal.
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { PreviewColorMode } from '../types';
import {
  FileText,
  Download,
  FolderOpen,
  Save,
  Image as ImageIcon,
  Undo2,
  Redo2,
  Scissors,
  Copy,
  ClipboardPaste,
  Trash2,
  Lock,
  Unlock,
  Group,
  Ungroup,
  FlipHorizontal2,
  FlipVertical2,
  RotateCw,
  RotateCcw,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  Crosshair,
  Eye,
  Grid,
  Ruler,
  Magnet,
  Keyboard,
  RefreshCw,
  X,
  ChevronsUp,
  ChevronsDown,
  ArrowUp,
  ArrowDown,
  Palette,
  Layers,
  Check,
  Type,
  Barcode,
  Square,
  SlidersHorizontal,
  Printer,
  BookOpen,
  Maximize2,
  Minimize2,
  Circle,
  Minus,
  Sparkles,
  Upload,
  Loader2,
} from 'lucide-react';

export type WorkspacePreset = 'essentials' | 'cover_print' | 'color_grade' | 'minimal';

export type FilterPresetKey =
  | 'auto_contrast'
  | 'bw'
  | 'sepia'
  | 'bright'
  | 'vivid'
  | 'blur_soft'
  | 'reset';

interface MenuBarProps {
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  hasExtraSelection: boolean;
  hasImageSelection: boolean;
  hasTextSelection: boolean;
  canGroup: boolean;
  canUngroup: boolean;
  canDistribute: boolean;
  hasClipboard: boolean;
  showGuides: boolean;
  showGrid: boolean;
  showRulers: boolean;
  snapEnabled: boolean;
  colorMode: PreviewColorMode;
  zoom: number;
  workspace: WorkspacePreset;
  showPropertiesFloating: boolean;
  showRightDock: boolean;
  isFullEditor: boolean;
  isExporting?: boolean;

  // Navigation
  onSwitchToInterior?: () => void;
  onOpenGuide?: () => void;
  onWorkspaceChange: (ws: WorkspacePreset) => void;
  onTogglePropertiesFloating: () => void;
  onToggleRightDock: () => void;
  onToggleFullEditor: () => void;
  onOpenRightPanel: (section: 'color' | 'swatches' | 'upload' | 'ukuran' | 'layers' | 'elemen') => void;

  // File actions
  onNewReset: () => void;
  onImportFront: () => void;
  onImportBack: () => void;
  onImportBgImage: () => void;
  onImportImage: () => void;
  onSaveProject: () => void;
  onLoadProject: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;

  // Edit actions
  onUndo: () => void;
  onRedo: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onSelectAll: () => void;
  onSelectCoversOnly: () => void;
  onSelectExtrasOnly: () => void;
  onDeselect: () => void;
  onDelete: () => void;
  onLockAll: () => void;
  onUnlockAll: () => void;

  // Background & Size shortcuts
  onOpenBackgroundPanel: () => void;
  onOpenSizePanel: () => void;
  onResetCoverPositions: () => void;

  // Add / Layer / Type actions
  onAddText: () => void;
  onAddShapeKind: (kind: 'rect' | 'rounded' | 'ellipse' | 'line') => void;
  onAddBarcode: () => void;
  onTextFormat: (action: 'bold' | 'italic' | 'left' | 'center' | 'right' | 'size_up' | 'size_down') => void;
  onOpenTextProperties: () => void;
  onOpenFilterProperties: () => void;
  onOpenLayerStyle: () => void;
  onApplyFilterPreset: (preset: FilterPresetKey) => void;

  // Object actions
  onAlign: (mode: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom' | 'centerPaper') => void;
  onDistribute: (axis: 'h' | 'v') => void;
  onRotate: (deltaDeg: number) => void;
  onFlip: (axis: 'x' | 'y') => void;
  onGroup: () => void;
  onUngroup: () => void;
  onOrder: (dir: 'front' | 'up' | 'down' | 'back') => void;

  // View actions
  onToggleGuides: () => void;
  onToggleGrid: () => void;
  onToggleRulers: () => void;
  onToggleSnap: () => void;
  onColorModeChange: (mode: PreviewColorMode) => void;
  onSetZoom: (z: number) => void;
}

type MenuKey =
  | 'file'
  | 'edit'
  | 'gambar'
  | 'layer'
  | 'teks'
  | 'seleksi'
  | 'filter'
  | 'tampilan'
  | 'jendela'
  | 'bantuan'
  | null;

const SHORTCUTS = [
  { keys: 'V / H / Z / I', desc: 'Alat Move / Geser (Hand) / Zoom / Pipet Warna' },
  { keys: 'T / U / B / C', desc: 'Tambah Teks / Kotak / Barcode / Ukuran' },
  { keys: 'Ctrl + Z', desc: 'Undo perubahan terakhir' },
  { keys: 'Ctrl + Y / Ctrl + Shift + Z', desc: 'Redo perubahan' },
  { keys: 'Ctrl + C / X / V', desc: 'Salin / Potong / Tempel elemen' },
  { keys: 'Ctrl + D', desc: 'Duplikat elemen terpilih' },
  { keys: 'Ctrl + G / Ctrl + U', desc: 'Group / Ungroup elemen' },
  { keys: 'Ctrl + A', desc: 'Pilih semua objek aktif' },
  { keys: 'Panah / Shift + Panah', desc: 'Geser objek 1 mm / 5 mm' },
  { keys: 'Shift + Klik / Seret Kotak', desc: 'Multi-seleksi objek' },
  { keys: 'Alt + Klik (Mode Zoom)', desc: 'Zoom Out kanvas' },
  { keys: 'Delete / Backspace', desc: 'Hapus elemen tambahan' },
  { keys: 'F11 / Shift + F', desc: 'Masuk / Keluar Mode Full Editor' },
  { keys: 'Esc', desc: 'Kembali ke Move / Batalkan / Keluar Full Editor' },
];

export const StudioMenuBar: React.FC<MenuBarProps> = (props) => {
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const openMenuAt = useCallback((key: Exclude<MenuKey, null>, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const menuWidth = 248;
    const clampedLeft = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
    const maxHeight = Math.max(180, window.innerHeight - rect.bottom - 10);
    setMenuPos({ top: rect.bottom + 1, left: clampedLeft, maxHeight });
    setOpenMenu(key);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        barRef.current &&
        !barRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setOpenMenu(null);
      }
    };
    const onClose = () => setOpenMenu(null);
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onClose, true);
    };
  }, []);

  const run = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const MenuBtn = ({
    label,
    icon: Icon,
    shortcut,
    onClick,
    disabled,
    checked,
    danger,
  }: {
    label: string;
    icon: React.FC<{ className?: string }>;
    shortcut?: string;
    onClick: () => void;
    disabled?: boolean;
    checked?: boolean;
    danger?: boolean;
  }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => run(onClick)}
      className={`w-full px-2.5 py-1 text-left text-[11px] flex items-center justify-between gap-4 rounded-[2px] transition-colors ${
        disabled
          ? 'opacity-40 pointer-events-none text-[#BDBDBD]'
          : danger
            ? 'text-[#FCA5A5] hover:bg-[#7F1D1D] hover:text-white'
            : 'text-[#EAEAEA] hover:bg-[#3A6EA5] hover:text-white'
      }`}
    >
      <span className="flex items-center gap-2 font-normal">
        <Icon className="w-3.5 h-3.5 opacity-80" />
        <span>{label}</span>
      </span>
      <span className="flex items-center gap-1.5 text-[10px] text-[#B8B8B8] tabular-nums">
        {checked && <Check className="w-3 h-3 text-[#8FC5FF]" />}
        {shortcut}
      </span>
    </button>
  );

  const Divider = () => <div className="my-1 border-t border-[#555555]" />;

  const tabs: Array<{ key: Exclude<MenuKey, null>; label: string }> = [
    { key: 'file', label: 'File' },
    { key: 'edit', label: 'Edit' },
    { key: 'gambar', label: 'Gambar' },
    { key: 'layer', label: 'Layer' },
    { key: 'teks', label: 'Teks' },
    { key: 'seleksi', label: 'Seleksi' },
    { key: 'filter', label: 'Filter' },
    { key: 'tampilan', label: 'Tampilan' },
    { key: 'jendela', label: 'Jendela' },
    { key: 'bantuan', label: 'Bantuan' },
  ];

  const dropPanelClass =
    'fixed z-[9999] w-[248px] overflow-y-auto ps-scroll p-1 bg-[#3E3E3E] border border-[#222222] shadow-[0_14px_34px_rgba(0,0,0,0.72)]';

  const renderDropdownContent = () => {
    if (!openMenu || !menuPos) return null;
    return createPortal(
      <div
        ref={dropdownRef}
        style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px`, maxHeight: `${menuPos.maxHeight}px` }}
        className={dropPanelClass}
      >
        {/* FILE */}
        {openMenu === 'file' && (
          <>
            <MenuBtn label="Baru / Reset Cover A3+" icon={RefreshCw} onClick={props.onNewReset} />
            <Divider />
            <MenuBtn label="Place Cover Depan..." icon={FileText} onClick={props.onImportFront} />
            <MenuBtn label="Place Cover Belakang..." icon={FileText} onClick={props.onImportBack} />
            <MenuBtn label="Place Gambar Latar Kanvas..." icon={Palette} onClick={props.onImportBgImage} />
            <MenuBtn label="Place Gambar / Logo..." icon={ImageIcon} onClick={props.onImportImage} />
            <Divider />
            <MenuBtn label="Simpan Proyek (.json)" icon={Save} onClick={props.onSaveProject} />
            <MenuBtn label="Buka Proyek (.json)..." icon={FolderOpen} onClick={props.onLoadProject} />
            <Divider />
            <MenuBtn label="Export Preview PNG" icon={ImageIcon} onClick={props.onExportPng} />
            <MenuBtn
              label={props.isExporting ? 'Memproses PDF...' : 'Export PDF A3+ Siap Cetak'}
              icon={props.isExporting ? Loader2 : Download}
              disabled={props.isExporting}
              onClick={props.onExportPdf}
            />
            {props.onSwitchToInterior && (
              <>
                <Divider />
                <MenuBtn label="Buka Tab Isi Buku (F4)" icon={BookOpen} onClick={props.onSwitchToInterior} />
              </>
            )}
          </>
        )}

        {/* EDIT */}
        {openMenu === 'edit' && (
          <>
            <MenuBtn label="Undo" icon={Undo2} shortcut="Ctrl+Z" disabled={!props.canUndo} onClick={props.onUndo} />
            <MenuBtn label="Redo" icon={Redo2} shortcut="Ctrl+Y" disabled={!props.canRedo} onClick={props.onRedo} />
            <Divider />
            <MenuBtn label="Cut (Potong)" icon={Scissors} shortcut="Ctrl+X" onClick={props.onCut} />
            <MenuBtn label="Copy (Salin)" icon={Copy} shortcut="Ctrl+C" onClick={props.onCopy} />
            <MenuBtn label="Paste (Tempel)" icon={ClipboardPaste} shortcut="Ctrl+V" onClick={props.onPaste} />
            <MenuBtn label="Duplikat" icon={Copy} shortcut="Ctrl+D" onClick={props.onDuplicate} />
            <Divider />
            <MenuBtn label="Putar +90° (Searah Jarum)" icon={RotateCw} onClick={() => props.onRotate(90)} />
            <MenuBtn label="Putar -90° (Berlawanan)" icon={RotateCcw} onClick={() => props.onRotate(-90)} />
            <MenuBtn label="Flip Horizontal" icon={FlipHorizontal2} onClick={() => props.onFlip('x')} />
            <MenuBtn label="Flip Vertical" icon={FlipVertical2} onClick={() => props.onFlip('y')} />
            <MenuBtn label="Reset Posisi Cover & Spine" icon={RefreshCw} onClick={props.onResetCoverPositions} />
            <Divider />
            <MenuBtn label="Hapus Terpilih" icon={Trash2} shortcut="Del" onClick={props.onDelete} danger />
          </>
        )}

        {/* GAMBAR (Image) */}
        {openMenu === 'gambar' && (
          <>
            <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#9E9E9E]">
              Mode Pratinjau Warna
            </div>
            <MenuBtn label="RGB Warna Normal" icon={Palette} checked={props.colorMode === 'normal'} onClick={() => props.onColorModeChange('normal')} />
            <MenuBtn label="Grayscale (Hitam Putih)" icon={Palette} checked={props.colorMode === 'grayscale'} onClick={() => props.onColorModeChange('grayscale')} />
            <MenuBtn label="Kontras Cetak CMYK" icon={Palette} checked={props.colorMode === 'print_contrast'} onClick={() => props.onColorModeChange('print_contrast')} />
            <Divider />
            <MenuBtn label="Ganti Latar Belakang Kanvas..." icon={Palette} onClick={props.onOpenBackgroundPanel} />
            <MenuBtn label="Ukuran Kertas & Cover..." icon={Ruler} onClick={props.onOpenSizePanel} />
            <Divider />
            <MenuBtn label="Putar Objek +90°" icon={RotateCw} onClick={() => props.onRotate(90)} />
            <MenuBtn label="Putar Objek -90°" icon={RotateCcw} onClick={() => props.onRotate(-90)} />
            <MenuBtn label="Flip Horizontal" icon={FlipHorizontal2} onClick={() => props.onFlip('x')} />
            <MenuBtn label="Flip Vertical" icon={FlipVertical2} onClick={() => props.onFlip('y')} />
          </>
        )}

        {/* LAYER */}
        {openMenu === 'layer' && (
          <>
            <MenuBtn label="Layer Teks Baru" icon={Type} onClick={props.onAddText} />
            <MenuBtn label="Shape: Persegi Panjang" icon={Square} onClick={() => props.onAddShapeKind('rect')} />
            <MenuBtn label="Shape: Kotak Melengkung" icon={Square} onClick={() => props.onAddShapeKind('rounded')} />
            <MenuBtn label="Shape: Lingkaran / Elips" icon={Circle} onClick={() => props.onAddShapeKind('ellipse')} />
            <MenuBtn label="Shape: Garis Lurus" icon={Minus} onClick={() => props.onAddShapeKind('line')} />
            <MenuBtn label="Layer Barcode ISBN" icon={Barcode} onClick={props.onAddBarcode} />
            <MenuBtn label="Layer Gambar / Logo..." icon={ImageIcon} onClick={props.onImportImage} />
            <MenuBtn label="Layer Style (fx)..." icon={Sparkles} onClick={props.onOpenLayerStyle} />
            <MenuBtn label="Ganti Latar Belakang (Background)..." icon={Palette} onClick={props.onOpenBackgroundPanel} />
            <Divider />
            <MenuBtn label="Group Layer" icon={Group} shortcut="Ctrl+G" onClick={props.onGroup} />
            <MenuBtn label="Ungroup Layer" icon={Ungroup} shortcut="Ctrl+U" onClick={props.onUngroup} />
            <Divider />
            <MenuBtn label="Bawa Paling Depan" icon={ChevronsUp} onClick={() => props.onOrder('front')} />
            <MenuBtn label="Naik 1 Layer" icon={ArrowUp} onClick={() => props.onOrder('up')} />
            <MenuBtn label="Turun 1 Layer" icon={ArrowDown} onClick={() => props.onOrder('down')} />
            <MenuBtn label="Kirim Paling Belakang" icon={ChevronsDown} onClick={() => props.onOrder('back')} />
            <Divider />
            <MenuBtn label="Rata Kiri" icon={AlignStartVertical} onClick={() => props.onAlign('left')} />
            <MenuBtn label="Tengah Horizontal" icon={AlignCenterVertical} onClick={() => props.onAlign('centerH')} />
            <MenuBtn label="Rata Kanan" icon={AlignEndVertical} onClick={() => props.onAlign('right')} />
            <MenuBtn label="Rata Atas" icon={AlignStartHorizontal} onClick={() => props.onAlign('top')} />
            <MenuBtn label="Tengah Vertikal" icon={AlignCenterHorizontal} onClick={() => props.onAlign('centerV')} />
            <MenuBtn label="Rata Bawah" icon={AlignEndHorizontal} onClick={() => props.onAlign('bottom')} />
            <MenuBtn label="Pusatkan di A3+" icon={Crosshair} onClick={() => props.onAlign('centerPaper')} />
            <Divider />
            <MenuBtn label="Distribusi Horizontal" icon={AlignCenterVertical} onClick={() => props.onDistribute('h')} />
            <MenuBtn label="Distribusi Vertikal" icon={AlignCenterHorizontal} onClick={() => props.onDistribute('v')} />
            <Divider />
            <MenuBtn label="Kunci Semua Layer" icon={Lock} onClick={props.onLockAll} />
            <MenuBtn label="Buka Kunci Semua" icon={Unlock} onClick={props.onUnlockAll} />
          </>
        )}

        {/* TEKS (Type) */}
        {openMenu === 'teks' && (
          <>
            <MenuBtn label="Tambah Teks Kustom" icon={Type} shortcut="T" onClick={props.onAddText} />
            <MenuBtn label="Tambah Barcode ISBN" icon={Barcode} shortcut="B" onClick={props.onAddBarcode} />
            <Divider />
            <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#9E9E9E]">
              Format Teks Terpilih
            </div>
            <MenuBtn label="Tebal (Bold)" icon={Type} onClick={() => props.onTextFormat('bold')} />
            <MenuBtn label="Miring (Italic)" icon={Type} onClick={() => props.onTextFormat('italic')} />
            <MenuBtn label="Rata Kiri" icon={AlignStartVertical} onClick={() => props.onTextFormat('left')} />
            <MenuBtn label="Rata Tengah" icon={AlignCenterVertical} onClick={() => props.onTextFormat('center')} />
            <MenuBtn label="Rata Kanan" icon={AlignEndVertical} onClick={() => props.onTextFormat('right')} />
            <MenuBtn label="Perbesar Font (+2 pt)" icon={ArrowUp} onClick={() => props.onTextFormat('size_up')} />
            <MenuBtn label="Perkecil Font (−2 pt)" icon={ArrowDown} onClick={() => props.onTextFormat('size_down')} />
            <Divider />
            <MenuBtn label="Ubah Jenis Font / Properti Teks" icon={SlidersHorizontal} onClick={props.onOpenTextProperties} />
          </>
        )}

        {/* SELEKSI (Select) */}
        {openMenu === 'seleksi' && (
          <>
            <MenuBtn label="Pilih Semua Layer" icon={Layers} shortcut="Ctrl+A" onClick={props.onSelectAll} />
            <MenuBtn label="Pilih Cover & Punggung Saja" icon={FileText} onClick={props.onSelectCoversOnly} />
            <MenuBtn label="Pilih Elemen Tambahan Saja" icon={Square} onClick={props.onSelectExtrasOnly} />
            <MenuBtn label="Batalkan Seleksi" icon={X} shortcut="Esc" onClick={props.onDeselect} />
            <Divider />
            <MenuBtn label="Group Seleksi" icon={Group} shortcut="Ctrl+G" onClick={props.onGroup} />
            <MenuBtn label="Ungroup Seleksi" icon={Ungroup} shortcut="Ctrl+U" onClick={props.onUngroup} />
          </>
        )}

        {/* FILTER */}
        {openMenu === 'filter' && (
          <>
            <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#9E9E9E]">
              Preset Layer Aktif / Cover
            </div>
            <MenuBtn label="Auto Kontras" icon={SlidersHorizontal} onClick={() => props.onApplyFilterPreset('auto_contrast')} />
            <MenuBtn label="Hitam Putih (B&W)" icon={Palette} onClick={() => props.onApplyFilterPreset('bw')} />
            <MenuBtn label="Sepia Hangat" icon={Palette} onClick={() => props.onApplyFilterPreset('sepia')} />
            <MenuBtn label="Cerah +15%" icon={SlidersHorizontal} onClick={() => props.onApplyFilterPreset('bright')} />
            <MenuBtn label="Vivid / Saturasi Tinggi" icon={Palette} onClick={() => props.onApplyFilterPreset('vivid')} />
            <MenuBtn label="Blur Halus (2px)" icon={Grid} onClick={() => props.onApplyFilterPreset('blur_soft')} />
            <MenuBtn label="Reset Filter Gambar" icon={RefreshCw} onClick={() => props.onApplyFilterPreset('reset')} />
            <Divider />
            <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#9E9E9E]">
              Preview Warna Dokumen
            </div>
            <MenuBtn label="Preview Grayscale" icon={Palette} checked={props.colorMode === 'grayscale'} onClick={() => props.onColorModeChange(props.colorMode === 'grayscale' ? 'normal' : 'grayscale')} />
            <MenuBtn label="Preview Kontras Cetak" icon={Palette} checked={props.colorMode === 'print_contrast'} onClick={() => props.onColorModeChange(props.colorMode === 'print_contrast' ? 'normal' : 'print_contrast')} />
            <MenuBtn label="Buka Slider Filter..." icon={SlidersHorizontal} onClick={props.onOpenFilterProperties} />
          </>
        )}

        {/* TAMPILAN (View) */}
        {openMenu === 'tampilan' && (
          <>
            <MenuBtn
              label={props.isFullEditor ? 'Keluar Full Editor' : 'Mode Full Editor (Layar Penuh)'}
              icon={props.isFullEditor ? Minimize2 : Maximize2}
              shortcut="F11"
              checked={props.isFullEditor}
              onClick={props.onToggleFullEditor}
            />
            <Divider />
            <MenuBtn label="Area Aman & Crop/Fold Guides" icon={Eye} checked={props.showGuides} onClick={props.onToggleGuides} />
            <MenuBtn label="Grid 5 mm / 10 mm" icon={Grid} checked={props.showGrid} onClick={props.onToggleGrid} />
            <MenuBtn label="Penggaris (cm)" icon={Ruler} checked={props.showRulers} onClick={props.onToggleRulers} />
            <MenuBtn label="Snap Otomatis" icon={Magnet} checked={props.snapEnabled} onClick={props.onToggleSnap} />
            <Divider />
            <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#9E9E9E]">
              Zoom Kanvas
            </div>
            <div className="grid grid-cols-5 gap-1 px-1.5 pb-1 pt-0.5">
              {[0.6, 0.75, 0.85, 1, 1.25].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => run(() => props.onSetZoom(z))}
                  className={`py-1 rounded-[2px] text-[10px] font-medium tabular-nums ${
                    Math.abs(props.zoom - z) < 0.03
                      ? 'bg-[#3A6EA5] text-white'
                      : 'bg-[#4D4D4D] text-[#E6E6E6] hover:bg-[#666666]'
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
            </div>
            <MenuBtn label="Pas di Layar (Fit 85%)" icon={Crosshair} onClick={() => props.onSetZoom(0.85)} />
          </>
        )}

        {/* JENDELA (Window) */}
        {openMenu === 'jendela' && (
          <>
            <MenuBtn label="Panel Properties (Mengambang)" icon={SlidersHorizontal} checked={props.showPropertiesFloating} onClick={props.onTogglePropertiesFloating} />
            <MenuBtn label="Dock Panel Kanan (Color/Layers)" icon={Layers} checked={props.showRightDock} onClick={props.onToggleRightDock} />
            <Divider />
            <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#9E9E9E]">
              Buka Panel Cepat
            </div>
            <MenuBtn label="Warna (Color)" icon={Palette} onClick={() => props.onOpenRightPanel('color')} />
            <MenuBtn label="Swatches" icon={Grid} onClick={() => props.onOpenRightPanel('swatches')} />
            <MenuBtn label="Upload Cover & Punggung" icon={Upload} onClick={() => props.onOpenRightPanel('upload')} />
            <MenuBtn label="Ukuran Kertas & Cover" icon={Ruler} onClick={() => props.onOpenRightPanel('ukuran')} />
            <MenuBtn label="Layers" icon={Layers} onClick={() => props.onOpenRightPanel('layers')} />
            <MenuBtn label="Tambah Elemen Desain" icon={Sparkles} onClick={() => props.onOpenRightPanel('elemen')} />
            <Divider />
            <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#9E9E9E]">
              Tata Letak Workspace
            </div>
            <MenuBtn label="Essentials" icon={Layers} checked={props.workspace === 'essentials'} onClick={() => props.onWorkspaceChange('essentials')} />
            <MenuBtn label="Cover Cetak (Upload)" icon={FileText} checked={props.workspace === 'cover_print'} onClick={() => props.onWorkspaceChange('cover_print')} />
            <MenuBtn label="Koreksi Warna" icon={Palette} checked={props.workspace === 'color_grade'} onClick={() => props.onWorkspaceChange('color_grade')} />
            <MenuBtn label="Minimal (Kanvas Luas)" icon={Grid} checked={props.workspace === 'minimal'} onClick={() => props.onWorkspaceChange('minimal')} />
          </>
        )}

        {/* BANTUAN (Help) */}
        {openMenu === 'bantuan' && (
          <>
            <MenuBtn label="Pintasan Keyboard..." icon={Keyboard} onClick={() => setShowShortcuts(true)} />
            {props.onOpenGuide && (
              <MenuBtn label="Panduan Cetak Duplex" icon={Printer} onClick={props.onOpenGuide} />
            )}
          </>
        )}
      </div>,
      document.body
    );
  };

  return (
    <>
      <div
        ref={barRef}
        className="relative h-[28px] px-1.5 bg-[#535353] border-b border-[#2E2E2E] flex items-center justify-between gap-2 select-none shrink-0 z-40"
      >
        {/* Left: Ps-style AutoBook emblem + Photoshop menus (no inner overflow clipping!) */}
        <div className="flex items-center gap-0.5 min-w-0 flex-wrap sm:flex-nowrap">
          <div
            onClick={() => props.onSwitchToInterior?.()}
            title="AutoBook Studio (Klik untuk kembali ke Layout Isi Buku)"
            className="w-[18px] h-[18px] mr-1 bg-[#0C1D2E] border border-[#68B2F8] rounded-[2px] flex items-center justify-center text-[9px] font-bold text-[#7BC4FF] cursor-pointer shrink-0 hover:bg-[#163452]"
          >
            Ab
          </div>

          {tabs.map((t) => {
            const active = openMenu === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={(e) => {
                  if (active) {
                    setOpenMenu(null);
                  } else {
                    openMenuAt(t.key, e.currentTarget);
                  }
                }}
                onMouseEnter={(e) => {
                  if (openMenu && openMenu !== t.key) {
                    openMenuAt(t.key, e.currentTarget);
                  }
                }}
                className={`px-1.5 py-[3px] text-[11px] font-normal rounded-[2px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#3A6EA5] text-white'
                    : 'text-[#EAEAEA] hover:bg-[#666666]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {renderDropdownContent()}

        {/* Right: Workspace switcher + quick PDF export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={props.workspace}
            onChange={(e) => props.onWorkspaceChange(e.target.value as WorkspacePreset)}
            className="hidden sm:block h-[20px] px-1.5 bg-[#454545] hover:bg-[#5E5E5E] border border-[#2C2C2C] text-[10.5px] text-[#E6E6E6] rounded-[2px] focus:outline-hidden cursor-pointer"
            title="Pilih Workspace"
          >
            <option value="essentials">Essentials</option>
            <option value="cover_print">Cover Cetak</option>
            <option value="color_grade">Koreksi Warna</option>
            <option value="minimal">Minimal</option>
          </select>

          <button
            type="button"
            onClick={props.onToggleFullEditor}
            className={`h-[20px] px-2 border text-[10.5px] font-semibold rounded-[2px] flex items-center gap-1 transition-colors whitespace-nowrap ${
              props.isFullEditor
                ? 'bg-[#B45309] hover:bg-[#D97706] border-[#78350F] text-white'
                : 'bg-[#454545] hover:bg-[#5E5E5E] border-[#2C2C2C] text-[#EAEAEA]'
            }`}
            title={props.isFullEditor ? 'Keluar Mode Full Editor (F11 / Esc)' : 'Masuk Mode Full Editor Layar Penuh (F11)'}
          >
            {props.isFullEditor ? (
              <>
                <Minimize2 className="w-3 h-3" />
                <span>Keluar Full Editor</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" />
                <span className="hidden sm:inline">Full Editor</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={props.isExporting}
            onClick={props.onExportPdf}
            className="h-[20px] px-2.5 bg-[#3A6EA5] hover:bg-[#4980BD] disabled:opacity-60 disabled:pointer-events-none border border-[#22456B] text-white text-[10.5px] font-semibold rounded-[2px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Download PDF Cover A3+ Siap Cetak"
          >
            {props.isExporting ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Memproses...</span>
              </>
            ) : (
              <>
                <Download className="w-3 h-3" />
                <span>Download PDF</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Keyboard Shortcuts Modal (Dark CS6 Theme) */}
      {showShortcuts && (
        <div className="fixed inset-0 z-[250] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#454545] border border-[#262626] shadow-2xl max-w-md w-full text-[#E6E6E6] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#3A3A3A] border-b border-[#262626]">
              <div className="flex items-center gap-2 font-semibold text-xs">
                <Keyboard className="w-4 h-4 text-[#7BC4FF]" />
                <span>Pintasan Keyboard Studio</span>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="p-1 hover:bg-[#595959] text-[#CFCFCF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 space-y-1 max-h-[65vh] overflow-y-auto ps-scroll">
              {SHORTCUTS.map((s) => (
                <div
                  key={s.keys}
                  className="flex items-center justify-between gap-3 py-1.5 px-2.5 bg-[#3B3B3B] border border-[#2D2D2D] text-[11px]"
                >
                  <span className="text-[#DCDCDC]">{s.desc}</span>
                  <kbd className="px-1.5 py-0.5 bg-[#2E2E2E] border border-[#5A5A5A] text-[10px] font-medium text-[#9AD0FF] tabular-nums shrink-0">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

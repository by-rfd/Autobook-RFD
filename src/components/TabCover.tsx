/**
 * AutoBook Studio - TAB 2: Studio Layout Cover Buku (A3+)
 * Full-featured CorelDRAW/Canva-style cover editor with:
 * - Undo/Redo history stack (Ctrl+Z / Ctrl+Y)
 * - Multi-select (Shift+Click & Marquee drag-box) & group drag/nudge/align
 * - Full Layer panel (visibility, lock, reorder, duplicate, delete)
 * - Shapes (rect, rounded, ellipse, line), Rich Text, Barcode ISBN, Image/Logo
 * - All 3 Cover input modes (Upload Terpisah, 1 PDF 2 Halaman, Bentangan Utuh)
 * - Dedicated Spine design upload or text & color spine
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  CoverSettings,
  CoverCanvasElement,
  CoverEditorSnapshot,
  CoverLayerStyle,
  ShapeKind,
  TextAlignKind,
  BlendModeKind,
  PreviewColorMode,
  PaperBgMode,
  ElementFontFamily,
} from '../types';
import {
  COVER_PAPER_PRESETS,
  PAPER_GRAMMAGES,
  ELEMENT_FONT_OPTIONS,
  FONT_CATEGORY_ORDER,
} from '../utils/constants';
import {
  generateCoverPdf,
  downloadPdfBlob,
  downloadBlobFile,
  formatFileSize,
  DownloadResult,
} from '../utils/pdfHelpers';
import { CoverPreviewCanvas } from './CoverPreviewCanvas';
import { StudioMenuBar, WorkspacePreset, FilterPresetKey } from './StudioMenuBar';
import { PhotoshopColorPanel } from './PhotoshopColorPanel';
import { LayerStyleModal } from './LayerStyleModal';
import {
  BookCopy,
  Upload,
  Download,
  Calculator,
  Type,
  Barcode,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  RefreshCw,
  Loader2,
  Settings,
  Layers,
  Trash2,
  Undo2,
  Redo2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  Square,
  Circle,
  Minus,
  RectangleHorizontal,
  Grid,
  Ruler,
  Magnet,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Bold,
  Italic,
  ChevronsUp,
  ChevronsDown,
  Sparkles,
  Crosshair,
  SlidersHorizontal,
  FlipHorizontal2,
  FlipVertical2,
  RotateCw,
  Group,
  Ungroup,
  MousePointer2,
  Palette,
  Hand,
  Search,
  ChevronsRight,
  ChevronsLeft,
  X,
  FolderPlus,
  Crop,
  Pipette,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  BookOpen,
  Plus,
  Contrast,
  MoreHorizontal,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

interface Props {
  settings: CoverSettings;
  onSettingsChange: (settings: CoverSettings) => void;
  interiorTotalPages: number;
  syncedSpineMm: number | null;
  onSwitchToInterior?: () => void;
  onOpenGuide?: () => void;
}

type LeftSubTab = 'upload' | 'elemen' | 'layer' | 'ukuran';
type RightTopTab = 'color' | 'swatches' | 'upload' | 'ukuran';
type RightBottomTab = 'layers' | 'elemen';

const MAX_HISTORY = 50;

function cloneSnapshot(settings: CoverSettings, extraElements: CoverCanvasElement[]): CoverEditorSnapshot {
  return {
    settings: { ...settings },
    extraElements: extraElements.map((el) => ({ ...el })),
  };
}

export const TabCover: React.FC<Props> = ({
  settings,
  onSettingsChange,
  interiorTotalPages,
  syncedSpineMm,
  onSwitchToInterior,
  onOpenGuide,
}) => {
  const [, setSubTab] = useState<LeftSubTab>('upload');
  const [workspace, setWorkspace] = useState<WorkspacePreset>('essentials');
  const [showRightDock, setShowRightDock] = useState<boolean>(true);
  const [showPropertiesFloating, setShowPropertiesFloating] = useState<boolean>(false);
  const [rightTopTab, setRightTopTab] = useState<RightTopTab>('color');
  const [rightBottomTab, setRightBottomTab] = useState<RightBottomTab>('layers');
  const [fgColor, setFgColor] = useState<string>('#000000');
  const [bgColor, setBgColor] = useState<string>('#FFFFFF');
  const [autoSelectMode, setAutoSelectMode] = useState<'layer' | 'group'>('group');
  const [layerFilterText, setLayerFilterText] = useState<string>('');
  const [activeTool, setActiveTool] = useState<string>('move');
  const [isFullEditor, setIsFullEditor] = useState<boolean>(false);
  const [fxModalTargetId, setFxModalTargetId] = useState<string | null>(null);
  const [showNewLayerMenu, setShowNewLayerMenu] = useState<{ top: number; left: number } | null>(null);
  const [showAdjMenu, setShowAdjMenu] = useState<{ top: number; left: number } | null>(null);
  const [layerMenu, setLayerMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingLayerName, setEditingLayerName] = useState<string>('');
  const [layerKindFilter, setLayerKindFilter] = useState<'all' | 'image' | 'text' | 'shape'>('all');

  useEffect(() => {
    const closeMenus = () => {
      setShowNewLayerMenu(null);
      setShowAdjMenu(null);
      setLayerMenu(null);
    };
    window.addEventListener('mousedown', closeMenus);
    window.addEventListener('resize', closeMenus);
    return () => {
      window.removeEventListener('mousedown', closeMenus);
      window.removeEventListener('resize', closeMenus);
    };
  }, []);

  useEffect(() => {
    if (!isFullEditor) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullEditor]);

  // Input files state
  const [frontDoc, setFrontDoc] = useState<PDFDocument | null>(null);
  const [frontImg, setFrontImg] = useState<{ bytes: Uint8Array; format: 'png' | 'jpg' } | null>(null);
  const [frontPreviewUrl, setFrontPreviewUrl] = useState<string | null>(null);
  const [frontFileName, setFrontFileName] = useState<string>('');

  const [backDoc, setBackDoc] = useState<PDFDocument | null>(null);
  const [backImg, setBackImg] = useState<{ bytes: Uint8Array; format: 'png' | 'jpg' } | null>(null);
  const [backPreviewUrl, setBackPreviewUrl] = useState<string | null>(null);
  const [backFileName, setBackFileName] = useState<string>('');

  // Dedicated Spine Upload state
  const [spineDoc, setSpineDoc] = useState<PDFDocument | null>(null);
  const [spineImg, setSpineImg] = useState<{ bytes: Uint8Array; format: 'png' | 'jpg' } | null>(null);
  const [spinePreviewUrl, setSpinePreviewUrl] = useState<string | null>(null);
  const [spineFileName, setSpineFileName] = useState<string>('');

  // Full spread & Two-page PDF state
  const [spreadDoc, setSpreadDoc] = useState<PDFDocument | null>(null);
  const [spreadImg, setSpreadImg] = useState<{ bytes: Uint8Array; format: 'png' | 'jpg' } | null>(null);
  const [spreadPreviewUrl, setSpreadPreviewUrl] = useState<string | null>(null);
  const [spreadFileName, setSpreadFileName] = useState<string>('');

  // Canvas Background image state
  const [bgImg, setBgImg] = useState<{ bytes: Uint8Array; format: 'png' | 'jpg' } | null>(null);
  const [bgPreviewUrl, setBgPreviewUrl] = useState<string | null>(null);
  const [bgFileName, setBgFileName] = useState<string>('');

  // Flexible Studio Elements
  const [extraElements, setExtraElements] = useState<CoverCanvasElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Undo / Redo History Stack
  const [past, setPast] = useState<CoverEditorSnapshot[]>([]);
  const [future, setFuture] = useState<CoverEditorSnapshot[]>([]);

  // Always-fresh refs for keyboard handlers & atomic history commits
  const settingsRef = useRef<CoverSettings>(settings);
  const extraRef = useRef<CoverCanvasElement[]>(extraElements);
  const selectedRef = useRef<string[]>(selectedIds);
  settingsRef.current = settings;
  extraRef.current = extraElements;
  selectedRef.current = selectedIds;

  // Canvas view toggles
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [showRulers, setShowRulers] = useState<boolean>(true);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(0.85);
  const [colorMode, setColorMode] = useState<PreviewColorMode>('normal');
  const [cursorCoords, setCursorCoords] = useState<{ xMm: number; yMm: number } | null>(null);
  const [hasClipboard, setHasClipboard] = useState<boolean>(false);

  // Quick Spine Calculator state
  const [calcPages, setCalcPages] = useState<number>(interiorTotalPages || 238);
  const [calcGrammageId, setCalcGrammageId] = useState<string>('hvs-75');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processProgress, setProcessProgress] = useState<{ percent: number; message: string }>({
    percent: 0,
    message: '',
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastDownload, setLastDownload] = useState<(DownloadResult & { kind: 'PDF' | 'PNG' | 'JSON' }) | null>(null);

  const clipboardRef = useRef<CoverCanvasElement[]>([]);
  const canvasExportRef = useRef<HTMLCanvasElement | null>(null);
  const projectLoadInputRef = useRef<HTMLInputElement | null>(null);

  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);
  const twoPageInputRef = useRef<HTMLInputElement | null>(null);
  const spineInputRef = useRef<HTMLInputElement | null>(null);
  const spreadInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const extraImgInputRef = useRef<HTMLInputElement | null>(null);
  const quickAddActionsRef = useRef<{
    addText: () => void;
    addRect: () => void;
    addBarcode: () => void;
  }>({ addText: () => {}, addRect: () => {}, addBarcode: () => {} });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Push current state into Undo stack before any mutation
  const pushHistory = useCallback(() => {
    const snap = cloneSnapshot(settingsRef.current, extraRef.current);
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
    setFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      const currentSnap = cloneSnapshot(settingsRef.current, extraRef.current);
      setFuture((f) => [currentSnap, ...f.slice(0, MAX_HISTORY - 1)]);
      onSettingsChange(previous.settings);
      setExtraElements(previous.extraElements);
      showToast('Undo (Ctrl+Z)');
      return prev.slice(0, -1);
    });
  }, [onSettingsChange, showToast]);

  const handleRedo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      const currentSnap = cloneSnapshot(settingsRef.current, extraRef.current);
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), currentSnap]);
      onSettingsChange(next.settings);
      setExtraElements(next.extraElements);
      showToast('Redo (Ctrl+Y)');
      return prev.slice(1);
    });
  }, [onSettingsChange, showToast]);

  // Helper to mutate settings with Undo snapshot
  const updateSettingsWithHistory = useCallback(
    (patch: Partial<CoverSettings>) => {
      pushHistory();
      onSettingsChange({ ...settingsRef.current, ...patch });
    },
    [onSettingsChange, pushHistory]
  );

  // Batch element update (no history push — canvas calls pushHistory on drag start)
  const handleUpdateElementsBatch = useCallback(
    (updates: Array<{ id: string; changes: Partial<CoverCanvasElement> }>) => {
      if (updates.length === 0) return;
      const map = new Map(updates.map((u) => [u.id, u.changes]));
      setExtraElements((prev) =>
        prev.map((el) => {
          const ch = map.get(el.id);
          return ch ? { ...el, ...ch } : el;
        })
      );
    },
    []
  );

  const handleUpdateElement = useCallback(
    (id: string, updates: Partial<CoverCanvasElement>) => {
      setExtraElements((prev) =>
        prev.map((el) => (el.id === id ? { ...el, ...updates } : el))
      );
    },
    []
  );

  const handleUpdateElementWithHistory = useCallback(
    (id: string, updates: Partial<CoverCanvasElement>) => {
      pushHistory();
      handleUpdateElement(id, updates);
    },
    [pushHistory, handleUpdateElement]
  );

  const handleDeleteSelected = useCallback(() => {
    const ids = selectedRef.current;
    const extraToDelete = ids.filter((id) => !id.startsWith('cover_') && id !== 'canvas_bg');
    if (extraToDelete.length === 0) {
      showToast('Pilih layer tambahan (teks/gambar/shape/barcode) untuk dihapus');
      return;
    }
    pushHistory();
    setExtraElements((prev) => prev.filter((el) => !extraToDelete.includes(el.id)));
    setSelectedIds((prev) => prev.filter((id) => !extraToDelete.includes(id)));
    showToast(`${extraToDelete.length} elemen dihapus`);
  }, [pushHistory, showToast]);

  const handleDuplicateSelected = useCallback(() => {
    const ids = selectedRef.current;
    const toDup = extraRef.current.filter((el) => ids.includes(el.id));
    if (toDup.length === 0) {
      showToast('Pilih layer tambahan terlebih dahulu untuk diduplikat');
      return;
    }
    pushHistory();
    const now = Date.now();
    const cloned = toDup.map((el, i) => ({
      ...el,
      id: `el_${now}_${i}`,
      name: `${el.name} (Salinan)`,
      xMm: Math.round((el.xMm + 6) * 10) / 10,
      yMm: Math.round((el.yMm - 6) * 10) / 10,
    }));
    setExtraElements((prev) => [...prev, ...cloned]);
    setSelectedIds(cloned.map((c) => c.id));
    showToast(`${cloned.length} elemen diduplikat`);
  }, [pushHistory, showToast]);

  // Nudge all selected unlocked items by dxMm / dyMm
  const handleNudgeSelected = useCallback(
    (dxMm: number, dyMm: number) => {
      const ids = selectedRef.current;
      if (ids.length === 0) return;
      const cur = settingsRef.current;
      let changed = false;
      const nextSettings = { ...cur };

      const r = (v: number) => Math.round(v * 10) / 10;

      if (ids.includes('cover_front') && !cur.frontCoverLocked && cur.frontCoverVisible !== false) {
        nextSettings.frontCoverOffsetXmm = r((cur.frontCoverOffsetXmm || 0) + dxMm);
        nextSettings.frontCoverOffsetYmm = r((cur.frontCoverOffsetYmm || 0) + dyMm);
        changed = true;
      }
      if (ids.includes('cover_back') && !cur.backCoverLocked && cur.backCoverVisible !== false) {
        nextSettings.backCoverOffsetXmm = r((cur.backCoverOffsetXmm || 0) + dxMm);
        nextSettings.backCoverOffsetYmm = r((cur.backCoverOffsetYmm || 0) + dyMm);
        changed = true;
      }
      if (ids.includes('cover_spine') && !cur.spineLocked && cur.spineVisible !== false) {
        nextSettings.spineOffsetXmm = r((cur.spineOffsetXmm || 0) + dxMm);
        nextSettings.spineOffsetYmm = r((cur.spineOffsetYmm || 0) + dyMm);
        changed = true;
      }

      const movableExtras = extraRef.current.filter(
        (el) => ids.includes(el.id) && !el.locked && el.visible !== false
      );
      if (movableExtras.length > 0) changed = true;

      if (!changed) return;
      pushHistory();
      onSettingsChange(nextSettings);
      if (movableExtras.length > 0) {
        const extraIdSet = new Set(movableExtras.map((e) => e.id));
        setExtraElements((prev) =>
          prev.map((el) =>
            extraIdSet.has(el.id)
              ? { ...el, xMm: r(el.xMm + dxMm), yMm: r(el.yMm + dyMm) }
              : el
          )
        );
      }
    },
    [onSettingsChange, pushHistory]
  );

  // CorelDRAW / Photoshop Clipboard, Group, Transform & Project actions
  const handleCopy = useCallback(() => {
    const items = extraRef.current.filter((el) => selectedRef.current.includes(el.id));
    if (items.length === 0) {
      showToast('Pilih layer tambahan (teks/gambar/shape/barcode) untuk disalin');
      return;
    }
    clipboardRef.current = items.map((el) => ({ ...el }));
    setHasClipboard(true);
    showToast(`${items.length} elemen disalin`);
  }, [showToast]);

  const handleCut = useCallback(() => {
    const items = extraRef.current.filter((el) => selectedRef.current.includes(el.id));
    if (items.length === 0) {
      showToast('Pilih layer tambahan untuk dipotong');
      return;
    }
    clipboardRef.current = items.map((el) => ({ ...el }));
    setHasClipboard(true);
    pushHistory();
    const cutIds = new Set(items.map((x) => x.id));
    setExtraElements((prev) => prev.filter((el) => !cutIds.has(el.id)));
    setSelectedIds((prev) => prev.filter((id) => !cutIds.has(id)));
    showToast(`${items.length} elemen dipotong`);
  }, [pushHistory, showToast]);

  const handlePaste = useCallback(() => {
    if (clipboardRef.current.length === 0) {
      showToast('Clipboard kosong — Copy layer terlebih dahulu (Ctrl+C)');
      return;
    }
    pushHistory();
    const now = Date.now();
    const pasted = clipboardRef.current.map((el, i) => ({
      ...el,
      id: `el_${now}_${i}`,
      groupId: undefined,
      name: `${el.name}`,
      xMm: Math.round((el.xMm + 6) * 10) / 10,
      yMm: Math.round((el.yMm - 6) * 10) / 10,
    }));
    clipboardRef.current = pasted.map((el) => ({ ...el }));
    setExtraElements((prev) => [...prev, ...pasted]);
    setSelectedIds(pasted.map((p) => p.id));
    showToast(`${pasted.length} elemen ditempel`);
  }, [pushHistory, showToast]);

  const handleGroup = useCallback(() => {
    const extras = extraRef.current.filter((el) => selectedRef.current.includes(el.id));
    if (extras.length < 2) {
      showToast('Pilih minimal 2 layer tambahan (Shift+Klik) untuk Group');
      return;
    }
    pushHistory();
    const gid = `grp_${Date.now()}`;
    const idSet = new Set(extras.map((e) => e.id));
    setExtraElements((prev) =>
      prev.map((el) => (idSet.has(el.id) ? { ...el, groupId: gid } : el))
    );
    showToast(`${extras.length} objek digabung (Group)`);
  }, [pushHistory, showToast]);

  const handleUngroup = useCallback(() => {
    const extras = extraRef.current.filter(
      (el) => selectedRef.current.includes(el.id) && el.groupId
    );
    if (extras.length === 0) {
      showToast('Tidak ada layer dalam grup yang dipilih');
      return;
    }
    pushHistory();
    const groups = new Set(extras.map((e) => e.groupId));
    setExtraElements((prev) =>
      prev.map((el) => (el.groupId && groups.has(el.groupId) ? { ...el, groupId: undefined } : el))
    );
    showToast('Group dilepas (Ungroup)');
  }, [pushHistory, showToast]);

  const updateCoverStyle = useCallback(
    (coverId: 'cover_front' | 'cover_back' | 'cover_spine', patch: Partial<CoverLayerStyle>) => {
      const cur = settingsRef.current;
      const key =
        coverId === 'cover_front'
          ? 'frontCoverStyle'
          : coverId === 'cover_back'
            ? 'backCoverStyle'
            : 'spineStyle';
      onSettingsChange({
        ...cur,
        [key]: { ...(cur[key] || {}), ...patch },
      });
    },
    [onSettingsChange]
  );

  const handleRotateSelected = useCallback(
    (deltaDeg: number) => {
      let ids = selectedRef.current.filter((id) => id !== 'canvas_bg');
      if (ids.length === 0) {
        ids = ['cover_front'];
        setSelectedIds(['cover_front']);
      }
      const extras = extraRef.current.filter((el) => ids.includes(el.id) && !el.locked);
      const coverIds = ids.filter(
        (id): id is 'cover_front' | 'cover_back' | 'cover_spine' =>
          id === 'cover_front' || id === 'cover_back' || id === 'cover_spine'
      );
      if (extras.length === 0 && coverIds.length === 0) return;
      pushHistory();
      if (extras.length > 0) {
        const idSet = new Set(extras.map((e) => e.id));
        setExtraElements((prev) =>
          prev.map((el) => {
            if (!idSet.has(el.id)) return el;
            const next = (((el.rotationDeg || 0) + deltaDeg) % 360 + 360) % 360;
            return { ...el, rotationDeg: next };
          })
        );
      }
      if (coverIds.length > 0) {
        const cur = settingsRef.current;
        const nextSettings = { ...cur };
        coverIds.forEach((cid) => {
          const key = cid === 'cover_front' ? 'frontCoverStyle' : cid === 'cover_back' ? 'backCoverStyle' : 'spineStyle';
          const prevRot = cur[key]?.rotationDeg || 0;
          const nextRot = (((prevRot + deltaDeg) % 360) + 360) % 360;
          nextSettings[key] = { ...(cur[key] || {}), rotationDeg: nextRot };
        });
        onSettingsChange(nextSettings);
      }
      showToast(`Diputar ${deltaDeg > 0 ? `+${deltaDeg}` : deltaDeg}°`);
    },
    [pushHistory, onSettingsChange, showToast]
  );

  const handleFlipSelected = useCallback(
    (axis: 'x' | 'y') => {
      let ids = selectedRef.current.filter((id) => id !== 'canvas_bg');
      if (ids.length === 0) {
        ids = ['cover_front'];
        setSelectedIds(['cover_front']);
      }
      const extras = extraRef.current.filter((el) => ids.includes(el.id) && !el.locked);
      const coverIds = ids.filter(
        (id): id is 'cover_front' | 'cover_back' | 'cover_spine' =>
          id === 'cover_front' || id === 'cover_back' || id === 'cover_spine'
      );
      if (extras.length === 0 && coverIds.length === 0) return;
      pushHistory();
      if (extras.length > 0) {
        const idSet = new Set(extras.map((e) => e.id));
        setExtraElements((prev) =>
          prev.map((el) =>
            idSet.has(el.id)
              ? axis === 'x'
                ? { ...el, flipX: !el.flipX }
                : { ...el, flipY: !el.flipY }
              : el
          )
        );
      }
      if (coverIds.length > 0) {
        const cur = settingsRef.current;
        const nextSettings = { ...cur };
        coverIds.forEach((cid) => {
          const key = cid === 'cover_front' ? 'frontCoverStyle' : cid === 'cover_back' ? 'backCoverStyle' : 'spineStyle';
          const prevSt = cur[key] || {};
          nextSettings[key] = {
            ...prevSt,
            ...(axis === 'x' ? { flipX: !prevSt.flipX } : { flipY: !prevSt.flipY }),
          };
        });
        onSettingsChange(nextSettings);
      }
      showToast(`Flip ${axis === 'x' ? 'Horizontal' : 'Vertical'} diterapkan`);
    },
    [pushHistory, onSettingsChange, showToast]
  );

  const handleDistribute = useCallback(
    (axis: 'h' | 'v') => {
      const extras = extraRef.current.filter(
        (el) => selectedRef.current.includes(el.id) && !el.locked
      );
      if (extras.length < 3) {
        showToast('Pilih minimal 3 layer tambahan untuk Distribusi');
        return;
      }
      pushHistory();
      const sorted = [...extras].sort((a, b) =>
        axis === 'h' ? a.xMm - b.xMm : a.yMm - b.yMm
      );
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const updates = new Map<string, Partial<CoverCanvasElement>>();
      if (axis === 'h') {
        const span = last.xMm - first.xMm;
        const step = span / (sorted.length - 1);
        sorted.forEach((el, idx) => {
          updates.set(el.id, { xMm: Math.round((first.xMm + step * idx) * 10) / 10 });
        });
      } else {
        const span = last.yMm - first.yMm;
        const step = span / (sorted.length - 1);
        sorted.forEach((el, idx) => {
          updates.set(el.id, { yMm: Math.round((first.yMm + step * idx) * 10) / 10 });
        });
      }
      setExtraElements((prev) =>
        prev.map((el) => (updates.has(el.id) ? { ...el, ...updates.get(el.id) } : el))
      );
      showToast(`Didistribusikan ${axis === 'h' ? 'horizontal' : 'vertikal'}`);
    },
    [pushHistory, showToast]
  );

  const handleOrderSelected = useCallback(
    (dir: 'front' | 'up' | 'down' | 'back') => {
      const selExtras = selectedRef.current.filter((id) => !id.startsWith('cover_') && id !== 'canvas_bg');
      if (selExtras.length === 0) {
        showToast('Pilih layer tambahan (teks/gambar/shape) untuk ubah urutan');
        return;
      }
      pushHistory();
      setExtraElements((prev) => {
        const copy = [...prev];
        const targetId = selExtras[0];
        const idx = copy.findIndex((el) => el.id === targetId);
        if (idx === -1) return prev;
        const [item] = copy.splice(idx, 1);
        if (dir === 'front') copy.push(item);
        else if (dir === 'back') copy.unshift(item);
        else if (dir === 'up') copy.splice(Math.min(copy.length, idx + 1), 0, item);
        else copy.splice(Math.max(0, idx - 1), 0, item);
        return copy;
      });
      showToast('Urutan layer diperbarui');
    },
    [pushHistory, showToast]
  );

  const handleLockAll = useCallback(() => {
    pushHistory();
    onSettingsChange({
      ...settingsRef.current,
      frontCoverLocked: true,
      backCoverLocked: true,
      spineLocked: true,
    });
    setExtraElements((prev) => prev.map((el) => ({ ...el, locked: true })));
    showToast('Semua layer dikunci');
  }, [onSettingsChange, pushHistory, showToast]);

  const handleUnlockAll = useCallback(() => {
    pushHistory();
    onSettingsChange({
      ...settingsRef.current,
      frontCoverLocked: false,
      backCoverLocked: false,
      spineLocked: false,
      paperBgLocked: false,
    });
    setExtraElements((prev) => prev.map((el) => ({ ...el, locked: false })));
    showToast('Semua layer dibuka');
  }, [onSettingsChange, pushHistory, showToast]);

  const handleSaveProject = useCallback(() => {
    const payload = {
      version: 1,
      savedAt: new Date().toISOString(),
      settings: settingsRef.current,
      extraElements: extraRef.current.map(({ bytes, pdfBytes, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const result = downloadBlobFile(blob, 'AutoBook_Cover_Project.autobook.json', 60000);
    setLastDownload({ ...result, kind: 'JSON' });
    showToast('Project disimpan (.json)');
  }, [showToast]);

  const handleLoadProjectFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data.settings || !Array.isArray(data.extraElements)) {
          setErrorMessage('File project tidak valid.');
          return;
        }
        pushHistory();
        onSettingsChange(data.settings);
        setExtraElements(data.extraElements);
        setSelectedIds([]);
        showToast('Project berhasil dibuka');
      } catch {
        setErrorMessage('Gagal membaca file project JSON.');
      }
    },
    [onSettingsChange, pushHistory, showToast]
  );

  const handleExportPng = useCallback(() => {
    const canvas = canvasExportRef.current;
    if (!canvas) {
      setErrorMessage('Kanvas belum siap untuk diunduh.');
      showToast('Kanvas belum siap');
      return;
    }
    const triggerFallbackDataUrl = () => {
      try {
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = 'AutoBook_Cover_Preview.png';
        a.rel = 'noopener';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          if (a.parentNode) a.parentNode.removeChild(a);
        }, 1500);
        setLastDownload({ url, filename: 'AutoBook_Cover_Preview.png', sizeBytes: 0, kind: 'PNG' });
        showToast('Preview PNG diunduh');
      } catch (err: any) {
        setErrorMessage(`Gagal export PNG: ${err?.message || 'Unknown error'}`);
      }
    };
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (!blob) {
          triggerFallbackDataUrl();
          return;
        }
        const result = downloadBlobFile(blob, 'AutoBook_Cover_Preview.png', 60000);
        setLastDownload({ ...result, kind: 'PNG' });
        showToast(`Preview PNG siap (${formatFileSize(blob.size)})`);
      }, 'image/png');
    } else {
      triggerFallbackDataUrl();
    }
  }, [showToast]);

  const handleSelectAll = useCallback(() => {
    const cur = settingsRef.current;
    const all: string[] = [];
    if (cur.backCoverVisible !== false && !cur.backCoverLocked) all.push('cover_back');
    if (cur.spineVisible !== false && !cur.spineLocked) all.push('cover_spine');
    if (cur.frontCoverVisible !== false && !cur.frontCoverLocked) all.push('cover_front');
    extraRef.current.forEach((el) => {
      if (el.visible !== false && !el.locked) all.push(el.id);
    });
    setSelectedIds(all);
    showToast(`${all.length} objek dipilih`);
  }, [showToast]);

  const handleSelectCoversOnly = useCallback(() => {
    const cur = settingsRef.current;
    const covers: string[] = [];
    if (cur.backCoverVisible !== false && !cur.backCoverLocked) covers.push('cover_back');
    if (cur.spineVisible !== false && !cur.spineLocked) covers.push('cover_spine');
    if (cur.frontCoverVisible !== false && !cur.frontCoverLocked) covers.push('cover_front');
    setSelectedIds(covers);
    showToast(`${covers.length} layer cover dipilih`);
  }, [showToast]);

  const handleSelectExtrasOnly = useCallback(() => {
    const extras = extraRef.current
      .filter((el) => el.visible !== false && !el.locked)
      .map((el) => el.id);
    setSelectedIds(extras);
    showToast(`${extras.length} elemen tambahan dipilih`);
  }, [showToast]);

  const handleResetCoverPositions = useCallback(() => {
    updateSettingsWithHistory({
      frontCoverOffsetXmm: 0,
      frontCoverOffsetYmm: 0,
      backCoverOffsetXmm: 0,
      backCoverOffsetYmm: 0,
      spineOffsetXmm: 0,
      spineOffsetYmm: 0,
    });
    showToast('Posisi cover & punggung direset');
  }, [updateSettingsWithHistory, showToast]);

  const handleApplyPaperBgColor = useCallback(
    (hex: string) => {
      updateSettingsWithHistory({
        paperBgMode: 'solid',
        paperBgColor: hex,
        paperBgVisible: true,
      });
      setBgColor(hex);
      showToast(`Latar kanvas diubah ke ${hex}`);
    },
    [updateSettingsWithHistory, showToast]
  );

  const handleUploadBgImage = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setErrorMessage('Latar kanvas hanya mendukung file gambar PNG atau JPG.');
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const dataUrl = URL.createObjectURL(file);
        const format =
          file.type.includes('png') || file.name.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
        setBgImg({ bytes, format });
        setBgPreviewUrl(dataUrl);
        setBgFileName(file.name);
        updateSettingsWithHistory({
          paperBgMode: 'image',
          paperBgVisible: true,
        });
        showToast('Gambar latar kanvas diterapkan');
      } catch (err: any) {
        setErrorMessage(`Gagal memuat gambar latar: ${err.message}`);
      }
    },
    [updateSettingsWithHistory, showToast]
  );

  const handleTextFormat = useCallback(
    (action: 'bold' | 'italic' | 'left' | 'center' | 'right' | 'size_up' | 'size_down') => {
      const ids = selectedRef.current;
      const targets = extraRef.current.filter((el) => ids.includes(el.id) && el.type === 'text' && !el.locked);
      if (targets.length === 0) return;
      pushHistory();
      const idSet = new Set(targets.map((t) => t.id));
      setExtraElements((prev) =>
        prev.map((el) => {
          if (!idSet.has(el.id)) return el;
          if (action === 'bold') return { ...el, fontBold: !el.fontBold };
          if (action === 'italic') return { ...el, fontItalic: !el.fontItalic };
          if (action === 'left' || action === 'center' || action === 'right') {
            return { ...el, textAlign: action };
          }
          if (action === 'size_up') return { ...el, fontSizePt: Math.min(96, (el.fontSizePt || 14) + 2) };
          if (action === 'size_down') return { ...el, fontSizePt: Math.max(6, (el.fontSizePt || 14) - 2) };
          return el;
        })
      );
    },
    [pushHistory]
  );

  const handleApplyFilterPreset = useCallback(
    (preset: FilterPresetKey, explicitTargetId?: string) => {
      const patches: Record<FilterPresetKey, Partial<CoverLayerStyle>> = {
        auto_contrast: { filterBrightness: 105, filterContrast: 128, filterSaturation: 108, filterGrayscale: 0, filterSepia: 0, filterBlurPx: 0 },
        bw: { filterBrightness: 104, filterContrast: 118, filterSaturation: 0, filterGrayscale: 100, filterSepia: 0, filterBlurPx: 0 },
        sepia: { filterBrightness: 103, filterContrast: 108, filterSaturation: 95, filterGrayscale: 0, filterSepia: 85, filterBlurPx: 0 },
        bright: { filterBrightness: 118, filterContrast: 105, filterSaturation: 105, filterGrayscale: 0, filterSepia: 0, filterBlurPx: 0 },
        vivid: { filterBrightness: 104, filterContrast: 115, filterSaturation: 148, filterGrayscale: 0, filterSepia: 0, filterBlurPx: 0 },
        blur_soft: { filterBlurPx: 2 },
        reset: { filterBrightness: 100, filterContrast: 100, filterSaturation: 100, filterGrayscale: 0, filterSepia: 0, filterBlurPx: 0 },
      };
      const patch = patches[preset];

      let ids = explicitTargetId
        ? [explicitTargetId]
        : selectedRef.current.filter((id) => id !== 'canvas_bg');

      if (ids.length === 0) {
        const latestImg = [...extraRef.current].reverse().find((el) => el.type === 'image');
        ids = [latestImg ? latestImg.id : 'cover_front'];
        setSelectedIds(ids);
      }

      const targetExtras = extraRef.current.filter((el) => ids.includes(el.id));
      const targetCovers = ids.filter(
        (id): id is 'cover_front' | 'cover_back' | 'cover_spine' =>
          id === 'cover_front' || id === 'cover_back' || id === 'cover_spine'
      );

      if (targetExtras.length === 0 && targetCovers.length === 0) {
        showToast('Pilih layer gambar atau cover dulu');
        return;
      }

      pushHistory();
      if (targetExtras.length > 0) {
        const idSet = new Set(targetExtras.map((t) => t.id));
        setExtraElements((prev) => prev.map((el) => (idSet.has(el.id) ? { ...el, ...patch } : el)));
      }
      if (targetCovers.length > 0) {
        const cur = settingsRef.current;
        const nextSettings = { ...cur };
        targetCovers.forEach((cid) => {
          const key = cid === 'cover_front' ? 'frontCoverStyle' : cid === 'cover_back' ? 'backCoverStyle' : 'spineStyle';
          nextSettings[key] = { ...(cur[key] || {}), ...patch };
        });
        onSettingsChange(nextSettings);
      }
      showToast(`Filter "${preset.replace('_', ' ')}" diterapkan`);
    },
    [pushHistory, onSettingsChange, showToast]
  );

  // Keyboard shortcuts for Studio Editor (CorelDRAW / Photoshop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable;

      if (e.key === 'F11') {
        e.preventDefault();
        setIsFullEditor((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        if (isEditing) {
          target?.blur();
        } else if (selectedRef.current.length > 0) {
          setSelectedIds([]);
        } else if (isFullEditor) {
          setIsFullEditor(false);
        } else {
          setActiveTool('move');
        }
        return;
      }

      if (isEditing) return;

      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (!mod && !e.altKey) {
        if (e.shiftKey && k === 'f') { e.preventDefault(); setIsFullEditor((v) => !v); return; }
        if (k === 'v') { setActiveTool('move'); return; }
        if (k === 'h') { setActiveTool('hand'); showToast('Mode Geser Kanvas (Hand)'); return; }
        if (k === 'z') { setActiveTool('zoom'); showToast('Mode Zoom (Klik: +, Alt+Klik: −)'); return; }
        if (k === 'i') { setActiveTool('eyedropper'); setShowRightDock(true); setRightTopTab('color'); showToast('Pipet Warna aktif (klik kanvas)'); return; }
        if (k === 'c') { setActiveTool('crop'); setShowRightDock(true); setRightTopTab('ukuran'); return; }
        if (k === 't') { setActiveTool('text'); quickAddActionsRef.current.addText(); setShowPropertiesFloating(true); return; }
        if (k === 'u') { setActiveTool('rect'); quickAddActionsRef.current.addRect(); setShowPropertiesFloating(true); return; }
        if (k === 'b') { setActiveTool('barcode'); quickAddActionsRef.current.addBarcode(); setShowPropertiesFloating(true); return; }
      }
      if (mod && k === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
      } else if (mod && k === 'c') {
        e.preventDefault();
        handleCopy();
      } else if (mod && k === 'x') {
        e.preventDefault();
        handleCut();
      } else if (mod && k === 'v') {
        e.preventDefault();
        handlePaste();
      } else if (mod && k === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (mod && k === 'g') {
        e.preventDefault();
        handleGroup();
      } else if (mod && k === 'u') {
        e.preventDefault();
        handleUngroup();
      } else if (mod && k === 'a') {
        e.preventDefault();
        handleSelectAll();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedRef.current.some((id) => !id.startsWith('cover_') && id !== 'canvas_bg')) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        if (selectedRef.current.length === 0) return;
        e.preventDefault();
        const step = e.shiftKey ? 5 : 1;
        if (e.key === 'ArrowLeft') handleNudgeSelected(-step, 0);
        if (e.key === 'ArrowRight') handleNudgeSelected(step, 0);
        if (e.key === 'ArrowUp') handleNudgeSelected(0, step);
        if (e.key === 'ArrowDown') handleNudgeSelected(0, -step);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleCopy,
    handleCut,
    handlePaste,
    handleGroup,
    handleUngroup,
    handleSelectAll,
    handleDuplicateSelected,
    handleDeleteSelected,
    handleNudgeSelected,
    showToast,
    isFullEditor,
  ]);

  // Alignment helper (align relative to selection box if multi-selected, else relative to paper)
  const handleAlign = (
    mode: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom' | 'centerPaper'
  ) => {
    const ids = selectedIds;
    if (ids.length === 0) return;

    const paperW = settings.paperWidthMm;
    const paperH = settings.paperHeightMm;
    const coverW = settings.coverWidthMm;
    const coverH = settings.coverHeightMm;
    const spineW = Math.max(1, settings.spineWidthMm);
    const totalCoverW = coverW * 2 + spineW;
    const baseStartX = (paperW - totalCoverW) / 2;
    const baseStartY = (paperH - coverH) / 2;

    type Box = { id: string; x: number; y: number; w: number; h: number; baseX?: number; baseY?: number };
    const boxes: Box[] = [];
    if (ids.includes('cover_back') && !settings.backCoverLocked) {
      boxes.push({
        id: 'cover_back',
        x: baseStartX + (settings.backCoverOffsetXmm || 0),
        y: baseStartY + (settings.backCoverOffsetYmm || 0),
        w: settings.backCoverCustomWMm || coverW,
        h: settings.backCoverCustomHMm || coverH,
        baseX: baseStartX,
        baseY: baseStartY,
      });
    }
    if (ids.includes('cover_spine') && !settings.spineLocked) {
      boxes.push({
        id: 'cover_spine',
        x: baseStartX + coverW + (settings.spineOffsetXmm || 0),
        y: baseStartY + (settings.spineOffsetYmm || 0),
        w: spineW,
        h: coverH,
        baseX: baseStartX + coverW,
        baseY: baseStartY,
      });
    }
    if (ids.includes('cover_front') && !settings.frontCoverLocked) {
      boxes.push({
        id: 'cover_front',
        x: baseStartX + coverW + spineW + (settings.frontCoverOffsetXmm || 0),
        y: baseStartY + (settings.frontCoverOffsetYmm || 0),
        w: settings.frontCoverCustomWMm || coverW,
        h: settings.frontCoverCustomHMm || coverH,
        baseX: baseStartX + coverW + spineW,
        baseY: baseStartY,
      });
    }
    extraElements.forEach((el) => {
      if (ids.includes(el.id) && !el.locked) {
        boxes.push({ id: el.id, x: el.xMm, y: el.yMm, w: el.widthMm, h: el.heightMm });
      }
    });

    if (boxes.length === 0) return;

    const usePaperRef = boxes.length === 1 || mode === 'centerPaper';
    const refMinX = usePaperRef ? 0 : Math.min(...boxes.map((b) => b.x));
    const refMaxX = usePaperRef ? paperW : Math.max(...boxes.map((b) => b.x + b.w));
    const refMinY = usePaperRef ? 0 : Math.min(...boxes.map((b) => b.y));
    const refMaxY = usePaperRef ? paperH : Math.max(...boxes.map((b) => b.y + b.h));
    const refCx = (refMinX + refMaxX) / 2;
    const refCy = (refMinY + refMaxY) / 2;

    const r = (v: number) => Math.round(v * 10) / 10;
    pushHistory();
    const nextSettings = { ...settings };
    const extraUpdates: Array<{ id: string; changes: Partial<CoverCanvasElement> }> = [];

    boxes.forEach((b) => {
      let nx = b.x;
      let ny = b.y;
      if (mode === 'left') nx = refMinX;
      else if (mode === 'centerH') nx = refCx - b.w / 2;
      else if (mode === 'right') nx = refMaxX - b.w;
      else if (mode === 'top') ny = refMaxY - b.h;
      else if (mode === 'centerV') ny = refCy - b.h / 2;
      else if (mode === 'bottom') ny = refMinY;
      else if (mode === 'centerPaper') {
        nx = paperW / 2 - b.w / 2;
        ny = paperH / 2 - b.h / 2;
      }

      if (b.id === 'cover_front') {
        nextSettings.frontCoverOffsetXmm = r(nx - (b.baseX || 0));
        nextSettings.frontCoverOffsetYmm = r(ny - (b.baseY || 0));
      } else if (b.id === 'cover_back') {
        nextSettings.backCoverOffsetXmm = r(nx - (b.baseX || 0));
        nextSettings.backCoverOffsetYmm = r(ny - (b.baseY || 0));
      } else if (b.id === 'cover_spine') {
        nextSettings.spineOffsetXmm = r(nx - (b.baseX || 0));
        nextSettings.spineOffsetYmm = r(ny - (b.baseY || 0));
      } else {
        extraUpdates.push({ id: b.id, changes: { xMm: r(nx), yMm: r(ny) } });
      }
    });

    onSettingsChange(nextSettings);
    if (extraUpdates.length > 0) handleUpdateElementsBatch(extraUpdates);
  };

  // Layer ordering helpers
  const moveLayer = (id: string, dir: 'up' | 'down' | 'front' | 'back') => {
    const idx = extraElements.findIndex((el) => el.id === id);
    if (idx === -1) return;
    pushHistory();
    const copy = [...extraElements];
    const [item] = copy.splice(idx, 1);
    if (dir === 'front') copy.push(item);
    else if (dir === 'back') copy.unshift(item);
    else if (dir === 'up') copy.splice(Math.min(copy.length, idx + 1), 0, item);
    else copy.splice(Math.max(0, idx - 1), 0, item);
    setExtraElements(copy);
  };

  // Quick spine calculator
  const handleCalculateSpine = () => {
    const grammage = PAPER_GRAMMAGES.find((g) => g.id === calcGrammageId) || PAPER_GRAMMAGES[1];
    const sheets = Math.ceil(calcPages / 2);
    const calculated = Number((sheets * grammage.caliperMm).toFixed(1));
    updateSettingsWithHistory({ spineWidthMm: calculated });
    showToast(`Punggung diperbarui ke ${calculated} mm`);
  };

  // Helper to render PDF page thumbnail via PDF.js
  const renderPdfPageThumb = async (bytes: Uint8Array, pageNumber: number): Promise<string | null> => {
    if (typeof window === 'undefined' || !(window as any).pdfjsLib) return null;
    try {
      const loadingTask = (window as any).pdfjsLib.getDocument({ data: bytes.slice() });
      const pdfObj = await loadingTask.promise;
      if (pageNumber > pdfObj.numPages) return null;
      const page = await pdfObj.getPage(pageNumber);
      const vp = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = vp.width;
      canvas.height = vp.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      return canvas.toDataURL('image/jpeg', 0.92);
    } catch (e) {
      console.warn('PDF.js thumbnail render error:', e);
      return null;
    }
  };

  // Process uploaded files for Separate / Spine / Full Spread
  const processUploadedFile = async (
    file: File,
    type: 'front' | 'back' | 'spine' | 'spread' | 'two_page'
  ) => {
    setErrorMessage(null);
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');

    if (type === 'two_page' && !isPdf) {
      setErrorMessage('Mode 1 PDF 2 Halaman hanya menerima file PDF.');
      return;
    }
    if (!isPdf && !isImage) {
      setErrorMessage('Format file harus berupa PDF, JPG, atau PNG.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      if (type === 'two_page') {
        const doc = await PDFDocument.load(buffer.slice(0), { ignoreEncryption: true });
        if (doc.getPageCount() < 1) {
          setErrorMessage('File PDF kosong.');
          return;
        }
        setFrontDoc(doc);
        setFrontImg(null);
        setFrontFileName(`${file.name} (Hal 1)`);
        const p1 = await renderPdfPageThumb(bytes.slice(), 1);
        if (p1) setFrontPreviewUrl(p1);

        if (doc.getPageCount() >= 2) {
          setBackDoc(doc);
          setBackImg(null);
          setBackFileName(`${file.name} (Hal 2)`);
          const p2 = await renderPdfPageThumb(bytes.slice(), 2);
          if (p2) setBackPreviewUrl(p2);
        } else {
          setBackDoc(null);
          setBackImg(null);
          setBackPreviewUrl(null);
          setBackFileName('');
        }
        showToast('PDF 2 Halaman dimuat!');
        return;
      }

      if (isPdf) {
        const doc = await PDFDocument.load(buffer.slice(0), { ignoreEncryption: true });
        const dataUrl = await renderPdfPageThumb(bytes.slice(), 1);

        if (type === 'front') {
          setFrontDoc(doc);
          setFrontImg(null);
          setFrontFileName(file.name);
          if (dataUrl) setFrontPreviewUrl(dataUrl);
        } else if (type === 'back') {
          setBackDoc(doc);
          setBackImg(null);
          setBackFileName(file.name);
          if (dataUrl) setBackPreviewUrl(dataUrl);
        } else if (type === 'spine') {
          setSpineDoc(doc);
          setSpineImg(null);
          setSpineFileName(file.name);
          if (dataUrl) setSpinePreviewUrl(dataUrl);
        } else {
          setSpreadDoc(doc);
          setSpreadImg(null);
          setSpreadFileName(file.name);
          if (dataUrl) setSpreadPreviewUrl(dataUrl);
        }
      } else {
        const dataUrl = URL.createObjectURL(file);
        const format =
          file.type.includes('png') || file.name.toLowerCase().endsWith('.png') ? 'png' : 'jpg';

        if (type === 'front') {
          setFrontDoc(null);
          setFrontImg({ bytes, format });
          setFrontPreviewUrl(dataUrl);
          setFrontFileName(file.name);
        } else if (type === 'back') {
          setBackDoc(null);
          setBackImg({ bytes, format });
          setBackPreviewUrl(dataUrl);
          setBackFileName(file.name);
        } else if (type === 'spine') {
          setSpineDoc(null);
          setSpineImg({ bytes, format });
          setSpinePreviewUrl(dataUrl);
          setSpineFileName(file.name);
        } else {
          setSpreadDoc(null);
          setSpreadImg({ bytes, format });
          setSpreadPreviewUrl(dataUrl);
          setSpreadFileName(file.name);
        }
      }
    } catch (err: any) {
      setErrorMessage(`Gagal membaca file ${file.name}: ${err.message}`);
    }
  };

  // Add Extra Elements
  const handleAddImageElement = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const dataUrl = URL.createObjectURL(file);
      const format =
        file.type.includes('png') || file.name.toLowerCase().endsWith('.png') ? 'png' : 'jpg';

      // Preserve aspect ratio from actual image dimensions
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
        img.onerror = () => resolve({ w: 1, h: 1 });
        img.src = dataUrl;
      });
      const defaultW = 42;
      const defaultH = Math.max(12, Math.round((defaultW * (dims.h / dims.w)) * 10) / 10);

      pushHistory();
      const newEl: CoverCanvasElement = {
        id: `el_${Date.now()}`,
        type: 'image',
        name: file.name.length > 18 ? `${file.name.substring(0, 15)}...` : file.name,
        xMm: Math.round(settings.paperWidthMm / 2 - defaultW / 2),
        yMm: Math.round(settings.paperHeightMm / 2 - defaultH / 2),
        widthMm: defaultW,
        heightMm: defaultH,
        rotationDeg: 0,
        opacity: 1,
        visible: true,
        locked: false,
        keepAspectRatio: true,
        dataUrl,
        bytes,
        format,
      };
      setExtraElements((prev) => [...prev, newEl]);
      setSelectedIds([newEl.id]);
      setSubTab('elemen');
      showToast('Gambar ditambahkan');
    } catch (err: any) {
      setErrorMessage(`Gagal menambahkan gambar: ${err.message}`);
    }
  };

  const handleAddTextElement = () => {
    pushHistory();
    const newEl: CoverCanvasElement = {
      id: `el_${Date.now()}`,
      type: 'text',
      name: 'Teks Kustom',
      xMm: Math.round(settings.paperWidthMm / 2 - 42),
      yMm: Math.round(settings.paperHeightMm / 2 - 5),
      widthMm: 84,
      heightMm: 10,
      rotationDeg: 0,
      opacity: 1,
      visible: true,
      locked: false,
      text: 'Ketik Teks di Sini',
      fontSizePt: 16,
      fontFamily: 'inter',
      textColor: '#111827',
      textBgColor: 'transparent',
      textAlign: 'center',
      fontBold: true,
      fontItalic: false,
    };
    setExtraElements((prev) => [...prev, newEl]);
    setSelectedIds([newEl.id]);
    setShowPropertiesFloating(true);
    setSubTab('elemen');
  };

  const handleAddBarcodeElement = () => {
    pushHistory();
    const baseStartX = (settings.paperWidthMm - (settings.coverWidthMm * 2 + settings.spineWidthMm)) / 2;
    const baseStartY = (settings.paperHeightMm - settings.coverHeightMm) / 2;
    const newEl: CoverCanvasElement = {
      id: `el_${Date.now()}`,
      type: 'barcode',
      name: 'Barcode ISBN',
      xMm: Math.round(baseStartX + 18),
      yMm: Math.round(baseStartY + 18),
      widthMm: 46,
      heightMm: 26,
      rotationDeg: 0,
      opacity: 1,
      visible: true,
      locked: false,
      text: 'ISBN 978-623-0000-00-0',
      barcodeFgColor: '#000000',
      barcodeBgColor: '#FFFFFF',
    };
    setExtraElements((prev) => [...prev, newEl]);
    setSelectedIds([newEl.id]);
    setSubTab('elemen');
  };

  const handleAddShapeElement = (kind: ShapeKind) => {
    pushHistory();
    const names: Record<ShapeKind, string> = {
      rect: 'Kotak Persegi',
      rounded: 'Kotak Sudut Bulat',
      ellipse: 'Lingkaran / Oval',
      line: 'Garis Pembatas',
    };
    const newEl: CoverCanvasElement = {
      id: `el_${Date.now()}`,
      type: 'shape',
      name: names[kind],
      shapeKind: kind,
      xMm: Math.round(settings.paperWidthMm / 2 - (kind === 'line' ? 35 : 22)),
      yMm: Math.round(settings.paperHeightMm / 2 - (kind === 'line' ? 2 : 16)),
      widthMm: kind === 'line' ? 70 : 44,
      heightMm: kind === 'line' ? 4 : kind === 'ellipse' ? 44 : 32,
      rotationDeg: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fillColor: kind === 'line' ? '#7C5DF2' : '#ECE7FC',
      borderColor: '#7C5DF2',
      borderWidthMm: kind === 'line' ? 1.2 : 0.6,
      cornerRadiusMm: 4,
    };
    setExtraElements((prev) => [...prev, newEl]);
    setSelectedIds([newEl.id]);
    setSubTab('elemen');
  };

  quickAddActionsRef.current = {
    addText: handleAddTextElement,
    addRect: () => handleAddShapeElement('rect'),
    addBarcode: handleAddBarcodeElement,
  };

  // Download Cover PDF
  const handleDownload = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setErrorMessage(null);
    setLastDownload(null);
    setProcessProgress({ percent: 5, message: 'Menyiapkan PDF Cover A3+...' });
    try {
      const coverBytes = await generateCoverPdf({
        settings,
        frontCoverDoc: frontDoc,
        frontCoverImage: frontImg,
        backCoverDoc: backDoc,
        backCoverImage: backImg,
        spineCoverDoc: spineDoc,
        spineCoverImage: spineImg,
        fullSpreadDoc: spreadDoc,
        fullSpreadImage: spreadImg,
        paperBgImage: bgImg,
        extraElements,
        onProgress: (percent, message) => {
          setProcessProgress({ percent, message });
        },
      });
      const fileName = frontFileName
        ? `${frontFileName.replace(/\.[^/.]+$/, '').replace(/\s*\(Hal \d+\)$/, '')}_cover_A3plus.pdf`
        : 'Buku_cover_A3plus.pdf';
      const result = downloadPdfBlob(coverBytes, fileName);
      setLastDownload({ ...result, kind: 'PDF' });
      showToast(`PDF Cover siap (${formatFileSize(result.sizeBytes)})`);
    } catch (err: any) {
      console.error('Gagal export PDF Cover:', err);
      const msg = `Terjadi kesalahan saat memproses Cover: ${err?.message || 'Unknown error'}`;
      setErrorMessage(msg);
      showToast('Gagal export PDF Cover');
    } finally {
      setIsProcessing(false);
      setProcessProgress({ percent: 0, message: '' });
    }
  };

  const handlePaperChange = (presetKey: string) => {
    const preset = COVER_PAPER_PRESETS[presetKey];
    if (preset) {
      updateSettingsWithHistory({
        paperKey: presetKey as any,
        paperWidthMm: preset.widthMm,
        paperHeightMm: preset.heightMm,
      });
    }
  };

  const handleResetDefaults = () => {
    pushHistory();
    onSettingsChange({
      inputMode: 'separate',
      paperKey: 'A3_PLUS',
      paperWidthMm: 483,
      paperHeightMm: 329,
      coverWidthMm: 165,
      coverHeightMm: 215,
      safeWidthMm: 156,
      safeHeightMm: 205,
      safeMarginXMm: 4.5,
      safeMarginYMm: 5.0,
      fitMode: 'safe_area',
      spineWidthMm: 12.5,
      spineUploadMode: 'color_text',
      spineColor: '#FFFFFF',
      spineTextColor: '#1F2937',
      spineTitle: '',
      spineFontSizePt: 13,
      spineTextRotation: '270',
      showCropMarks: true,
      showFoldMarks: true,
      drawSpineBoundaryLines: false,
      frontCoverOffsetXmm: 0,
      frontCoverOffsetYmm: 0,
      frontCoverVisible: true,
      frontCoverLocked: false,
      backCoverOffsetXmm: 0,
      backCoverOffsetYmm: 0,
      backCoverVisible: true,
      backCoverLocked: false,
      spineOffsetXmm: 0,
      spineOffsetYmm: 0,
      spineVisible: true,
      spineLocked: false,
      paperBgMode: 'solid',
      paperBgColor: '#FFFFFF',
      paperBgColor2: '#E2E8F0',
      paperBgGradientAngle: 135,
      paperBgVisible: true,
      paperBgLocked: false,
    });
    setBgImg(null);
    setBgPreviewUrl(null);
    setBgFileName('');
    setExtraElements([]);
    setSelectedIds([]);
    showToast('Layout direset ke default A3+');
  };

  const totalSpreadWidthMm = settings.coverWidthMm * 2 + settings.spineWidthMm;
  const singleSelectedId = selectedIds.length === 1 ? selectedIds[0] : null;
  const singleExtra = singleSelectedId
    ? extraElements.find((el) => el.id === singleSelectedId) || null
    : null;
  const hasSelectedExtra = selectedIds.some((id) => !id.startsWith('cover_') && id !== 'canvas_bg');
  const hasImageSelection = extraElements.some(
    (el) => selectedIds.includes(el.id) && el.type === 'image'
  );
  const hasTextSelection = extraElements.some(
    (el) => selectedIds.includes(el.id) && el.type === 'text'
  );

  // Apply Photoshop workspace presets
  const handleWorkspaceChange = (ws: WorkspacePreset) => {
    setWorkspace(ws);
    if (ws === 'minimal') {
      setShowRightDock(false);
      setShowPropertiesFloating(false);
    } else if (ws === 'cover_print') {
      setShowRightDock(true);
      setShowPropertiesFloating(false);
      setRightTopTab('upload');
      setRightBottomTab('layers');
    } else if (ws === 'color_grade') {
      setShowRightDock(true);
      setShowPropertiesFloating(true);
      setRightTopTab('color');
      setRightBottomTab('layers');
    } else {
      setShowRightDock(true);
      setShowPropertiesFloating(true);
      setRightTopTab('color');
      setRightBottomTab('layers');
    }
  };

  // Apply Color Panel / Foreground swatch to active layer
  const handleApplyColor = (hex: string, slot: 'fill' | 'stroke' | 'text' | 'bg') => {
    if (singleExtra) {
      if (singleExtra.type === 'text') {
        handleUpdateElementWithHistory(
          singleExtra.id,
          slot === 'text' ? { textColor: hex } : { textBgColor: hex }
        );
      } else if (singleExtra.type === 'shape') {
        handleUpdateElementWithHistory(
          singleExtra.id,
          slot === 'fill' ? { fillColor: hex } : { borderColor: hex }
        );
      } else if (singleExtra.type === 'barcode') {
        handleUpdateElementWithHistory(
          singleExtra.id,
          slot === 'fill' ? { barcodeFgColor: hex } : { barcodeBgColor: hex }
        );
      }
      showToast(`Warna ${hex} diterapkan`);
    } else if (singleSelectedId === 'cover_spine') {
      updateSettingsWithHistory(
        slot === 'bg' ? { spineColor: hex } : { spineTextColor: hex }
      );
      showToast(`Warna punggung ${hex} diterapkan`);
    }
  };

  const colorTargetType: 'text' | 'shape' | 'barcode' | 'spine' | 'other' =
    singleExtra?.type === 'text'
      ? 'text'
      : singleExtra?.type === 'shape'
        ? 'shape'
        : singleExtra?.type === 'barcode'
          ? 'barcode'
          : singleSelectedId === 'cover_spine'
            ? 'spine'
            : 'other';

  const canGroupCount = extraElements.filter((el) => selectedIds.includes(el.id)).length;
  const canUngroupNow = extraElements.some((el) => selectedIds.includes(el.id) && el.groupId);
  const filteredExtraLayers = [...extraElements]
    .reverse()
    .filter((el) => {
      if (layerKindFilter !== 'all' && el.type !== layerKindFilter) return false;
      return layerFilterText.trim()
        ? el.name.toLowerCase().includes(layerFilterText.toLowerCase())
        : true;
    });

  const handleAddSolidFillLayer = () => {
    pushHistory();
    const newEl: CoverCanvasElement = {
      id: `el_${Date.now()}`,
      type: 'shape',
      shapeKind: 'rect',
      name: 'Layer Warna',
      xMm: Math.round(settings.paperWidthMm / 2 - 40),
      yMm: Math.round(settings.paperHeightMm / 2 - 25),
      widthMm: 80,
      heightMm: 50,
      rotationDeg: 0,
      opacity: 0.85,
      visible: true,
      locked: false,
      fillColor: fgColor && fgColor !== '#000000' ? fgColor : '#7C5DF2',
      borderColor: 'transparent',
      borderWidthMm: 0,
    };
    setExtraElements((prev) => [...prev, newEl]);
    setSelectedIds([newEl.id]);
    setShowPropertiesFloating(true);
    showToast('Layer Warna baru ditambahkan');
  };

  const hasLayerFX = (st?: CoverLayerStyle) =>
    !!st &&
    (!!st.shadowEnabled ||
      !!st.glowEnabled ||
      !!st.strokeEnabled ||
      (st.filterBrightness ?? 100) !== 100 ||
      (st.filterContrast ?? 100) !== 100 ||
      (st.filterSaturation ?? 100) !== 100 ||
      (st.filterGrayscale ?? 0) > 0 ||
      (st.filterSepia ?? 0) > 0 ||
      (st.filterBlurPx ?? 0) > 0);

  const selectedCoverId =
    singleSelectedId === 'cover_front' ||
    singleSelectedId === 'cover_back' ||
    singleSelectedId === 'cover_spine'
      ? singleSelectedId
      : null;

  const activeLayerStyleObj: CoverLayerStyle = singleExtra
    ? singleExtra
    : selectedCoverId === 'cover_front'
      ? settings.frontCoverStyle || {}
      : selectedCoverId === 'cover_back'
        ? settings.backCoverStyle || {}
        : selectedCoverId === 'cover_spine'
          ? settings.spineStyle || {}
          : {};

  const canBlendOpacity = Boolean(singleExtra || selectedCoverId);

  const openLayerStyleFor = (targetId?: string) => {
    const id =
      targetId ||
      singleExtra?.id ||
      selectedCoverId ||
      'cover_front';
    setSelectedIds([id]);
    setFxModalTargetId(id);
  };

  const psInputCls =
    'bg-[#383838] border border-[#272727] rounded-[2px] px-1.5 py-[3px] text-[11px] text-[#EDEDED] tabular-nums focus:outline-hidden focus:border-[#68B2F8]';
  const psBtnCls =
    'bg-[#474747] hover:bg-[#5E5E5E] border border-[#2B2B2B] rounded-[2px] text-[#EAEAEA] text-[10.5px] transition-colors disabled:opacity-35 disabled:pointer-events-none';

  const docTitle = frontFileName
    ? frontFileName.replace(/\s*\(Hal \d+\)$/, '')
    : 'Cover_A3+.pdf';

  return (
    <div
      className={
        isFullEditor
          ? 'fixed inset-0 z-[100] w-screen h-screen rounded-none overflow-hidden flex flex-col bg-[#282828] text-[#E6E6E6] select-none'
          : 'w-full h-[680px] min-h-[580px] rounded-2xl overflow-hidden flex flex-col bg-[#282828] text-[#E6E6E6] border border-[#2B2B2B] shadow-xl select-none'
      }
    >
      {/* Always-mounted hidden file inputs so Menu Bar / Toolbox always work */}
      <input
        ref={projectLoadInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleLoadProjectFile}
        className="hidden"
      />
      <input
        ref={frontInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processUploadedFile(f, 'front');
        }}
        className="hidden"
      />
      <input
        ref={backInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processUploadedFile(f, 'back');
        }}
        className="hidden"
      />
      <input
        ref={twoPageInputRef}
        type="file"
        accept="application/pdf"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processUploadedFile(f, 'two_page');
        }}
        className="hidden"
      />
      <input
        ref={spineInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processUploadedFile(f, 'spine');
        }}
        className="hidden"
      />
      <input
        ref={spreadInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processUploadedFile(f, 'spread');
        }}
        className="hidden"
      />
      <input
        ref={bgInputRef}
        type="file"
        accept="image/png,image/jpeg"
        onChange={handleUploadBgImage}
        className="hidden"
      />
      <input
        ref={extraImgInputRef}
        type="file"
        accept="image/png,image/jpeg"
        onChange={handleAddImageElement}
        className="hidden"
      />

      {/* 1. TOP PHOTOSHOP CS6 MENU BAR */}
      <StudioMenuBar
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        hasSelection={selectedIds.length > 0}
        hasExtraSelection={hasSelectedExtra}
        hasImageSelection={hasImageSelection}
        hasTextSelection={hasTextSelection}
        canGroup={canGroupCount >= 2}
        canUngroup={canUngroupNow}
        canDistribute={canGroupCount >= 3}
        hasClipboard={hasClipboard}
        showGuides={showGuides}
        showGrid={showGrid}
        showRulers={showRulers}
        snapEnabled={snapEnabled}
        colorMode={colorMode}
        zoom={zoom}
        workspace={workspace}
        showPropertiesFloating={showPropertiesFloating}
        showRightDock={showRightDock}
        isFullEditor={isFullEditor}
        isExporting={isProcessing}
        onSwitchToInterior={onSwitchToInterior}
        onOpenGuide={onOpenGuide}
        onWorkspaceChange={handleWorkspaceChange}
        onTogglePropertiesFloating={() => setShowPropertiesFloating((v) => !v)}
        onToggleRightDock={() => setShowRightDock((v) => !v)}
        onToggleFullEditor={() => setIsFullEditor((v) => !v)}
        onOpenRightPanel={(section) => {
          setShowRightDock(true);
          if (
            section === 'color' ||
            section === 'swatches' ||
            section === 'upload' ||
            section === 'ukuran'
          ) {
            setRightTopTab(section);
          } else {
            setRightBottomTab(section);
          }
        }}
        onNewReset={handleResetDefaults}
        onImportFront={() => frontInputRef.current?.click()}
        onImportBack={() => backInputRef.current?.click()}
        onImportBgImage={() => bgInputRef.current?.click()}
        onImportImage={() => extraImgInputRef.current?.click()}
        onSaveProject={handleSaveProject}
        onLoadProject={() => projectLoadInputRef.current?.click()}
        onExportPng={handleExportPng}
        onExportPdf={handleDownload}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onCut={handleCut}
        onCopy={handleCopy}
        onPaste={handlePaste}
        onDuplicate={handleDuplicateSelected}
        onSelectAll={handleSelectAll}
        onSelectCoversOnly={handleSelectCoversOnly}
        onSelectExtrasOnly={handleSelectExtrasOnly}
        onDeselect={() => setSelectedIds([])}
        onDelete={handleDeleteSelected}
        onLockAll={handleLockAll}
        onUnlockAll={handleUnlockAll}
        onOpenBackgroundPanel={() => {
          setSelectedIds(['canvas_bg']);
          setShowPropertiesFloating(true);
        }}
        onOpenSizePanel={() => {
          setShowRightDock(true);
          setRightTopTab('ukuran');
        }}
        onResetCoverPositions={handleResetCoverPositions}
        onAddText={handleAddTextElement}
        onAddShapeKind={(kind) => {
          handleAddShapeElement(kind);
          setShowPropertiesFloating(true);
        }}
        onAddBarcode={handleAddBarcodeElement}
        onTextFormat={handleTextFormat}
        onOpenTextProperties={() => {
          setShowPropertiesFloating(true);
          const alreadyText = extraElements.some(
            (el) => selectedIds.includes(el.id) && el.type === 'text'
          );
          if (!alreadyText) {
            const firstText = [...extraElements].reverse().find((el) => el.type === 'text');
            if (firstText) {
              setSelectedIds([firstText.id]);
            } else {
              handleAddTextElement();
            }
          }
        }}
        onOpenFilterProperties={() => {
          setShowPropertiesFloating(true);
          const alreadyImg = extraElements.some(
            (el) => selectedIds.includes(el.id) && el.type === 'image'
          );
          if (!alreadyImg) {
            const firstImg = [...extraElements].reverse().find((el) => el.type === 'image');
            if (firstImg) {
              setSelectedIds([firstImg.id]);
            } else {
              openLayerStyleFor('cover_front');
            }
          }
        }}
        onOpenLayerStyle={() => openLayerStyleFor()}
        onApplyFilterPreset={handleApplyFilterPreset}
        onAlign={handleAlign}
        onDistribute={handleDistribute}
        onRotate={handleRotateSelected}
        onFlip={handleFlipSelected}
        onGroup={handleGroup}
        onUngroup={handleUngroup}
        onOrder={handleOrderSelected}
        onToggleGuides={() => setShowGuides((v) => !v)}
        onToggleGrid={() => setShowGrid((v) => !v)}
        onToggleRulers={() => setShowRulers((v) => !v)}
        onToggleSnap={() => setSnapEnabled((v) => !v)}
        onColorModeChange={setColorMode}
        onSetZoom={setZoom}
      />

      {/* 2. CONTEXTUAL OPTIONS BAR (Exact Photoshop CS6 toolbar beneath menus) */}
      <div className="h-[34px] px-2 bg-[#4B4B4B] border-b border-[#292929] flex items-center gap-2 overflow-x-auto shrink-0 text-[11px]">
        {/* Active Tool Badge & Contextual Options */}
        <div className="flex items-center gap-1.5 pr-2 border-r border-[#363636] text-[#DCDCDC] shrink-0">
          {activeTool === 'hand' ? (
            <span className="flex items-center gap-1 px-1.5 py-0.5 bg-[#3A6EA5] text-white rounded-[2px] text-[10px] font-medium">
              <Hand className="w-3 h-3" /> Geser Kanvas
            </span>
          ) : activeTool === 'zoom' ? (
            <div className="flex items-center gap-1">
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-[#3A6EA5] text-white rounded-[2px] text-[10px] font-medium">
                <ZoomIn className="w-3 h-3" /> Zoom
              </span>
              <button type="button" onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))} className={`${psBtnCls} px-1.5 h-[20px]`}>−</button>
              <span className="tabular-nums text-[10px] min-w-[30px] text-center">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))} className={`${psBtnCls} px-1.5 h-[20px]`}>+</button>
              <button type="button" onClick={() => setZoom(0.85)} className={`${psBtnCls} px-1.5 h-[20px]`}>Fit</button>
              <button type="button" onClick={() => setZoom(1)} className={`${psBtnCls} px-1.5 h-[20px]`}>100%</button>
            </div>
          ) : activeTool === 'eyedropper' ? (
            <div className="flex items-center gap-1.5">
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-[#3A6EA5] text-white rounded-[2px] text-[10px] font-medium">
                <Pipette className="w-3 h-3" /> Pipet
              </span>
              <span className="w-4 h-4 rounded-[2px] border border-white/60 inline-block" style={{ backgroundColor: fgColor }} />
              <span className="tabular-nums text-[10px]">{fgColor}</span>
              <button type="button" onClick={() => handleApplyPaperBgColor(fgColor)} className={`${psBtnCls} px-1.5 h-[20px]`}>Jadikan Latar</button>
            </div>
          ) : (
            <MousePointer2 className="w-3.5 h-3.5 text-[#E8E8E8]" />
          )}
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={snapEnabled}
              onChange={(e) => setSnapEnabled(e.target.checked)}
              className="accent-[#68B2F8] w-3 h-3"
            />
            <span className="text-[10.5px]">Auto-Snap:</span>
          </label>
          <select
            value={autoSelectMode}
            onChange={(e) => setAutoSelectMode(e.target.value as 'layer' | 'group')}
            className="h-[20px] px-1.5 bg-[#3B3B3B] border border-[#272727] rounded-[2px] text-[10.5px] text-[#E8E8E8]"
            title="Mode Seleksi Otomatis"
          >
            <option value="group">Group</option>
            <option value="layer">Layer</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setSelectedIds(['canvas_bg']);
              setShowPropertiesFloating(true);
            }}
            className="h-[20px] px-2 bg-[#3B3B3B] hover:bg-[#525252] border border-[#272727] rounded-[2px] text-[10px] text-[#EAEAEA] flex items-center gap-1"
            title="Ganti Latar Belakang Kanvas"
          >
            <span
              className="w-2.5 h-2.5 rounded-[1px] border border-white/50 inline-block"
              style={
                settings.paperBgMode === 'gradient'
                  ? { background: `linear-gradient(135deg, ${settings.paperBgColor || '#FFFFFF'}, ${settings.paperBgColor2 || '#CBD5E1'})` }
                  : settings.paperBgMode === 'transparent' || settings.paperBgVisible === false
                    ? { backgroundImage: 'linear-gradient(45deg, #999 25%, transparent 25%), linear-gradient(-45deg, #999 25%, transparent 25%)', backgroundSize: '6px 6px', backgroundColor: '#FFF' }
                    : { backgroundColor: settings.paperBgColor || '#FFFFFF' }
              }
            />
            Latar
          </button>
          <label className="hidden md:flex items-center gap-1 cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={showGuides}
              onChange={(e) => setShowGuides(e.target.checked)}
              className="accent-[#68B2F8] w-3 h-3"
            />
            <span className="text-[10.5px]">Panduan</span>
          </label>
        </div>

        {/* 6 Align + 2 Distribute Icons (Exact Photoshop CS6 Cluster) */}
        <div className="flex items-center gap-0.5 pr-2 border-r border-[#363636] shrink-0">
          {[
            { m: 'top' as const, icon: AlignStartHorizontal, title: 'Rata Atas' },
            { m: 'centerV' as const, icon: AlignCenterHorizontal, title: 'Tengah Vertikal' },
            { m: 'bottom' as const, icon: AlignEndHorizontal, title: 'Rata Bawah' },
            { m: 'left' as const, icon: AlignStartVertical, title: 'Rata Kiri' },
            { m: 'centerH' as const, icon: AlignCenterVertical, title: 'Tengah Horizontal' },
            { m: 'right' as const, icon: AlignEndVertical, title: 'Rata Kanan' },
            { m: 'centerPaper' as const, icon: Crosshair, title: 'Pusatkan di Kertas A3+' },
          ].map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.m}
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => handleAlign(a.m)}
                className="w-[22px] h-[22px] flex items-center justify-center rounded-[2px] text-[#DCDCDC] hover:bg-[#646464] disabled:opacity-30 disabled:pointer-events-none"
                title={a.title}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
          <button
            type="button"
            disabled={canGroupCount < 3}
            onClick={() => handleDistribute('h')}
            className="w-[22px] h-[22px] flex items-center justify-center rounded-[2px] text-[#DCDCDC] hover:bg-[#646464] disabled:opacity-30 disabled:pointer-events-none"
            title="Distribusi Horizontal"
          >
            <AlignHorizontalDistributeCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={canGroupCount < 3}
            onClick={() => handleDistribute('v')}
            className="w-[22px] h-[22px] flex items-center justify-center rounded-[2px] text-[#DCDCDC] hover:bg-[#646464] disabled:opacity-30 disabled:pointer-events-none"
            title="Distribusi Vertikal"
          >
            <AlignVerticalDistributeCenter className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* History, Transform & Group Quick Actions */}
        <div className="flex items-center gap-1 pr-2 border-r border-[#363636] shrink-0">
          <button
            type="button"
            disabled={past.length === 0}
            onClick={handleUndo}
            className={`${psBtnCls} h-[22px] px-1.5 flex items-center gap-1`}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3 h-3" />
            {past.length > 0 && <span className="tabular-nums text-[9.5px]">{past.length}</span>}
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={handleRedo}
            className={`${psBtnCls} h-[22px] w-[22px] flex items-center justify-center`}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={canGroupCount < 2}
            onClick={handleGroup}
            className={`${psBtnCls} h-[22px] w-[22px] flex items-center justify-center`}
            title="Group (Ctrl+G)"
          >
            <Group className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={!canUngroupNow}
            onClick={handleUngroup}
            className={`${psBtnCls} h-[22px] w-[22px] flex items-center justify-center`}
            title="Ungroup (Ctrl+U)"
          >
            <Ungroup className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={!hasSelectedExtra}
            onClick={() => handleFlipSelected('x')}
            className={`${psBtnCls} h-[22px] w-[22px] flex items-center justify-center`}
            title="Flip Horizontal"
          >
            <FlipHorizontal2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={!hasSelectedExtra}
            onClick={() => handleRotateSelected(90)}
            className={`${psBtnCls} h-[22px] w-[22px] flex items-center justify-center`}
            title="Putar +90°"
          >
            <RotateCw className="w-3 h-3" />
          </button>
        </div>

        {/* View Toggles */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`h-[22px] px-1.5 rounded-[2px] border text-[10px] flex items-center gap-1 ${
              showGrid
                ? 'bg-[#363636] border-[#68B2F8] text-[#9AD0FF]'
                : 'bg-[#474747] border-[#2B2B2B] text-[#CFCFCF] hover:bg-[#5B5B5B]'
            }`}
            title="Tampilkan Grid 5/10 mm"
          >
            <Grid className="w-3 h-3" /> Grid
          </button>
          <button
            type="button"
            onClick={() => setShowRulers((v) => !v)}
            className={`h-[22px] px-1.5 rounded-[2px] border text-[10px] flex items-center gap-1 ${
              showRulers
                ? 'bg-[#363636] border-[#68B2F8] text-[#9AD0FF]'
                : 'bg-[#474747] border-[#2B2B2B] text-[#CFCFCF] hover:bg-[#5B5B5B]'
            }`}
            title="Tampilkan Penggaris"
          >
            <Ruler className="w-3 h-3" /> Penggaris
          </button>
          <select
            value={colorMode}
            onChange={(e) => setColorMode(e.target.value as PreviewColorMode)}
            className="h-[22px] px-1.5 bg-[#3B3B3B] border border-[#272727] rounded-[2px] text-[10px] text-[#E6E6E6]"
            title="Mode Warna Preview"
          >
            <option value="normal">RGB/8</option>
            <option value="grayscale">Grayscale</option>
            <option value="print_contrast">Kontras Cetak</option>
          </select>
        </div>

        {/* Right: Quick Export status */}
        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          {toastMsg && (
            <span className="px-2 py-0.5 bg-[#2A2A2A] border border-[#68B2F8]/50 text-[#9AD0FF] text-[10px] rounded-[2px]">
              {toastMsg}
            </span>
          )}
          {isProcessing && (
            <span className="flex items-center gap-1 text-[10px] text-[#9AD0FF]">
              <Loader2 className="w-3 h-3 animate-spin" />
              {processProgress.message || 'Merender...'}
            </span>
          )}
        </div>
      </div>

      {/* 3. MAIN PHOTOSHOP CS6 WORKSPACE */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* LEFT VERTICAL TOOLBOX (Photoshop CS6 #535353 narrow dock) */}
        <aside className="w-[40px] bg-[#535353] border-r border-[#2B2B2B] flex flex-col items-center py-1 shrink-0 overflow-y-auto ps-scroll">
          <div className="w-full flex items-center justify-end px-1 pb-1 mb-1 border-b border-[#3D3D3D]">
            <ChevronsRight className="w-3 h-3 text-[#C2C2C2]" />
          </div>

          <div className="flex flex-col items-center gap-[2px] w-full px-1">
            {[
              { id: 'move', icon: MousePointer2, title: 'Move / Seleksi (V)', fn: () => setActiveTool('move') },
              { id: 'crop', icon: Crop, title: 'Ukuran Kertas & Potong (C)', fn: () => { setActiveTool('crop'); setShowRightDock(true); setRightTopTab('ukuran'); } },
              { id: 'eyedropper', icon: Pipette, title: 'Pemilih Warna (I)', fn: () => { setActiveTool('eyedropper'); setShowRightDock(true); setRightTopTab('color'); } },
              { id: 'upload_cover', icon: Upload, title: 'Upload Desain Cover & Punggung', fn: () => { setActiveTool('upload_cover'); setShowRightDock(true); setRightTopTab('upload'); } },
              { id: 'image', icon: ImageIcon, title: 'Place Gambar / Logo', fn: () => { setActiveTool('image'); extraImgInputRef.current?.click(); } },
              { id: 'text', icon: Type, title: 'Teks Horizontal Inter (T)', fn: () => { setActiveTool('text'); handleAddTextElement(); setShowPropertiesFloating(true); } },
              { id: 'rect', icon: Square, title: 'Kotak / Rectangle (U)', fn: () => { setActiveTool('rect'); handleAddShapeElement('rect'); setShowPropertiesFloating(true); } },
              { id: 'rounded', icon: RectangleHorizontal, title: 'Kotak Sudut Bulat', fn: () => { setActiveTool('rounded'); handleAddShapeElement('rounded'); setShowPropertiesFloating(true); } },
              { id: 'ellipse', icon: Circle, title: 'Elips / Lingkaran', fn: () => { setActiveTool('ellipse'); handleAddShapeElement('ellipse'); setShowPropertiesFloating(true); } },
              { id: 'line', icon: Minus, title: 'Garis Lurus', fn: () => { setActiveTool('line'); handleAddShapeElement('line'); setShowPropertiesFloating(true); } },
              { id: 'barcode', icon: Barcode, title: 'Barcode ISBN (B)', fn: () => { setActiveTool('barcode'); handleAddBarcodeElement(); setShowPropertiesFloating(true); } },
              { id: 'hand', icon: Hand, title: 'Geser Area / Pan (H)', fn: () => { setActiveTool('hand'); showToast('Mode Geser Kanvas (seret untuk pan)'); } },
              { id: 'zoom', icon: ZoomIn, title: 'Zoom Kanvas (Z) — Klik: +, Alt+Klik: −', fn: () => { setActiveTool('zoom'); showToast('Mode Zoom (Klik: +, Alt+Klik: −)'); } },
            ].map((tool) => {
              const Icon = tool.icon;
              const isAct = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={tool.fn}
                  title={tool.title}
                  className={`w-[28px] h-[25px] flex items-center justify-center rounded-[2px] border transition-colors ${
                    isAct
                      ? 'bg-[#363636] border-[#252525] text-white shadow-inner'
                      : 'border-transparent text-[#DCDCDC] hover:bg-[#666666]'
                  }`}
                >
                  <Icon className="w-[15px] h-[15px]" />
                </button>
              );
            })}
          </div>

          <div className="w-6 border-t border-[#3E3E3E] my-2" />

          {/* Iconic Photoshop Overlapping Foreground / Background Color Swatches */}
          <div className="flex flex-col items-center gap-1 mt-auto pb-1.5">
            <div className="relative w-[28px] h-[28px]">
              <button
                type="button"
                onClick={() => { setShowRightDock(true); setRightTopTab('color'); }}
                title="Warna Latar (Background)"
                className="absolute bottom-0 right-0 w-[18px] h-[18px] border border-[#242424] shadow-sm"
                style={{ backgroundColor: bgColor }}
              />
              <button
                type="button"
                onClick={() => { setShowRightDock(true); setRightTopTab('color'); }}
                title="Warna Depan (Foreground) — Klik buka panel Color"
                className="absolute top-0 left-0 w-[18px] h-[18px] border border-white/80 shadow-md"
                style={{ backgroundColor: fgColor }}
              />
            </div>
            <div className="flex items-center gap-1 text-[9px] text-[#CFCFCF]">
              <button
                type="button"
                onClick={() => { setFgColor('#000000'); setBgColor('#FFFFFF'); }}
                title="Default Hitam / Putih"
                className="hover:text-white px-0.5"
              >
                D
              </button>
              <button
                type="button"
                onClick={() => { const t = fgColor; setFgColor(bgColor); setBgColor(t); }}
                title="Tukar Warna"
                className="hover:text-white px-0.5"
              >
                ⇄
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              title="Toggle Panduan Area Aman / Quick Mask"
              className={`w-[26px] h-[22px] flex items-center justify-center rounded-[2px] border mt-0.5 ${
                showGuides
                  ? 'bg-[#363636] border-[#68B2F8] text-[#9AD0FF]'
                  : 'border-transparent text-[#CFCFCF] hover:bg-[#666666]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>

        {/* CENTER DOCUMENT COLUMN (Tabs + Pasteboard + Status Bar + Floating Properties) */}
        <div className="relative flex-1 min-w-0 flex flex-col bg-[#282828]">
          {/* Document Tab Strip */}
          <div className="h-[25px] bg-[#363636] border-b border-[#222222] flex items-center shrink-0 overflow-x-auto">
            {onSwitchToInterior && (
              <button
                type="button"
                onClick={onSwitchToInterior}
                className="h-full px-3 flex items-center gap-1.5 text-[10.5px] text-[#B8B8B8] hover:text-white bg-[#3E3E3E] hover:bg-[#4B4B4B] border-r border-[#242424] whitespace-nowrap transition-colors"
                title="Buka Tab Layout Isi Buku (F4 Cut & Stack)"
              >
                <BookOpen className="w-3 h-3 opacity-80" />
                <span>Isi_Buku_F4.pdf</span>
                {interiorTotalPages > 0 && (
                  <span className="text-[9.5px] text-[#9AD0FF] tabular-nums">({interiorTotalPages} hal)</span>
                )}
              </button>
            )}
            <div className="h-full px-3 flex items-center gap-2 text-[10.5px] font-medium text-[#F0F0F0] bg-[#535353] border-r border-[#242424] whitespace-nowrap tabular-nums">
              <span>
                {docTitle} @ {Math.round(zoom * 100)}% ({colorMode === 'grayscale' ? 'Gray/8' : 'CMYK/8'})
              </span>
              {syncedSpineMm !== null && (
                <span className="text-[9.5px] text-[#86EFAC]">• Spine {syncedSpineMm}mm</span>
              )}
            </div>
          </div>

          {/* Error Toast Banner */}
          {errorMessage && (
            <div className="px-3 py-1.5 bg-[#5C1A1A] border-b border-[#8B2C2C] text-[#FEE2E2] text-[11px] flex items-center justify-between gap-2 shrink-0">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0" />
                {errorMessage}
              </span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="p-0.5 hover:bg-black/20 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live Dark Pasteboard Canvas */}
          <CoverPreviewCanvas
            settings={settings}
            onSettingsChange={onSettingsChange}
            frontPreviewUrl={frontPreviewUrl}
            backPreviewUrl={backPreviewUrl}
            spinePreviewUrl={spinePreviewUrl}
            fullSpreadPreviewUrl={spreadPreviewUrl}
            extraElements={extraElements}
            selectedIds={selectedIds}
            onSelectIds={setSelectedIds}
            onUpdateElement={handleUpdateElement}
            onUpdateElementsBatch={handleUpdateElementsBatch}
            onBeforeMutate={pushHistory}
            showGuides={showGuides}
            showGrid={showGrid}
            showRulers={showRulers}
            snapEnabled={snapEnabled}
            zoom={zoom}
            colorMode={colorMode}
            activeTool={activeTool}
            autoSelectMode={autoSelectMode}
            bgImageUrl={bgPreviewUrl}
            onEyedropperPick={(hex) => {
              setFgColor(hex);
              showToast(`Warna diambil: ${hex}`);
            }}
            onZoomChange={setZoom}
            onCursorMove={setCursorCoords}
            canvasExportRef={canvasExportRef}
          />

          {/* FLOATING PROPERTIES PANEL (Exact Photoshop CS6 top-right overlay!) */}
          {showPropertiesFloating && (
            <div className="hidden lg:flex flex-col absolute top-[34px] right-[10px] w-[246px] max-h-[calc(100%-70px)] bg-[#535353] border border-[#242424] shadow-[0_12px_32px_rgba(0,0,0,0.6)] z-30">
              <div className="h-[23px] px-2 bg-[#444444] border-b border-[#2D2D2D] flex items-center justify-between shrink-0">
                <span className="text-[10.5px] font-semibold text-[#EAEAEA]">Properties</span>
                <button
                  type="button"
                  onClick={() => setShowPropertiesFloating(false)}
                  className="text-[#CFCFCF] hover:text-white"
                  title="Tutup panel Properties"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-2.5 overflow-y-auto ps-scroll space-y-2.5 text-[11px] text-[#E2E2E2]">
                {selectedIds.length === 0 && (
                  <div className="py-5 text-center space-y-2 text-[#C4C4C4]">
                    <div className="font-medium text-[#E0E0E0]">Tidak Ada Properti</div>
                    <p className="text-[10px] text-[#A8A8A8] leading-relaxed">
                      Pilih layer di kanvas atau panel Layers untuk mengubah ukuran, posisi, warna, latar, & filter.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedIds(['canvas_bg'])}
                        className={`${psBtnCls} px-2 py-1 text-[10px]`}
                      >
                        Ganti Latar
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowRightDock(true); setRightTopTab('upload'); }}
                        className={`${psBtnCls} px-2 py-1 text-[10px]`}
                      >
                        Upload Cover
                      </button>
                      <button
                        type="button"
                        onClick={handleAddTextElement}
                        className={`${psBtnCls} px-2 py-1 text-[10px]`}
                      >
                        + Teks
                      </button>
                    </div>
                  </div>
                )}

                {/* Canvas / Paper Background Layer Editor */}
                {singleSelectedId === 'canvas_bg' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">Latar Belakang Kanvas</span>
                      <button
                        type="button"
                        onClick={() => updateSettingsWithHistory({ paperBgMode: 'solid', paperBgColor: '#FFFFFF', paperBgVisible: true })}
                        className="text-[9.5px] text-[#8FC5FF] hover:underline"
                      >
                        Putih
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {([
                        { k: 'solid' as PaperBgMode, label: 'Solid' },
                        { k: 'gradient' as PaperBgMode, label: 'Gradien' },
                        { k: 'transparent' as PaperBgMode, label: 'Kosong' },
                        { k: 'image' as PaperBgMode, label: 'Gambar' },
                      ]).map((m) => (
                        <button
                          key={m.k}
                          type="button"
                          onClick={() => updateSettingsWithHistory({ paperBgMode: m.k, paperBgVisible: true })}
                          className={`py-1 px-1 rounded-[2px] border text-[9.5px] font-medium ${
                            (settings.paperBgMode || 'solid') === m.k
                              ? 'bg-[#3A6EA5] border-[#22456B] text-white'
                              : 'bg-[#424242] border-[#2C2C2C] text-[#DCDCDC] hover:bg-[#595959]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {(settings.paperBgMode || 'solid') === 'solid' && (
                      <div className="space-y-2">
                        <label className="flex items-center justify-between bg-[#383838] px-2 py-1 border border-[#272727] rounded-[2px] text-[10px]">
                          <span>Warna Latar</span>
                          <div className="flex items-center gap-1.5">
                            <span className="tabular-nums text-[#CFCFCF]">{(settings.paperBgColor || '#FFFFFF').toUpperCase()}</span>
                            <input
                              type="color"
                              value={settings.paperBgColor || '#FFFFFF'}
                              onChange={(e) => onSettingsChange({ ...settings, paperBgColor: e.target.value, paperBgVisible: true })}
                              className="w-6 h-4 border-0 bg-transparent cursor-pointer"
                            />
                          </div>
                        </label>
                        <div>
                          <div className="text-[9.5px] text-[#B8B8B8] mb-1">Preset Warna Buku</div>
                          <div className="grid grid-cols-6 gap-1">
                            {['#FFFFFF', '#F8F4EC', '#1E293B', '#0F172A', '#1E3A8A', '#7C2D12', '#14532D', '#4C1D95', '#831843', '#334155', '#E2E8F0', '#FEF3C7'].map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => handleApplyPaperBgColor(hex)}
                                className={`h-5 rounded-[2px] border ${
                                  (settings.paperBgColor || '#FFFFFF').toUpperCase() === hex ? 'border-white ring-1 ring-[#68B2F8]' : 'border-[#252525]'
                                }`}
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {settings.paperBgMode === 'gradient' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="flex items-center justify-between bg-[#383838] px-1.5 py-1 border border-[#272727] rounded-[2px] text-[10px]">
                            <span>Warna 1</span>
                            <input
                              type="color"
                              value={settings.paperBgColor || '#FFFFFF'}
                              onChange={(e) => onSettingsChange({ ...settings, paperBgColor: e.target.value })}
                              className="w-5 h-4 border-0 bg-transparent cursor-pointer"
                            />
                          </label>
                          <label className="flex items-center justify-between bg-[#383838] px-1.5 py-1 border border-[#272727] rounded-[2px] text-[10px]">
                            <span>Warna 2</span>
                            <input
                              type="color"
                              value={settings.paperBgColor2 || '#E2E8F0'}
                              onChange={(e) => onSettingsChange({ ...settings, paperBgColor2: e.target.value })}
                              className="w-5 h-4 border-0 bg-transparent cursor-pointer"
                            />
                          </label>
                        </div>
                        <label className="block">
                          <div className="flex justify-between text-[9.5px] text-[#C8C8C8]">
                            <span>Sudut Gradien</span>
                            <span className="tabular-nums">{settings.paperBgGradientAngle ?? 135}°</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            value={settings.paperBgGradientAngle ?? 135}
                            onChange={(e) => onSettingsChange({ ...settings, paperBgGradientAngle: Number(e.target.value) })}
                            className="w-full ps-slider mt-1"
                          />
                        </label>
                        <div className="grid grid-cols-3 gap-1">
                          {[
                            { c1: '#1E3A8A', c2: '#0F172A', a: 135, name: 'Biru Gelap' },
                            { c1: '#FDE68A', c2: '#FCA5A5', a: 135, name: 'Senja' },
                            { c1: '#E0E7FF', c2: '#FFFFFF', a: 180, name: 'Minimal' },
                          ].map((g) => (
                            <button
                              key={g.name}
                              type="button"
                              onClick={() => updateSettingsWithHistory({ paperBgMode: 'gradient', paperBgColor: g.c1, paperBgColor2: g.c2, paperBgGradientAngle: g.a, paperBgVisible: true })}
                              className="p-1 rounded-[2px] border border-[#2C2C2C] text-[8.5px] font-medium text-white shadow-inner"
                              style={{ background: `linear-gradient(${g.a}deg, ${g.c1}, ${g.c2})` }}
                            >
                              <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">{g.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {settings.paperBgMode === 'transparent' && (
                      <p className="text-[10px] text-[#C4C4C4] leading-relaxed bg-[#3A3A3A] p-2 border border-[#2B2B2B] rounded-[2px]">
                        Mode latar transparan (kotak-kotak ala Photoshop). Saat diekspor ke PDF, area latar dibiarkan kosong sesuai warna kertas cetak.
                      </p>
                    )}

                    {settings.paperBgMode === 'image' && (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => bgInputRef.current?.click()}
                          className="w-full p-2.5 bg-[#404040] hover:bg-[#4D4D4D] border border-dashed border-[#707070] rounded-[2px] text-[10px] text-center"
                        >
                          {bgFileName ? `✓ ${bgFileName}` : 'Upload Gambar / Tekstur Latar (PNG/JPG)'}
                        </button>
                        {bgPreviewUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setBgImg(null);
                              setBgPreviewUrl(null);
                              setBgFileName('');
                              updateSettingsWithHistory({ paperBgMode: 'solid' });
                            }}
                            className={`${psBtnCls} w-full py-1 text-[10px]`}
                          >
                            Hapus Gambar Latar
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Multi-Select */}
                {selectedIds.length > 1 && (
                  <div className="space-y-2">
                    <div className="font-semibold text-[#9AD0FF]">{selectedIds.length} Objek Terpilih</div>
                    <div className="grid grid-cols-4 gap-1">
                      <button type="button" onClick={() => handleNudgeSelected(-5, 0)} className={`${psBtnCls} py-1 tabular-nums text-[9.5px]`}>← 5</button>
                      <button type="button" onClick={() => handleNudgeSelected(5, 0)} className={`${psBtnCls} py-1 tabular-nums text-[9.5px]`}>5 →</button>
                      <button type="button" onClick={() => handleNudgeSelected(0, 5)} className={`${psBtnCls} py-1 tabular-nums text-[9.5px]`}>↑ 5</button>
                      <button type="button" onClick={() => handleNudgeSelected(0, -5)} className={`${psBtnCls} py-1 tabular-nums text-[9.5px]`}>↓ 5</button>
                    </div>
                    {hasSelectedExtra && (
                      <div className="flex gap-1">
                        <button type="button" onClick={handleGroup} className={`${psBtnCls} flex-1 py-1`}>Group</button>
                        <button type="button" onClick={handleDuplicateSelected} className={`${psBtnCls} flex-1 py-1`}>Duplikat</button>
                        <button type="button" onClick={handleDeleteSelected} className="px-2 py-1 bg-[#6B2121] hover:bg-[#822B2B] border border-[#3B1010] rounded-[2px] text-[10px] text-white">Hapus</button>
                      </div>
                    )}
                  </div>
                )}

                {/* Cover Front / Back / Spine Properties */}
                {singleSelectedId === 'cover_front' && (
                  <div className="space-y-2">
                    <div className="font-semibold text-white">Cover Depan (Kanan)</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Offset X (mm)</span>
                        <input type="number" step={0.5} value={settings.frontCoverOffsetXmm || 0} onChange={(e) => onSettingsChange({ ...settings, frontCoverOffsetXmm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Offset Y (mm)</span>
                        <input type="number" step={0.5} value={settings.frontCoverOffsetYmm || 0} onChange={(e) => onSettingsChange({ ...settings, frontCoverOffsetYmm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Lebar (mm)</span>
                        <input type="number" value={settings.frontCoverCustomWMm || settings.coverWidthMm} onChange={(e) => onSettingsChange({ ...settings, frontCoverCustomWMm: Math.max(40, Number(e.target.value) || settings.coverWidthMm) })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Tinggi (mm)</span>
                        <input type="number" value={settings.frontCoverCustomHMm || settings.coverHeightMm} onChange={(e) => onSettingsChange({ ...settings, frontCoverCustomHMm: Math.max(40, Number(e.target.value) || settings.coverHeightMm) })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                    </div>
                    <button type="button" onClick={() => updateSettingsWithHistory({ frontCoverOffsetXmm: 0, frontCoverOffsetYmm: 0, frontCoverCustomWMm: settings.coverWidthMm, frontCoverCustomHMm: settings.coverHeightMm })} className={`${psBtnCls} w-full py-1`}>Reset Posisi & Ukuran</button>
                  </div>
                )}

                {singleSelectedId === 'cover_back' && (
                  <div className="space-y-2">
                    <div className="font-semibold text-white">Cover Belakang (Kiri)</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Offset X (mm)</span>
                        <input type="number" step={0.5} value={settings.backCoverOffsetXmm || 0} onChange={(e) => onSettingsChange({ ...settings, backCoverOffsetXmm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Offset Y (mm)</span>
                        <input type="number" step={0.5} value={settings.backCoverOffsetYmm || 0} onChange={(e) => onSettingsChange({ ...settings, backCoverOffsetYmm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Lebar (mm)</span>
                        <input type="number" value={settings.backCoverCustomWMm || settings.coverWidthMm} onChange={(e) => onSettingsChange({ ...settings, backCoverCustomWMm: Math.max(40, Number(e.target.value) || settings.coverWidthMm) })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Tinggi (mm)</span>
                        <input type="number" value={settings.backCoverCustomHMm || settings.coverHeightMm} onChange={(e) => onSettingsChange({ ...settings, backCoverCustomHMm: Math.max(40, Number(e.target.value) || settings.coverHeightMm) })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                    </div>
                    <button type="button" onClick={() => updateSettingsWithHistory({ backCoverOffsetXmm: 0, backCoverOffsetYmm: 0, backCoverCustomWMm: settings.coverWidthMm, backCoverCustomHMm: settings.coverHeightMm })} className={`${psBtnCls} w-full py-1`}>Reset Posisi & Ukuran</button>
                  </div>
                )}

                {singleSelectedId === 'cover_spine' && (
                  <div className="space-y-2">
                    <div className="font-semibold text-white">Punggung Buku (Spine)</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Offset X (mm)</span>
                        <input type="number" step={0.5} value={settings.spineOffsetXmm || 0} onChange={(e) => onSettingsChange({ ...settings, spineOffsetXmm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9.5px] text-[#B8B8B8]">Offset Y (mm)</span>
                        <input type="number" step={0.5} value={settings.spineOffsetYmm || 0} onChange={(e) => onSettingsChange({ ...settings, spineOffsetYmm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                      </label>
                    </div>
                    <button type="button" onClick={() => updateSettingsWithHistory({ spineOffsetXmm: 0, spineOffsetYmm: 0 })} className={`${psBtnCls} w-full py-1`}>Reset Posisi Punggung</button>
                  </div>
                )}

                {/* Single Extra Element Full Dark Inspector */}
                {singleExtra && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={singleExtra.name}
                      onChange={(e) => handleUpdateElement(singleExtra.id, { name: e.target.value })}
                      className={`w-full font-semibold ${psInputCls}`}
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { label: 'X (mm)', key: 'xMm' as const, val: singleExtra.xMm },
                        { label: 'Y (mm)', key: 'yMm' as const, val: singleExtra.yMm },
                        { label: 'W (mm)', key: 'widthMm' as const, val: singleExtra.widthMm },
                        { label: 'H (mm)', key: 'heightMm' as const, val: singleExtra.heightMm },
                      ].map((f) => (
                        <label key={f.key}>
                          <span className="text-[9.5px] text-[#B8B8B8]">{f.label}</span>
                          <input
                            type="number"
                            step={0.5}
                            value={f.val}
                            onChange={(e) => handleUpdateElement(singleExtra.id, { [f.key]: Number(e.target.value) || 0 })}
                            className={`w-full mt-0.5 ${psInputCls}`}
                          />
                        </label>
                      ))}
                    </div>

                    <label className="block">
                      <div className="flex justify-between text-[9.5px] text-[#C8C8C8]">
                        <span>Rotasi</span>
                        <span className="tabular-nums">{singleExtra.rotationDeg}°</span>
                      </div>
                      <input type="range" min={0} max={360} value={singleExtra.rotationDeg} onChange={(e) => handleUpdateElement(singleExtra.id, { rotationDeg: Number(e.target.value) })} className="w-full ps-slider mt-1" />
                    </label>

                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => handleFlipSelected('x')} className={`${psBtnCls} p-1 ${singleExtra.flipX ? '!bg-[#3A6EA5] !text-white' : ''}`} title="Flip H"><FlipHorizontal2 className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => handleFlipSelected('y')} className={`${psBtnCls} p-1 ${singleExtra.flipY ? '!bg-[#3A6EA5] !text-white' : ''}`} title="Flip V"><FlipVertical2 className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => handleRotateSelected(-90)} className={`${psBtnCls} p-1`} title="-90°"><RotateCcw className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => handleRotateSelected(90)} className={`${psBtnCls} p-1`} title="+90°"><RotateCw className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={handleDuplicateSelected} className={`${psBtnCls} p-1 ml-auto`} title="Duplikat"><Copy className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={handleDeleteSelected} className="p-1 bg-[#6B2121] hover:bg-[#822B2B] border border-[#3B1010] rounded-[2px] text-white" title="Hapus"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>

                    {/* Text specifics */}
                    {singleExtra.type === 'text' && (
                      <div className="space-y-1.5 pt-2 border-t border-[#3E3E3E]">
                        <textarea
                          rows={2}
                          value={singleExtra.text || ''}
                          onChange={(e) => handleUpdateElement(singleExtra.id, { text: e.target.value })}
                          className={`w-full ${psInputCls}`}
                          placeholder="Ketik teks..."
                        />
                        <div className="flex items-center gap-1">
                          <select
                            value={singleExtra.fontFamily || 'inter'}
                            onChange={(e) =>
                              handleUpdateElementWithHistory(singleExtra.id, {
                                fontFamily: e.target.value as ElementFontFamily,
                              })
                            }
                            style={{
                              fontFamily:
                                ELEMENT_FONT_OPTIONS.find(
                                  (f) => f.value === (singleExtra.fontFamily || 'inter')
                                )?.cssFamily || 'Inter, sans-serif',
                            }}
                            className={`flex-1 min-w-0 cursor-pointer ${psInputCls}`}
                            title="Pilih Jenis Font"
                          >
                            {FONT_CATEGORY_ORDER.map((cat) => (
                              <optgroup key={cat} label={cat} className="bg-[#2E2E2E] text-[#9AD0FF]">
                                {ELEMENT_FONT_OPTIONS.filter((f) => f.category === cat).map((f) => (
                                  <option
                                    key={f.value}
                                    value={f.value}
                                    style={{ fontFamily: f.cssFamily }}
                                    className="bg-[#383838] text-[#EDEDED]"
                                  >
                                    {f.label}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                          <input type="number" min={6} max={96} value={singleExtra.fontSizePt || 14} onChange={(e) => handleUpdateElement(singleExtra.id, { fontSizePt: Number(e.target.value) || 14 })} className={`w-12 shrink-0 ${psInputCls}`} />
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex gap-0.5">
                            <button type="button" onClick={() => handleUpdateElementWithHistory(singleExtra.id, { fontBold: !singleExtra.fontBold })} className={`${psBtnCls} p-1 ${singleExtra.fontBold ? '!bg-[#3A6EA5] !text-white' : ''}`}><Bold className="w-3 h-3" /></button>
                            <button type="button" onClick={() => handleUpdateElementWithHistory(singleExtra.id, { fontItalic: !singleExtra.fontItalic })} className={`${psBtnCls} p-1 ${singleExtra.fontItalic ? '!bg-[#3A6EA5] !text-white' : ''}`}><Italic className="w-3 h-3" /></button>
                          </div>
                          <div className="flex gap-0.5">
                            {(['left', 'center', 'right'] as TextAlignKind[]).map((a) => {
                              const Icon = a === 'left' ? AlignLeft : a === 'center' ? AlignCenter : AlignRight;
                              return (
                                <button key={a} type="button" onClick={() => handleUpdateElementWithHistory(singleExtra.id, { textAlign: a })} className={`${psBtnCls} p-1 ${(singleExtra.textAlign || 'left') === a ? '!bg-[#3A6EA5] !text-white' : ''}`}>
                                  <Icon className="w-3 h-3" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[10px]">
                            <span>Teks</span>
                            <input type="color" value={singleExtra.textColor || '#111827'} onChange={(e) => handleUpdateElement(singleExtra.id, { textColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                          </label>
                          <div className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[10px]">
                            <button type="button" onClick={() => handleUpdateElementWithHistory(singleExtra.id, { textBgColor: singleExtra.textBgColor === 'transparent' || !singleExtra.textBgColor ? '#FFFFFF' : 'transparent' })} className="hover:text-white">
                              {singleExtra.textBgColor && singleExtra.textBgColor !== 'transparent' ? 'Latar' : 'None'}
                            </button>
                            <input type="color" value={singleExtra.textBgColor && singleExtra.textBgColor !== 'transparent' ? singleExtra.textBgColor : '#FFFFFF'} onChange={(e) => handleUpdateElement(singleExtra.id, { textBgColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Shape specifics */}
                    {singleExtra.type === 'shape' && (
                      <div className="space-y-1.5 pt-2 border-t border-[#3E3E3E]">
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[10px]">
                            <span>Isi</span>
                            <input type="color" value={singleExtra.fillColor && singleExtra.fillColor !== 'transparent' ? singleExtra.fillColor : '#ECE7FC'} onChange={(e) => handleUpdateElement(singleExtra.id, { fillColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                          </label>
                          <label className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[10px]">
                            <span>Garis</span>
                            <input type="color" value={singleExtra.borderColor || '#7C5DF2'} onChange={(e) => handleUpdateElement(singleExtra.id, { borderColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <label>
                            <span className="text-[9.5px] text-[#B8B8B8]">Tebal (mm)</span>
                            <input type="number" min={0} max={10} step={0.2} value={singleExtra.borderWidthMm ?? 0.6} onChange={(e) => handleUpdateElement(singleExtra.id, { borderWidthMm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                          </label>
                          {singleExtra.shapeKind === 'rounded' && (
                            <label>
                              <span className="text-[9.5px] text-[#B8B8B8]">Radius</span>
                              <input type="number" min={0} max={30} step={0.5} value={singleExtra.cornerRadiusMm ?? 4} onChange={(e) => handleUpdateElement(singleExtra.id, { cornerRadiusMm: Number(e.target.value) || 0 })} className={`w-full mt-0.5 ${psInputCls}`} />
                            </label>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Barcode specifics */}
                    {singleExtra.type === 'barcode' && (
                      <div className="space-y-1.5 pt-2 border-t border-[#3E3E3E]">
                        <input type="text" value={singleExtra.text || ''} onChange={(e) => handleUpdateElement(singleExtra.id, { text: e.target.value })} placeholder="ISBN 978-623-..." className={`w-full ${psInputCls}`} />
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[10px]">
                            <span>Garis</span>
                            <input type="color" value={singleExtra.barcodeFgColor || '#000000'} onChange={(e) => handleUpdateElement(singleExtra.id, { barcodeFgColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                          </label>
                          <label className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[10px]">
                            <span>Latar</span>
                            <input type="color" value={singleExtra.barcodeBgColor || '#FFFFFF'} onChange={(e) => handleUpdateElement(singleExtra.id, { barcodeBgColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Image Filters (Photoshop) */}
                    {singleExtra.type === 'image' && (
                      <div className="space-y-1.5 pt-2 border-t border-[#3E3E3E]">
                        <div className="flex items-center justify-between text-[10px] font-semibold">
                          <span>Filter Gambar</span>
                          <button type="button" onClick={() => handleApplyFilterPreset('reset')} className="text-[#8FC5FF] hover:underline">Reset</button>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {([
                            { k: 'auto_contrast' as FilterPresetKey, l: 'Auto' },
                            { k: 'bw' as FilterPresetKey, l: 'B&W' },
                            { k: 'sepia' as FilterPresetKey, l: 'Sepia' },
                            { k: 'vivid' as FilterPresetKey, l: 'Vivid' },
                            { k: 'blur_soft' as FilterPresetKey, l: 'Blur' },
                          ]).map((p) => (
                            <button key={p.k} type="button" onClick={() => handleApplyFilterPreset(p.k)} className={`${psBtnCls} py-0.5 text-[9px]`}>
                              {p.l}
                            </button>
                          ))}
                        </div>
                        <label className="flex items-center gap-1.5 text-[10px] text-[#D0D0D0] cursor-pointer">
                          <input type="checkbox" checked={singleExtra.keepAspectRatio !== false} onChange={(e) => handleUpdateElementWithHistory(singleExtra.id, { keepAspectRatio: e.target.checked })} className="accent-[#68B2F8]" />
                          Kunci rasio
                        </label>
                        {[
                          { label: 'Kecerahan', key: 'filterBrightness' as const, val: singleExtra.filterBrightness ?? 100, min: 30, max: 180, unit: '%' },
                          { label: 'Kontras', key: 'filterContrast' as const, val: singleExtra.filterContrast ?? 100, min: 30, max: 180, unit: '%' },
                          { label: 'Saturasi', key: 'filterSaturation' as const, val: singleExtra.filterSaturation ?? 100, min: 0, max: 200, unit: '%' },
                          { label: 'Grayscale', key: 'filterGrayscale' as const, val: singleExtra.filterGrayscale ?? 0, min: 0, max: 100, unit: '%' },
                          { label: 'Sepia', key: 'filterSepia' as const, val: singleExtra.filterSepia ?? 0, min: 0, max: 100, unit: '%' },
                          { label: 'Blur', key: 'filterBlurPx' as const, val: singleExtra.filterBlurPx ?? 0, min: 0, max: 10, unit: 'px' },
                        ].map((fl) => (
                          <div key={fl.key} className="flex items-center gap-1.5 text-[9.5px]">
                            <span className="w-14 text-[#BDBDBD]">{fl.label}</span>
                            <input type="range" min={fl.min} max={fl.max} value={fl.val} onChange={(e) => handleUpdateElement(singleExtra.id, { [fl.key]: Number(e.target.value) })} className="flex-1 ps-slider" />
                            <span className="w-9 text-right tabular-nums">{fl.val}{fl.unit}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Drop Shadow */}
                    <div className="pt-2 border-t border-[#3E3E3E] space-y-1.5">
                      <label className="flex items-center justify-between text-[10.5px] font-medium cursor-pointer">
                        <span>Drop Shadow (fx)</span>
                        <input type="checkbox" checked={!!singleExtra.shadowEnabled} onChange={(e) => handleUpdateElementWithHistory(singleExtra.id, { shadowEnabled: e.target.checked })} className="accent-[#68B2F8]" />
                      </label>
                      {singleExtra.shadowEnabled && (
                        <div className="grid grid-cols-3 gap-1">
                          <label>
                            <span className="text-[9px] text-[#B8B8B8]">X</span>
                            <input type="number" step={0.5} value={singleExtra.shadowOffsetXMm ?? 1.5} onChange={(e) => handleUpdateElement(singleExtra.id, { shadowOffsetXMm: Number(e.target.value) || 0 })} className={`w-full ${psInputCls}`} />
                          </label>
                          <label>
                            <span className="text-[9px] text-[#B8B8B8]">Y</span>
                            <input type="number" step={0.5} value={singleExtra.shadowOffsetYMm ?? 1.5} onChange={(e) => handleUpdateElement(singleExtra.id, { shadowOffsetYMm: Number(e.target.value) || 0 })} className={`w-full ${psInputCls}`} />
                          </label>
                          <label>
                            <span className="text-[9px] text-[#B8B8B8]">Blur</span>
                            <input type="number" min={0} max={15} step={0.5} value={singleExtra.shadowBlurMm ?? 2.5} onChange={(e) => handleUpdateElement(singleExtra.id, { shadowBlurMm: Number(e.target.value) || 0 })} className={`w-full ${psInputCls}`} />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BOTTOM STATUS BAR (Exact Photoshop CS6 status strip!) */}
          <div className="h-[22px] px-2 bg-[#3A3A3A] border-t border-[#222222] flex items-center justify-between gap-2 text-[10px] text-[#CFCFCF] tabular-nums shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1 pr-2 border-r border-[#525252]">
                <button type="button" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))} className="hover:text-white px-0.5" title="Perkecil">−</button>
                <span className="min-w-[34px] text-center text-[#EAEAEA] font-medium">{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))))} className="hover:text-white px-0.5" title="Perbesar">+</button>
              </div>
              <span className="truncate">
                Dok: {settings.paperWidthMm} × {settings.paperHeightMm} mm • Bentangan {(totalSpreadWidthMm / 10).toFixed(2)} × {(settings.coverHeightMm / 10).toFixed(2)} cm • Spine {settings.spineWidthMm.toFixed(1)} mm
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2.5 shrink-0">
              <span>
                X:{' '}
                <strong className="text-[#EAEAEA] font-medium">
                  {cursorCoords ? `${cursorCoords.xMm.toFixed(1)} mm` : '—'}
                </strong>{' '}
                Y:{' '}
                <strong className="text-[#EAEAEA] font-medium">
                  {cursorCoords ? `${cursorCoords.yMm.toFixed(1)} mm` : '—'}
                </strong>
              </span>
              <span className="text-[#666666]">|</span>
              <span>Layer: {extraElements.length + 4}</span>
              <span className="text-[#666666]">|</span>
              <span>{selectedIds.length === 0 ? 'Siap' : `${selectedIds.length} terpilih`}</span>
            </div>
          </div>
        </div>

        {/* NARROW PANEL ICON STRIP (Exact Photoshop CS6 dock edge!) */}
        <div className="w-[30px] bg-[#444444] border-l border-[#292929] flex flex-col items-center py-1 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowRightDock((v) => !v)}
            title={showRightDock ? 'Sembunyikan Panel Kanan' : 'Tampilkan Panel Kanan'}
            className="w-[22px] h-[20px] flex items-center justify-center text-[#CFCFCF] hover:text-white mb-0.5"
          >
            {showRightDock ? <ChevronsRight className="w-3.5 h-3.5" /> : <ChevronsLeft className="w-3.5 h-3.5" />}
          </button>
          {[
            { icon: SlidersHorizontal, title: 'Panel Properties (Mengambang)', active: showPropertiesFloating, onClick: () => setShowPropertiesFloating((v) => !v) },
            { icon: Palette, title: 'Color & Swatches', active: showRightDock && (rightTopTab === 'color' || rightTopTab === 'swatches'), onClick: () => { setShowRightDock(true); setRightTopTab('color'); } },
            { icon: Upload, title: 'Upload Cover & Punggung', active: showRightDock && rightTopTab === 'upload', onClick: () => { setShowRightDock(true); setRightTopTab('upload'); } },
            { icon: Settings, title: 'Ukuran Kertas & Punggung', active: showRightDock && rightTopTab === 'ukuran', onClick: () => { setShowRightDock(true); setRightTopTab('ukuran'); } },
            { icon: Layers, title: 'Layers', active: showRightDock && rightBottomTab === 'layers', onClick: () => { setShowRightDock(true); setRightBottomTab('layers'); } },
            { icon: Sparkles, title: 'Tambah Elemen Desain', active: showRightDock && rightBottomTab === 'elemen', onClick: () => { setShowRightDock(true); setRightBottomTab('elemen'); } },
          ].map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.title}
                type="button"
                onClick={b.onClick}
                title={b.title}
                className={`w-[24px] h-[24px] flex items-center justify-center rounded-[2px] border transition-colors ${
                  b.active
                    ? 'bg-[#363636] border-[#262626] text-white'
                    : 'border-transparent text-[#BDBDBD] hover:bg-[#5A5A5A] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* MAIN RIGHT DOCK (Color/Swatches/Upload/Ukuran + Iconic Layers Panel) */}
        {showRightDock && (
          <aside className="w-[274px] bg-[#535353] border-l border-[#292929] flex flex-col min-h-0 shrink-0">
            {/* TOP DOCKED PANEL: Color | Swatches | Upload | Ukuran */}
            <div className="flex flex-col border-b-2 border-[#2C2C2C] max-h-[46%] min-h-[195px]">
              <div className="h-[24px] bg-[#3E3E3E] border-b border-[#2B2B2B] flex items-center shrink-0">
                {[
                  { id: 'color' as RightTopTab, label: 'Color' },
                  { id: 'swatches' as RightTopTab, label: 'Swatches' },
                  { id: 'upload' as RightTopTab, label: 'Upload' },
                  { id: 'ukuran' as RightTopTab, label: 'Ukuran' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRightTopTab(t.id)}
                    className={`h-full px-2.5 text-[10.5px] font-medium border-r border-[#2B2B2B] transition-colors ${
                      rightTopTab === t.id
                        ? 'bg-[#535353] text-white'
                        : 'text-[#B8B8B8] hover:text-[#EAEAEA] hover:bg-[#494949]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto ps-scroll">
                {(rightTopTab === 'color' || rightTopTab === 'swatches') && (
                  <PhotoshopColorPanel
                    mode={rightTopTab}
                    fgColor={fgColor}
                    bgColor={bgColor}
                    onFgColorChange={setFgColor}
                    onBgColorChange={setBgColor}
                    onSwapColors={() => { const t = fgColor; setFgColor(bgColor); setBgColor(t); }}
                    onResetColors={() => { setFgColor('#000000'); setBgColor('#FFFFFF'); }}
                    hasTarget={!!singleExtra || singleSelectedId === 'cover_spine'}
                    targetType={colorTargetType}
                    onApplyToTarget={handleApplyColor}
                    onApplyToPaperBg={handleApplyPaperBgColor}
                  />
                )}

                {rightTopTab === 'upload' && (
                  <div className="p-2.5 space-y-2.5 text-[11px]">
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { key: 'separate', label: 'Terpisah' },
                        { key: 'two_page_pdf', label: '1 PDF 2 Hal' },
                        { key: 'full_spread', label: 'Bentangan' },
                      ].map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => updateSettingsWithHistory({ inputMode: m.key as any })}
                          className={`py-1 px-1 rounded-[2px] border text-[10px] font-medium ${
                            settings.inputMode === m.key
                              ? 'bg-[#3A6EA5] border-[#22456B] text-white'
                              : 'bg-[#424242] border-[#2C2C2C] text-[#DCDCDC] hover:bg-[#595959]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {settings.inputMode === 'separate' && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => frontInputRef.current?.click()}
                          className="p-2 bg-[#404040] hover:bg-[#4D4D4D] border border-dashed border-[#707070] rounded-[2px] text-center"
                        >
                          {frontFileName ? (
                            <div className="text-[10px] text-[#86EFAC] truncate font-medium">
                              <FileCheck className="w-3.5 h-3.5 mx-auto mb-0.5" />
                              {frontFileName}
                            </div>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5 mx-auto mb-0.5 text-[#9AD0FF]" />
                              <span className="text-[10px] text-[#E0E0E0] block">Cover Depan</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => backInputRef.current?.click()}
                          className="p-2 bg-[#404040] hover:bg-[#4D4D4D] border border-dashed border-[#707070] rounded-[2px] text-center"
                        >
                          {backFileName ? (
                            <div className="text-[10px] text-[#86EFAC] truncate font-medium">
                              <FileCheck className="w-3.5 h-3.5 mx-auto mb-0.5" />
                              {backFileName}
                            </div>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5 mx-auto mb-0.5 text-[#9AD0FF]" />
                              <span className="text-[10px] text-[#E0E0E0] block">Cover Belakang</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {settings.inputMode === 'two_page_pdf' && (
                      <button
                        type="button"
                        onClick={() => twoPageInputRef.current?.click()}
                        className="w-full p-2.5 bg-[#404040] hover:bg-[#4D4D4D] border border-dashed border-[#707070] rounded-[2px] text-center"
                      >
                        {frontFileName && frontFileName.includes('(Hal 1)') ? (
                          <div className="text-[10px] text-[#86EFAC] truncate">
                            <CheckCircle2 className="w-4 h-4 mx-auto mb-0.5" />
                            {frontFileName}
                          </div>
                        ) : (
                          <>
                            <Upload className="w-4 h-4 mx-auto mb-0.5 text-[#9AD0FF]" />
                            <span className="text-[10px] block">Upload 1 PDF (2 Halaman)</span>
                          </>
                        )}
                      </button>
                    )}

                    {settings.inputMode === 'full_spread' && (
                      <button
                        type="button"
                        onClick={() => spreadInputRef.current?.click()}
                        className="w-full p-2.5 bg-[#404040] hover:bg-[#4D4D4D] border border-dashed border-[#707070] rounded-[2px] text-center"
                      >
                        {spreadFileName ? (
                          <div className="text-[10px] text-[#86EFAC] truncate">
                            <CheckCircle2 className="w-4 h-4 mx-auto mb-0.5" />
                            {spreadFileName}
                          </div>
                        ) : (
                          <>
                            <Upload className="w-4 h-4 mx-auto mb-0.5 text-[#9AD0FF]" />
                            <span className="text-[10px] block">Upload Bentangan Utuh</span>
                          </>
                        )}
                      </button>
                    )}

                    {settings.inputMode !== 'full_spread' && (
                      <div className="pt-2 border-t border-[#404040] space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-[#DCDCDC]">Punggung Buku</span>
                          <div className="flex gap-0.5">
                            <button type="button" onClick={() => updateSettingsWithHistory({ spineUploadMode: 'color_text' })} className={`px-1.5 py-0.5 rounded-[2px] text-[9.5px] ${settings.spineUploadMode === 'color_text' ? 'bg-[#3A6EA5] text-white' : 'bg-[#404040] text-[#CFCFCF]'}`}>Teks</button>
                            <button type="button" onClick={() => updateSettingsWithHistory({ spineUploadMode: 'uploaded_design' })} className={`px-1.5 py-0.5 rounded-[2px] text-[9.5px] ${settings.spineUploadMode === 'uploaded_design' ? 'bg-[#3A6EA5] text-white' : 'bg-[#404040] text-[#CFCFCF]'}`}>Desain</button>
                          </div>
                        </div>
                        {settings.spineUploadMode === 'uploaded_design' ? (
                          <button type="button" onClick={() => spineInputRef.current?.click()} className="w-full p-2 bg-[#404040] hover:bg-[#4D4D4D] border border-dashed border-[#707070] rounded-[2px] text-[10px]">
                            {spineFileName ? `✓ ${spineFileName}` : `Upload Punggung (${settings.spineWidthMm}×${settings.coverHeightMm} mm)`}
                          </button>
                        ) : (
                          <div className="space-y-1.5">
                            <input type="text" placeholder="Judul punggung..." value={settings.spineTitle} onChange={(e) => onSettingsChange({ ...settings, spineTitle: e.target.value })} className={`w-full ${psInputCls}`} />
                            <div className="grid grid-cols-2 gap-1">
                              <label className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[9.5px]">
                                <span>Latar</span>
                                <input type="color" value={settings.spineColor} onChange={(e) => onSettingsChange({ ...settings, spineColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                              </label>
                              <label className="flex items-center justify-between bg-[#383838] px-1.5 py-0.5 border border-[#272727] rounded-[2px] text-[9.5px]">
                                <span>Teks</span>
                                <input type="color" value={settings.spineTextColor} onChange={(e) => onSettingsChange({ ...settings, spineTextColor: e.target.value })} className="w-5 h-4 border-0 bg-transparent cursor-pointer" />
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {rightTopTab === 'ukuran' && (
                  <div className="p-2.5 space-y-2.5 text-[10.5px]">
                    <div className="grid grid-cols-2 gap-1">
                      {Object.entries(COVER_PAPER_PRESETS).map(([key, preset]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handlePaperChange(key)}
                          className={`p-1.5 text-left rounded-[2px] border transition-colors ${
                            settings.paperKey === key
                              ? 'bg-[#3A6EA5] border-[#22456B] text-white'
                              : 'bg-[#424242] border-[#2C2C2C] text-[#DCDCDC] hover:bg-[#575757]'
                          }`}
                        >
                          <div className="font-semibold text-[10px]">
                            {key === 'A3_PLUS' ? 'A3+ Standar' : preset.name.split(' ')[0]}
                          </div>
                          <div className="text-[9px] opacity-80 tabular-nums">
                            {preset.widthMm}×{preset.heightMm} mm
                          </div>
                        </button>
                      ))}
                    </div>
                    {settings.paperKey === 'CUSTOM' && (
                      <div className="grid grid-cols-2 gap-1">
                        <label>
                          <span className="text-[9px] text-[#B8B8B8]">Lebar Kertas (mm)</span>
                          <input type="number" value={settings.paperWidthMm} onChange={(e) => onSettingsChange({ ...settings, paperWidthMm: Number(e.target.value) || 483 })} className={`w-full ${psInputCls}`} />
                        </label>
                        <label>
                          <span className="text-[9px] text-[#B8B8B8]">Tinggi Kertas (mm)</span>
                          <input type="number" value={settings.paperHeightMm} onChange={(e) => onSettingsChange({ ...settings, paperHeightMm: Number(e.target.value) || 329 })} className={`w-full ${psInputCls}`} />
                        </label>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-1 pt-1.5 border-t border-[#404040]">
                      <label>
                        <span className="text-[9px] text-[#B8B8B8]">Lebar 1 Cover (mm)</span>
                        <input type="number" min={60} max={300} value={settings.coverWidthMm} onChange={(e) => onSettingsChange({ ...settings, coverWidthMm: Math.max(60, Number(e.target.value) || 165) })} className={`w-full ${psInputCls}`} />
                      </label>
                      <label>
                        <span className="text-[9px] text-[#B8B8B8]">Tinggi Cover (mm)</span>
                        <input type="number" min={80} max={350} value={settings.coverHeightMm} onChange={(e) => onSettingsChange({ ...settings, coverHeightMm: Math.max(80, Number(e.target.value) || 215) })} className={`w-full ${psInputCls}`} />
                      </label>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-[#404040]">
                      <span className="font-medium text-[10px]">Latar Kanvas</span>
                      <button
                        type="button"
                        onClick={() => { setSelectedIds(['canvas_bg']); setShowPropertiesFloating(true); }}
                        className={`${psBtnCls} px-2 py-0.5 text-[9.5px]`}
                      >
                        Ubah Latar...
                      </button>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-[#404040]">
                      <span className="font-medium">Lebar Punggung</span>
                      <div className="flex items-center gap-1">
                        <input type="number" step="0.1" min="1" max="100" value={settings.spineWidthMm} onChange={(e) => onSettingsChange({ ...settings, spineWidthMm: Number(e.target.value) || 12.5 })} className={`w-14 text-right ${psInputCls}`} />
                        <span className="text-[9.5px] text-[#B8B8B8]">mm</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <input type="number" value={calcPages} onChange={(e) => setCalcPages(Number(e.target.value) || 0)} className={psInputCls} placeholder="Hal" />
                      <select value={calcGrammageId} onChange={(e) => setCalcGrammageId(e.target.value)} className={psInputCls}>
                        {PAPER_GRAMMAGES.map((g) => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                    </div>
                    <button type="button" onClick={handleCalculateSpine} className={`${psBtnCls} w-full py-1 flex items-center justify-center gap-1`}>
                      <Calculator className="w-3 h-3" /> Hitung & Terapkan
                    </button>
                    <div className="space-y-1 pt-1 border-t border-[#404040] text-[10px]">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={settings.showCropMarks} onChange={(e) => updateSettingsWithHistory({ showCropMarks: e.target.checked })} className="accent-[#68B2F8]" />
                        <span>Crop Marks Otomatis</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={settings.showFoldMarks} onChange={(e) => updateSettingsWithHistory({ showFoldMarks: e.target.checked })} className="accent-[#68B2F8]" />
                        <span>Fold Marks Punggung</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={settings.drawSpineBoundaryLines} onChange={(e) => updateSettingsWithHistory({ drawSpineBoundaryLines: e.target.checked })} className="accent-[#68B2F8]" />
                        <span>Garis Punggung di PDF</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* BOTTOM DOCKED PANEL: Authentic Photoshop CS6 Layers | Elemen */}
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="h-[24px] bg-[#3E3E3E] border-b border-[#2B2B2B] flex items-center shrink-0">
                {[
                  { id: 'layers' as RightBottomTab, label: 'Layers' },
                  { id: 'elemen' as RightBottomTab, label: 'Elemen' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRightBottomTab(t.id)}
                    className={`h-full px-3 text-[10.5px] font-medium border-r border-[#2B2B2B] transition-colors ${
                      rightBottomTab === t.id
                        ? 'bg-[#535353] text-white'
                        : 'text-[#B8B8B8] hover:text-[#EAEAEA] hover:bg-[#494949]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <span className="ml-auto pr-2 text-[9.5px] text-[#A8A8A8] tabular-nums">
                  {extraElements.length + 4}
                </span>
              </div>

              {rightBottomTab === 'layers' ? (
                <div className="flex-1 min-h-0 flex flex-col">
                  {/* Layer Search + Kind Filter Bar (Photoshop CS6) */}
                  <div className="px-2 py-1.5 border-b border-[#3F3F3F] flex items-center gap-1 shrink-0">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-3 h-3 text-[#9E9E9E] absolute left-1.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={layerFilterText}
                        onChange={(e) => setLayerFilterText(e.target.value)}
                        placeholder="Cari layer..."
                        className="w-full pl-5 pr-1.5 py-[2px] bg-[#383838] border border-[#272727] rounded-[2px] text-[10px] text-[#EAEAEA] focus:outline-hidden focus:border-[#68B2F8]"
                      />
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {([
                        { id: 'all', title: 'Semua Layer', label: 'All' },
                        { id: 'image', title: 'Filter Gambar', icon: ImageIcon },
                        { id: 'text', title: 'Filter Teks', icon: Type },
                        { id: 'shape', title: 'Filter Shape', icon: Square },
                      ] as const).map((flt) => {
                        const active = layerKindFilter === flt.id;
                        return (
                          <button
                            key={flt.id}
                            type="button"
                            title={flt.title}
                            onClick={() => setLayerKindFilter(flt.id)}
                            className={`h-[20px] px-1 rounded-[2px] border text-[9px] flex items-center justify-center transition-colors ${
                              active
                                ? 'bg-[#3A6EA5] border-[#22456B] text-white'
                                : 'bg-[#464646] border-[#2E2E2E] text-[#CFCFCF] hover:bg-[#5B5B5B]'
                            }`}
                          >
                            {'label' in flt ? flt.label : <flt.icon className="w-3 h-3" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Blend Mode & Opacity Row (Works on Extra & Built-in Cover Layers!) */}
                  <div className="px-2 py-1.5 border-b border-[#3F3F3F] flex items-center gap-2 shrink-0 text-[10px]">
                    <select
                      disabled={!canBlendOpacity}
                      value={activeLayerStyleObj.blendMode || 'normal'}
                      onChange={(e) => {
                        const bm = e.target.value as BlendModeKind;
                        if (singleExtra) {
                          handleUpdateElementWithHistory(singleExtra.id, { blendMode: bm });
                        } else if (selectedCoverId) {
                          pushHistory();
                          updateCoverStyle(selectedCoverId, { blendMode: bm });
                        }
                      }}
                      className="flex-1 h-[20px] px-1 bg-[#383838] border border-[#272727] rounded-[2px] text-[10px] text-[#EAEAEA] disabled:opacity-45 cursor-pointer"
                      title="Blend Mode"
                    >
                      <option value="normal">Normal</option>
                      <option value="multiply">Multiply</option>
                      <option value="screen">Screen</option>
                      <option value="overlay">Overlay</option>
                      <option value="darken">Darken</option>
                      <option value="lighten">Lighten</option>
                    </select>
                    <label className="flex items-center gap-1 shrink-0 text-[#D0D0D0]">
                      <span>Opacity:</span>
                      <span className="w-8 text-right tabular-nums text-white font-medium">
                        {Math.round((activeLayerStyleObj.opacity ?? 1) * 100)}%
                      </span>
                    </label>
                  </div>

                  {/* Opacity / Fill Slider & Lock Row */}
                  <div className="px-2 py-1 border-b border-[#383838] flex items-center gap-2 shrink-0 text-[10px]">
                    <span className="text-[#BDBDBD]">Fill:</span>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      disabled={!canBlendOpacity}
                      value={activeLayerStyleObj.opacity ?? 1}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (singleExtra) {
                          handleUpdateElement(singleExtra.id, { opacity: val });
                        } else if (selectedCoverId) {
                          updateCoverStyle(selectedCoverId, { opacity: val });
                        }
                      }}
                      className="flex-1 ps-slider disabled:opacity-40"
                    />
                    <button
                      type="button"
                      onClick={() => openLayerStyleFor()}
                      title="Buka Layer Style (fx)"
                      className="px-1 py-0.5 text-[9.5px] italic font-semibold text-[#9AD0FF] hover:bg-[#5E5E5E] rounded-[2px]"
                    >
                      fx
                    </button>
                    <button
                      type="button"
                      onClick={handleLockAll}
                      title="Kunci Semua Layer"
                      className="p-0.5 text-[#CFCFCF] hover:text-white"
                    >
                      <Lock className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={handleUnlockAll}
                      title="Buka Kunci Semua"
                      className="p-0.5 text-[#CFCFCF] hover:text-white"
                    >
                      <Unlock className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Scrollable Photoshop CS6 Layer Rows */}
                  <div className="flex-1 min-h-0 overflow-y-auto ps-scroll bg-[#4B4B4B]">
                    {filteredExtraLayers.map((el) => {
                      const isSel = selectedIds.includes(el.id);
                      const isVis = el.visible !== false;
                      const isEditingName = editingLayerId === el.id;
                      const hasFx = hasLayerFX(el);
                      return (
                        <div
                          key={el.id}
                          onClick={(e) => {
                            if (e.shiftKey) {
                              setSelectedIds(
                                isSel ? selectedIds.filter((x) => x !== el.id) : [...selectedIds, el.id]
                              );
                            } else {
                              setSelectedIds([el.id]);
                            }
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setSelectedIds([el.id]);
                            setLayerMenu({
                              id: el.id,
                              top: Math.min(e.clientY, window.innerHeight - 250),
                              left: Math.min(e.clientX, window.innerWidth - 190),
                            });
                          }}
                          className={`h-[34px] flex items-center border-b border-[#3D3D3D] cursor-pointer text-[11px] transition-colors ${
                            isSel
                              ? 'bg-[#6B6B6B] text-white'
                              : 'bg-[#535353] text-[#E2E2E2] hover:bg-[#5E5E5E]'
                          } ${!isVis ? 'opacity-55' : ''}`}
                        >
                          {/* Eye visibility column */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpdateElementWithHistory(el.id, { visible: !isVis });
                            }}
                            className="w-[24px] h-full border-r border-[#3D3D3D] flex items-center justify-center shrink-0 hover:bg-black/15"
                            title={isVis ? 'Sembunyikan' : 'Tampilkan'}
                          >
                            {isVis ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-50" />}
                          </button>
                          {/* Mini Thumbnail */}
                          <div className="w-[24px] h-[22px] mx-1.5 bg-[#FFFFFF] border border-[#2C2C2C] flex items-center justify-center shrink-0 overflow-hidden">
                            {el.type === 'image' && el.dataUrl ? (
                              <img src={el.dataUrl} alt="" className="w-full h-full object-cover" />
                            ) : el.type === 'image' ? (
                              <ImageIcon className="w-3.5 h-3.5 text-[#3A6EA5]" />
                            ) : el.type === 'text' ? (
                              <span className="text-[11px] font-bold text-[#111827]">T</span>
                            ) : el.type === 'barcode' ? (
                              <Barcode className="w-3.5 h-3.5 text-[#111827]" />
                            ) : (
                              <span
                                className="w-3.5 h-3.5 border border-black/25"
                                style={{
                                  backgroundColor: el.fillColor && el.fillColor !== 'transparent' ? el.fillColor : '#7C5DF2',
                                  borderRadius: el.shapeKind === 'ellipse' ? '9999px' : el.shapeKind === 'rounded' ? '3px' : '0px',
                                }}
                              />
                            )}
                          </div>
                          {/* Name (Double-click to rename) */}
                          {isEditingName ? (
                            <input
                              autoFocus
                              value={editingLayerName}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditingLayerName(e.target.value)}
                              onBlur={() => {
                                if (editingLayerName.trim()) {
                                  handleUpdateElementWithHistory(el.id, { name: editingLayerName.trim() });
                                }
                                setEditingLayerId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (editingLayerName.trim()) {
                                    handleUpdateElementWithHistory(el.id, { name: editingLayerName.trim() });
                                  }
                                  setEditingLayerId(null);
                                } else if (e.key === 'Escape') {
                                  setEditingLayerId(null);
                                }
                              }}
                              className="flex-1 min-w-0 mr-1 px-1 py-0.5 bg-[#2E2E2E] border border-[#68B2F8] rounded-[2px] text-[10.5px] text-white focus:outline-hidden"
                            />
                          ) : (
                            <span
                              className="truncate flex-1 pr-1"
                              title="Klik 2x untuk ubah nama layer"
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingLayerId(el.id);
                                setEditingLayerName(el.name);
                              }}
                            >
                              {el.name}
                            </span>
                          )}
                          {/* Clickable FX badge */}
                          {hasFx && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openLayerStyleFor(el.id);
                              }}
                              className="px-1 text-[9.5px] italic font-bold text-[#9AD0FF] hover:text-white shrink-0"
                              title="Edit Layer Style (fx)"
                            >
                              fx
                            </button>
                          )}
                          {/* Lock */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpdateElementWithHistory(el.id, { locked: !el.locked });
                            }}
                            className="w-[20px] h-full flex items-center justify-center shrink-0 hover:bg-black/15"
                            title={el.locked ? 'Buka Kunci' : 'Kunci Layer'}
                          >
                            {el.locked ? <Lock className="w-3 h-3 text-[#9AD0FF]" /> : <Unlock className="w-3 h-3 opacity-35" />}
                          </button>
                          {/* Row Menu */}
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              const r = e.currentTarget.getBoundingClientRect();
                              setSelectedIds([el.id]);
                              setLayerMenu({
                                id: el.id,
                                top: Math.min(r.bottom + 2, window.innerHeight - 250),
                                left: Math.max(8, Math.min(r.right - 180, window.innerWidth - 190)),
                              });
                            }}
                            className="w-[18px] h-full flex items-center justify-center shrink-0 hover:bg-black/20 text-[#D0D0D0]"
                            title="Opsi Layer"
                          >
                            <MoreHorizontal className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}

                    {/* Built-in Cover Layers (Now support Blend Mode, Opacity, FX, Filter & Rotate/Flip!) */}
                    {([
                      {
                        id: 'cover_front' as const,
                        name: 'Cover Depan (Kanan)',
                        vis: settings.frontCoverVisible !== false,
                        lock: !!settings.frontCoverLocked,
                        style: settings.frontCoverStyle,
                        toggleVis: () => updateSettingsWithHistory({ frontCoverVisible: settings.frontCoverVisible === false }),
                        toggleLock: () => updateSettingsWithHistory({ frontCoverLocked: !settings.frontCoverLocked }),
                      },
                      {
                        id: 'cover_spine' as const,
                        name: 'Punggung Buku',
                        vis: settings.spineVisible !== false,
                        lock: !!settings.spineLocked,
                        style: settings.spineStyle,
                        toggleVis: () => updateSettingsWithHistory({ spineVisible: settings.spineVisible === false }),
                        toggleLock: () => updateSettingsWithHistory({ spineLocked: !settings.spineLocked }),
                      },
                      {
                        id: 'cover_back' as const,
                        name: 'Cover Belakang (Kiri)',
                        vis: settings.backCoverVisible !== false,
                        lock: !!settings.backCoverLocked,
                        style: settings.backCoverStyle,
                        toggleVis: () => updateSettingsWithHistory({ backCoverVisible: settings.backCoverVisible === false }),
                        toggleLock: () => updateSettingsWithHistory({ backCoverLocked: !settings.backCoverLocked }),
                      },
                    ]).map((layer) => {
                      const isSel = selectedIds.includes(layer.id);
                      const hasFx = hasLayerFX(layer.style);
                      return (
                        <div
                          key={layer.id}
                          onClick={(e) => {
                            if (e.shiftKey) {
                              setSelectedIds(
                                isSel ? selectedIds.filter((x) => x !== layer.id) : [...selectedIds, layer.id]
                              );
                            } else {
                              setSelectedIds([layer.id]);
                            }
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setSelectedIds([layer.id]);
                            setLayerMenu({
                              id: layer.id,
                              top: Math.min(e.clientY, window.innerHeight - 210),
                              left: Math.min(e.clientX, window.innerWidth - 190),
                            });
                          }}
                          className={`h-[34px] flex items-center border-b border-[#3D3D3D] cursor-pointer text-[11px] transition-colors ${
                            isSel
                              ? 'bg-[#6B6B6B] text-white'
                              : 'bg-[#4E4E4E] text-[#E2E2E2] hover:bg-[#5E5E5E]'
                          } ${!layer.vis ? 'opacity-55' : ''}`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              layer.toggleVis();
                            }}
                            className="w-[24px] h-full border-r border-[#3D3D3D] flex items-center justify-center shrink-0 hover:bg-black/15"
                          >
                            {layer.vis ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-50" />}
                          </button>
                          <div className="w-[24px] h-[22px] mx-1.5 bg-white border border-[#2C2C2C] flex items-center justify-center shrink-0">
                            <BookCopy className="w-3 h-3 text-[#4B5563]" />
                          </div>
                          <span className="truncate flex-1 pr-1 italic">{layer.name}</span>
                          {hasFx && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openLayerStyleFor(layer.id);
                              }}
                              className="px-1 text-[9.5px] italic font-bold text-[#9AD0FF] hover:text-white shrink-0"
                              title="Edit Layer Style (fx)"
                            >
                              fx
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              layer.toggleLock();
                            }}
                            className="w-[20px] h-full flex items-center justify-center shrink-0 hover:bg-black/15"
                          >
                            {layer.lock ? <Lock className="w-3 h-3 text-[#9AD0FF]" /> : <Unlock className="w-3 h-3 opacity-35" />}
                          </button>
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              const r = e.currentTarget.getBoundingClientRect();
                              setSelectedIds([layer.id]);
                              setLayerMenu({
                                id: layer.id,
                                top: Math.min(r.bottom + 2, window.innerHeight - 210),
                                left: Math.max(8, Math.min(r.right - 180, window.innerWidth - 190)),
                              });
                            }}
                            className="w-[18px] h-full flex items-center justify-center shrink-0 hover:bg-black/20 text-[#D0D0D0]"
                            title="Opsi Layer"
                          >
                            <MoreHorizontal className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}

                    {/* Pinned Photoshop Background Layer */}
                    <div
                      onClick={() => {
                        setSelectedIds(['canvas_bg']);
                        setShowPropertiesFloating(true);
                      }}
                      className={`h-[34px] flex items-center border-b border-[#3D3D3D] cursor-pointer text-[11px] transition-colors ${
                        selectedIds.includes('canvas_bg')
                          ? 'bg-[#6B6B6B] text-white'
                          : 'bg-[#464646] text-[#E2E2E2] hover:bg-[#5A5A5A]'
                      } ${settings.paperBgVisible === false ? 'opacity-55' : ''}`}
                      title="Klik untuk mengubah warna, gradien, transparan, atau gambar latar"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateSettingsWithHistory({ paperBgVisible: settings.paperBgVisible === false });
                        }}
                        className="w-[24px] h-full border-r border-[#3D3D3D] flex items-center justify-center shrink-0 hover:bg-black/15"
                        title="Tampilkan / Sembunyikan Latar"
                      >
                        {settings.paperBgVisible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-50" />}
                      </button>
                      <div
                        className="w-[24px] h-[22px] mx-1.5 border border-[#2C2C2C] shrink-0"
                        style={
                          settings.paperBgMode === 'gradient'
                            ? { background: `linear-gradient(${settings.paperBgGradientAngle ?? 135}deg, ${settings.paperBgColor || '#FFFFFF'}, ${settings.paperBgColor2 || '#E2E8F0'})` }
                            : settings.paperBgMode === 'transparent' || settings.paperBgVisible === false
                              ? { backgroundImage: 'linear-gradient(45deg, #BDBDBD 25%, transparent 25%), linear-gradient(-45deg, #BDBDBD 25%, transparent 25%)', backgroundSize: '8px 8px', backgroundColor: '#FFFFFF' }
                              : settings.paperBgMode === 'image' && bgPreviewUrl
                                ? { backgroundImage: `url(${bgPreviewUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                                : { backgroundColor: settings.paperBgColor || '#FFFFFF' }
                        }
                      />
                      <span className="truncate flex-1 pr-1 italic">Background</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateSettingsWithHistory({ paperBgLocked: !settings.paperBgLocked });
                        }}
                        className="w-[20px] h-full flex items-center justify-center shrink-0 hover:bg-black/15"
                        title="Kunci / Buka Latar"
                      >
                        {settings.paperBgLocked ? <Lock className="w-3 h-3 text-[#9AD0FF]" /> : <Unlock className="w-3 h-3 opacity-35" />}
                      </button>
                    </div>
                  </div>

                  {/* Iconic Photoshop CS6 Layers Footer Bar */}
                  <div className="h-[28px] px-1.5 bg-[#424242] border-t border-[#2C2C2C] flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openLayerStyleFor()}
                        className="px-1.5 py-0.5 text-[10.5px] italic font-bold text-[#EAEAEA] hover:bg-[#3A6EA5] hover:text-white rounded-[2px] transition-colors"
                        title="Layer Style: Drop Shadow, Outer Glow, Stroke & Filter (fx)"
                      >
                        fx
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          setShowNewLayerMenu(null);
                          setLayerMenu(null);
                          setShowAdjMenu(
                            showAdjMenu
                              ? null
                              : {
                                  top: Math.max(8, r.top - 205),
                                  left: Math.max(8, Math.min(r.left, window.innerWidth - 190)),
                                }
                          );
                        }}
                        className="p-1 text-[#DCDCDC] hover:bg-[#3A6EA5] hover:text-white rounded-[2px] transition-colors"
                        title="Adjustment / Preset Filter Warna"
                      >
                        <Contrast className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleGroup}
                        className="p-1 text-[#DCDCDC] hover:bg-[#5E5E5E] rounded-[2px] transition-colors"
                        title="Group Layer Terpilih (Ctrl+G)"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          setShowAdjMenu(null);
                          setLayerMenu(null);
                          setShowNewLayerMenu(
                            showNewLayerMenu
                              ? null
                              : {
                                  top: Math.max(8, r.top - 235),
                                  left: Math.max(8, Math.min(r.left, window.innerWidth - 205)),
                                }
                          );
                        }}
                        className="p-1 text-[#EAEAEA] hover:bg-[#3A6EA5] hover:text-white rounded-[2px] transition-colors flex items-center gap-0.5"
                        title="Tambah Layer Baru (Teks / Gambar / Shape / Barcode / Warna)"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => handleOrderSelected('up')} className="p-1 text-[#DCDCDC] hover:bg-[#5E5E5E] rounded-[2px]" title="Naik 1 Layer">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => handleOrderSelected('down')} className="p-1 text-[#DCDCDC] hover:bg-[#5E5E5E] rounded-[2px]" title="Turun 1 Layer">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={handleDuplicateSelected} className="p-1 text-[#DCDCDC] hover:bg-[#5E5E5E] rounded-[2px]" title="Duplikat Layer">
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={handleDeleteSelected} className="p-1 text-[#DCDCDC] hover:bg-[#7F1D1D] hover:text-white rounded-[2px]" title="Hapus Layer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* Elemen Quick Add Tab */
                <div className="p-2.5 space-y-2.5 overflow-y-auto ps-scroll flex-1">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button type="button" onClick={() => extraImgInputRef.current?.click()} className={`${psBtnCls} p-2.5 flex flex-col items-center gap-1`}>
                      <ImageIcon className="w-4 h-4 text-[#9AD0FF]" />
                      <span className="text-[10px]">Gambar</span>
                    </button>
                    <button type="button" onClick={handleAddTextElement} className={`${psBtnCls} p-2.5 flex flex-col items-center gap-1`}>
                      <Type className="w-4 h-4 text-[#9AD0FF]" />
                      <span className="text-[10px]">Teks</span>
                    </button>
                    <button type="button" onClick={handleAddBarcodeElement} className={`${psBtnCls} p-2.5 flex flex-col items-center gap-1`}>
                      <Barcode className="w-4 h-4 text-[#9AD0FF]" />
                      <span className="text-[10px]">Barcode</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-[#B8B8B8] pt-1">Bentuk & Garis</div>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { k: 'rect' as ShapeKind, label: 'Kotak', icon: Square },
                      { k: 'rounded' as ShapeKind, label: 'Bulat', icon: RectangleHorizontal },
                      { k: 'ellipse' as ShapeKind, label: 'Oval', icon: Circle },
                      { k: 'line' as ShapeKind, label: 'Garis', icon: Minus },
                    ].map((s) => {
                      const Icon = s.icon;
                      return (
                        <button key={s.k} type="button" onClick={() => handleAddShapeElement(s.k)} className={`${psBtnCls} p-2 flex flex-col items-center gap-0.5`}>
                          <Icon className="w-3.5 h-3.5 text-[#E0E0E0]" />
                          <span className="text-[9px]">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-[#404040] space-y-1">
                    <button type="button" onClick={handleSaveProject} className={`${psBtnCls} w-full py-1.5`}>Simpan Proyek (.json)</button>
                    <button type="button" onClick={handleExportPng} className={`${psBtnCls} w-full py-1.5`}>Export Preview PNG</button>
                    <button type="button" onClick={handleResetDefaults} className={`${psBtnCls} w-full py-1.5 flex items-center justify-center gap-1`}>
                      <RefreshCw className="w-3 h-3" /> Reset Default A3+
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Portal: + Tambah Layer Baru Menu */}
      {showNewLayerMenu &&
        createPortal(
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{ top: `${showNewLayerMenu.top}px`, left: `${showNewLayerMenu.left}px` }}
            className="fixed z-[9999] w-[198px] p-1 bg-[#3E3E3E] border border-[#222222] shadow-[0_14px_34px_rgba(0,0,0,0.72)] text-[#EAEAEA] text-[11px]"
          >
            <div className="px-2 py-0.5 text-[9.5px] uppercase tracking-wider text-[#9E9E9E]">
              Tambah Layer Baru
            </div>
            {[
              { label: 'Layer Teks (1 Baris)', icon: Type, fn: handleAddTextElement },
              { label: 'Layer Gambar / Logo...', icon: ImageIcon, fn: () => extraImgInputRef.current?.click() },
              { label: 'Layer Warna Penuh', icon: Palette, fn: handleAddSolidFillLayer },
              { label: 'Shape: Persegi Panjang', icon: Square, fn: () => { handleAddShapeElement('rect'); setShowPropertiesFloating(true); } },
              { label: 'Shape: Kotak Melengkung', icon: RectangleHorizontal, fn: () => { handleAddShapeElement('rounded'); setShowPropertiesFloating(true); } },
              { label: 'Shape: Lingkaran / Elips', icon: Circle, fn: () => { handleAddShapeElement('ellipse'); setShowPropertiesFloating(true); } },
              { label: 'Shape: Garis Lurus', icon: Minus, fn: () => { handleAddShapeElement('line'); setShowPropertiesFloating(true); } },
              { label: 'Layer Barcode ISBN', icon: Barcode, fn: handleAddBarcodeElement },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setShowNewLayerMenu(null);
                  item.fn();
                }}
                className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white transition-colors"
              >
                <item.icon className="w-3.5 h-3.5 opacity-85" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}

      {/* Portal: Adjustment / Preset Filter Quick Menu */}
      {showAdjMenu &&
        createPortal(
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{ top: `${showAdjMenu.top}px`, left: `${showAdjMenu.left}px` }}
            className="fixed z-[9999] w-[184px] p-1 bg-[#3E3E3E] border border-[#222222] shadow-[0_14px_34px_rgba(0,0,0,0.72)] text-[#EAEAEA] text-[11px]"
          >
            <div className="px-2 py-0.5 text-[9.5px] uppercase tracking-wider text-[#9E9E9E]">
              Adjustment / Filter
            </div>
            {([
              { key: 'auto_contrast', label: 'Auto Kontras' },
              { key: 'bw', label: 'Hitam Putih (B&W)' },
              { key: 'sepia', label: 'Sepia Hangat' },
              { key: 'bright', label: 'Cerah +15%' },
              { key: 'vivid', label: 'Vivid / Saturasi' },
              { key: 'blur_soft', label: 'Blur Halus (2px)' },
              { key: 'reset', label: 'Reset Filter' },
            ] as Array<{ key: FilterPresetKey; label: string }>).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setShowAdjMenu(null);
                  handleApplyFilterPreset(p.key);
                }}
                className="w-full px-2 py-1 text-left rounded-[2px] hover:bg-[#3A6EA5] hover:text-white transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>,
          document.body
        )}

      {/* Portal: Layer Context Menu (Right-click or ⋯) */}
      {layerMenu &&
        (() => {
          const isCover =
            layerMenu.id === 'cover_front' ||
            layerMenu.id === 'cover_back' ||
            layerMenu.id === 'cover_spine';
          const elObj = extraElements.find((e) => e.id === layerMenu.id);
          return createPortal(
            <div
              onMouseDown={(e) => e.stopPropagation()}
              style={{ top: `${layerMenu.top}px`, left: `${layerMenu.left}px` }}
              className="fixed z-[9999] w-[184px] p-1 bg-[#3E3E3E] border border-[#222222] shadow-[0_14px_34px_rgba(0,0,0,0.72)] text-[#EAEAEA] text-[11px]"
            >
              <button
                type="button"
                onClick={() => {
                  const tid = layerMenu.id;
                  setLayerMenu(null);
                  openLayerStyleFor(tid);
                }}
                className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white"
              >
                <span className="italic font-bold text-[#9AD0FF] w-3.5 text-center">fx</span>
                <span>Layer Style (fx)...</span>
              </button>
              {!isCover && elObj && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLayerId(elObj.id);
                      setEditingLayerName(elObj.name);
                      setLayerMenu(null);
                    }}
                    className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white"
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>Rename Layer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([elObj.id]);
                      setLayerMenu(null);
                      handleDuplicateSelected();
                    }}
                    className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplikat</span>
                  </button>
                  <div className="my-1 border-t border-[#555555]" />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([elObj.id]);
                      setLayerMenu(null);
                      handleOrderSelected('front');
                    }}
                    className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white"
                  >
                    <ChevronsUp className="w-3.5 h-3.5" />
                    <span>Bawa Paling Depan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([elObj.id]);
                      setLayerMenu(null);
                      handleOrderSelected('back');
                    }}
                    className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white"
                  >
                    <ChevronsDown className="w-3.5 h-3.5" />
                    <span>Kirim Paling Belakang</span>
                  </button>
                </>
              )}
              <div className="my-1 border-t border-[#555555]" />
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([layerMenu.id]);
                  setLayerMenu(null);
                  handleRotateSelected(90);
                }}
                className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Putar +90°</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([layerMenu.id]);
                  setLayerMenu(null);
                  handleFlipSelected('x');
                }}
                className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] hover:bg-[#3A6EA5] hover:text-white"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>Flip Horizontal</span>
              </button>
              {!isCover && (
                <>
                  <div className="my-1 border-t border-[#555555]" />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([layerMenu.id]);
                      setLayerMenu(null);
                      handleDeleteSelected();
                    }}
                    className="w-full px-2 py-1 text-left flex items-center gap-2 rounded-[2px] text-[#FCA5A5] hover:bg-[#7F1D1D] hover:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Layer</span>
                  </button>
                </>
              )}
            </div>,
            document.body
          );
        })()}

      {/* Photoshop CS6 Layer Style (fx) Dialog */}
      {fxModalTargetId &&
        (() => {
          const isCover =
            fxModalTargetId === 'cover_front' ||
            fxModalTargetId === 'cover_back' ||
            fxModalTargetId === 'cover_spine';
          const targetEl = extraElements.find((e) => e.id === fxModalTargetId);
          const layerName =
            fxModalTargetId === 'cover_front'
              ? 'Cover Depan'
              : fxModalTargetId === 'cover_back'
                ? 'Cover Belakang'
                : fxModalTargetId === 'cover_spine'
                  ? 'Punggung Buku'
                  : targetEl?.name || 'Layer';
          const layerTypeLabel = isCover
            ? 'Cover'
            : targetEl?.type === 'text'
              ? 'Teks'
              : targetEl?.type === 'image'
                ? 'Gambar'
                : targetEl?.type === 'barcode'
                  ? 'Barcode'
                  : 'Shape';
          const styleObj: CoverLayerStyle =
            fxModalTargetId === 'cover_front'
              ? settings.frontCoverStyle || {}
              : fxModalTargetId === 'cover_back'
                ? settings.backCoverStyle || {}
                : fxModalTargetId === 'cover_spine'
                  ? settings.spineStyle || {}
                  : targetEl || {};

          const applyPatch = (patch: Partial<CoverLayerStyle>) => {
            if (isCover) {
              updateCoverStyle(
                fxModalTargetId as 'cover_front' | 'cover_back' | 'cover_spine',
                patch
              );
            } else if (targetEl) {
              handleUpdateElement(targetEl.id, patch);
            }
          };

          return (
            <LayerStyleModal
              isOpen={true}
              layerName={layerName}
              layerTypeLabel={layerTypeLabel}
              style={styleObj}
              onChange={applyPatch}
              onApplyFilterPreset={(preset) =>
                handleApplyFilterPreset(preset, fxModalTargetId)
              }
              onResetAll={() => {
                pushHistory();
                applyPatch({
                  opacity: 1,
                  blendMode: 'normal',
                  shadowEnabled: false,
                  glowEnabled: false,
                  strokeEnabled: false,
                  filterBrightness: 100,
                  filterContrast: 100,
                  filterSaturation: 100,
                  filterGrayscale: 0,
                  filterSepia: 0,
                  filterBlurPx: 0,
                });
                showToast('Semua efek FX direset');
              }}
              onClose={() => setFxModalTargetId(null)}
            />
          );
        })()}

      {/* Always-visible Floating Status / Download Fallback Banner (works in Normal & Full Editor) */}
      {(isProcessing || lastDownload || toastMsg) && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[320] flex flex-col items-center gap-1.5 pointer-events-none max-w-[92vw]">
          {isProcessing && (
            <div className="pointer-events-auto px-3.5 py-2 bg-[#2B2B2B] border border-[#5B9BFF]/60 text-[#F0F0F0] shadow-2xl rounded-md flex items-center gap-2 text-[11.5px] font-medium">
              <Loader2 className="w-3.5 h-3.5 text-[#7BC4FF] animate-spin shrink-0" />
              <span>{processProgress.message || 'Memproses file...'}</span>
              {processProgress.percent > 0 && (
                <span className="text-[#9AD0FF] tabular-nums">{processProgress.percent}%</span>
              )}
            </div>
          )}

          {!isProcessing && lastDownload && (
            <div className="pointer-events-auto px-3 py-2 bg-[#1D3B2A] border border-[#4ADE80]/60 text-[#ECFDF5] shadow-2xl rounded-md flex items-center gap-2.5 text-[11px]">
              <Download className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
              <div className="min-w-0 max-w-[260px]">
                <div className="font-semibold leading-tight truncate">
                  {lastDownload.kind} siap diunduh
                  {lastDownload.sizeBytes > 0 ? ` (${formatFileSize(lastDownload.sizeBytes)})` : ''}
                </div>
                <div className="text-[10px] text-[#A7F3D0] truncate">{lastDownload.filename}</div>
              </div>
              <a
                href={lastDownload.url}
                download={lastDownload.filename}
                className="px-2.5 py-1 bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold rounded-[3px] whitespace-nowrap transition-colors"
              >
                Unduh Ulang
              </a>
              <button
                type="button"
                onClick={() => setLastDownload(null)}
                className="p-0.5 hover:bg-black/25 rounded text-[#A7F3D0]"
                title="Tutup"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!isProcessing && !lastDownload && toastMsg && (
            <div className="pointer-events-auto px-3 py-1.5 bg-[#2B2B2B]/95 border border-[#68B2F8]/50 text-[#E6F2FF] shadow-xl rounded-md text-[11px] font-medium">
              {toastMsg}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

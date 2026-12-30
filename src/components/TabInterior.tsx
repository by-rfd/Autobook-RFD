/**
 * AutoBook Studio - TAB 1: Layout Isi Buku (F4 Cut & Stack)
 */
import React, { useState, useRef } from 'react';
import {
  InteriorSettings,
  UploadedFileState,
  ImpositionStats,
} from '../types';
import {
  INTERIOR_PAPER_PRESETS,
  PAPER_GRAMMAGES,
} from '../utils/constants';
import {
  calculateImpositionStats,
  generateSampleBookPdf,
  generateImposedBookPdf,
  downloadPdfBlob,
  formatFileSize,
  DownloadResult,
} from '../utils/pdfHelpers';
import { InteriorPreviewCanvas } from './InteriorPreviewCanvas';
import {
  FileText,
  Upload,
  Download,
  BookOpen,
  Settings2,
  HelpCircle,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

interface Props {
  settings: InteriorSettings;
  onSettingsChange: (settings: InteriorSettings) => void;
  fileState: UploadedFileState;
  onFileUpload: (file: File, buffer: ArrayBuffer, totalPages: number) => void;
  onSpineCalculated: (spineMm: number, totalPages: number) => void;
  onOpenGuideModal: () => void;
}

export const TabInterior: React.FC<Props> = ({
  settings,
  onSettingsChange,
  fileState,
  onFileUpload,
  onSpineCalculated,
  onOpenGuideModal,
}) => {
  const [selectedGrammageId, setSelectedGrammageId] = useState<string>('hvs-75');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processProgress, setProcessProgress] = useState<{ percent: number; message: string }>({
    percent: 0,
    message: '',
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastDownload, setLastDownload] = useState<DownloadResult | null>(null);
  const [pdfProxy, setPdfProxy] = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentGrammage =
    PAPER_GRAMMAGES.find((g) => g.id === selectedGrammageId) || PAPER_GRAMMAGES[1];

  const impositionStats: ImpositionStats = calculateImpositionStats(
    fileState.totalPages,
    currentGrammage.caliperMm
  );

  // Helper to load PDF.js Document Proxy for canvas rendering (clone buffer so PDF.js worker never detaches it)
  const loadPdfProxy = async (buffer: ArrayBuffer) => {
    try {
      if (typeof window !== 'undefined' && (window as any).pdfjsLib) {
        const cloned = new Uint8Array(buffer.slice(0));
        const loadingTask = (window as any).pdfjsLib.getDocument({
          data: cloned,
        });
        const doc = await loadingTask.promise;
        setPdfProxy(doc);
      }
    } catch (e) {
      console.warn('PDF.js preview load error:', e);
      setPdfProxy(null);
    }
  };

  // Handle uploaded file
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setLastDownload(null);

    try {
      const buffer = await file.arrayBuffer();
      const safeBuffer = buffer.slice(0);
      const pdf = await PDFDocument.load(safeBuffer.slice(0), { ignoreEncryption: true });
      const pages = pdf.getPageCount();

      if (pages === 0) {
        setErrorMessage('File PDF kosong tidak memiliki halaman.');
        return;
      }

      onFileUpload(file, safeBuffer, pages);
      const estSpine = calculateImpositionStats(pages, currentGrammage.caliperMm).estimatedSpineMm;
      onSpineCalculated(estSpine, pages);

      await loadPdfProxy(safeBuffer);
    } catch (err: any) {
      setErrorMessage(`Gagal membaca file PDF: ${err.message || 'Format tidak valid'}`);
    }
  };

  // Load sample 16-page PDF
  const handleLoadSample = async () => {
    setIsProcessing(true);
    setProcessProgress({ percent: 10, message: 'Membuat contoh PDF buku 16 halaman...' });
    setErrorMessage(null);
    setLastDownload(null);

    try {
      const sampleBytes = await generateSampleBookPdf(16);
      const sampleBuffer = sampleBytes.slice().buffer as ArrayBuffer;
      const fakeFile = new File([sampleBuffer.slice(0)], 'Contoh_Buku_AutoBook_16Hal.pdf', {
        type: 'application/pdf',
      });

      onFileUpload(fakeFile, sampleBuffer, 16);
      const estSpine = calculateImpositionStats(16, currentGrammage.caliperMm).estimatedSpineMm;
      onSpineCalculated(estSpine, 16);

      await loadPdfProxy(sampleBuffer);
    } catch (err: any) {
      setErrorMessage(`Gagal membuat sample PDF: ${err.message}`);
    } finally {
      setIsProcessing(false);
      setProcessProgress({ percent: 0, message: '' });
    }
  };

  // Download imposed PDF
  const handleDownload = async () => {
    if (isProcessing) return;
    if (!fileState.arrayBuffer) {
      setErrorMessage('Silakan upload file PDF isi buku terlebih dahulu!');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setLastDownload(null);

    try {
      if (fileState.arrayBuffer.byteLength === 0) {
        throw new Error('Data PDF sudah terlepas. Silakan upload ulang file PDF.');
      }
      const imposedBytes = await generateImposedBookPdf(
        fileState.arrayBuffer.slice(0),
        settings,
        (percent, message) => {
          setProcessProgress({ percent, message });
        }
      );

      const baseName = fileState.name.replace(/\.[^/.]+$/, '');
      const downloadName = `${baseName}_isi_${settings.paperKey}_CutStack.pdf`;
      const result = downloadPdfBlob(imposedBytes, downloadName);
      setLastDownload(result);
    } catch (err: any) {
      console.error('Gagal export PDF isi:', err);
      setErrorMessage(`Terjadi kesalahan saat memproses imposisi: ${err.message || 'Unknown error'}`);
    } finally {
      setIsProcessing(false);
      setProcessProgress({ percent: 0, message: '' });
    }
  };

  // Helper: calculate exact safe text area fitting inside one half of the sheet
  const computeSafeArea = (
    paperWidthMm: number,
    paperHeightMm: number,
    innerMarginMm: number,
    outerMarginMm: number,
    topBotMarginMm: number
  ) => ({
    safeWidthMm: Math.max(40, Number((paperWidthMm / 2 - innerMarginMm - outerMarginMm).toFixed(1))),
    safeHeightMm: Math.max(40, Number((paperHeightMm - topBotMarginMm * 2).toFixed(1))),
  });

  // Update paper preset & automatically fit safe text area width/height
  const handlePaperChange = (presetKey: string) => {
    const preset = INTERIOR_PAPER_PRESETS[presetKey];
    if (preset) {
      const { safeWidthMm, safeHeightMm } = computeSafeArea(
        preset.widthMm,
        preset.heightMm,
        settings.innerMarginMm,
        settings.outerMarginMm,
        settings.topBotMarginMm
      );
      onSettingsChange({
        ...settings,
        paperKey: presetKey as any,
        paperWidthMm: preset.widthMm,
        paperHeightMm: preset.heightMm,
        safeWidthMm,
        safeHeightMm,
      });
    }
  };

  // Reset to default F4 layout
  const handleResetDefaults = () => {
    onSettingsChange({
      paperKey: 'F4',
      paperWidthMm: 330,
      paperHeightMm: 215,
      safeWidthMm: 130,
      safeHeightMm: 180,
      innerMarginMm: 22,
      outerMarginMm: 13,
      topBotMarginMm: 17.5,
      cutGuideType: 'line',
      cutGuideColor: '#E6E6E6',
      scaleMode: 'auto_safe',
      manualScalePercent: 100,
      offsetMode: 'auto_mirror',
      offsetXmm: 0,
      offsetYmm: 0,
      backOffsetXmm: 0,
      backOffsetYmm: 0,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT COLUMN: Controls & Settings (lg:col-span-5) */}
      <div className="lg:col-span-5 flex flex-col gap-6">
        {/* 1. File Upload Card */}
        <div className="p-5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-600" />
              <h2 className="font-bold text-neutral-900 text-sm">
                1. File PDF Isi Buku
              </h2>
            </div>
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Gunakan Contoh PDF</span>
            </button>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-neutral-300 hover:border-amber-500 rounded-xl p-5 text-center cursor-pointer transition-colors bg-neutral-50/50 hover:bg-amber-50/30 group"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="mx-auto w-10 h-10 rounded-full bg-white shadow-xs border border-neutral-200 flex items-center justify-center text-neutral-600 group-hover:text-amber-600 group-hover:scale-110 transition-all mb-2">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-neutral-800">
              {fileState.file ? fileState.name : 'Pilih atau Drag & Drop PDF Isi Buku'}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              {fileState.file
                ? `${(fileState.sizeBytes / (1024 * 1024)).toFixed(2)} MB · ${fileState.totalPages} Halaman`
                : '100% diproses di browser Anda (aman & tanpa upload ke server)'}
            </p>
          </div>

          {/* Imposition Stats Card (if file loaded) */}
          {fileState.totalPages > 0 && (
            <div className="mt-4 p-3.5 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-neutral-500">Halaman Asli:</span>
                  <div className="tabular-nums font-bold text-neutral-900 text-sm">
                    {impositionStats.totalPages} <span className="text-xs font-normal">hal</span>
                  </div>
                </div>
                <div>
                  <span className="text-neutral-500">Kebutuhan Kertas F4:</span>
                  <div className="tabular-nums font-bold text-amber-700 text-sm">
                    {impositionStats.numSheets} <span className="text-xs font-normal">lembar</span>
                  </div>
                </div>
              </div>

              {/* Spine thickness auto-estimate calculation */}
              <div className="pt-2 border-t border-neutral-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-neutral-700">
                  <span>Kertas:</span>
                  <select
                    value={selectedGrammageId}
                    onChange={(e) => {
                      setSelectedGrammageId(e.target.value);
                      const g = PAPER_GRAMMAGES.find((x) => x.id === e.target.value);
                      if (g && fileState.totalPages > 0) {
                        const newSpine = calculateImpositionStats(
                          fileState.totalPages,
                          g.caliperMm
                        ).estimatedSpineMm;
                        onSpineCalculated(newSpine, fileState.totalPages);
                      }
                    }}
                    className="bg-white border border-neutral-300 rounded px-1.5 py-0.5 text-xs font-medium text-neutral-800 focus:outline-hidden focus:border-amber-500"
                  >
                    {PAPER_GRAMMAGES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.caliperMm} mm)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-neutral-500 block">Est. Punggung:</span>
                  <span className="tabular-nums font-bold text-emerald-700">
                    {impositionStats.estimatedSpineMm} mm
                  </span>
                </div>
              </div>

              <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-200 text-[11px] text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Angka estimasi punggung ({impositionStats.estimatedSpineMm} mm) otomatis dikirim ke Tab 2 (Cover A3+).
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 2. Layout Settings Card */}
        <div className="p-5 bg-white rounded-2xl border border-neutral-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-neutral-700" />
              <h2 className="font-bold text-neutral-900 text-sm">
                2. Pengaturan Layout Isi (Presisi)
              </h2>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900 transition-colors"
              title="Reset ke Default F4 Presisi"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset Default</span>
            </button>
          </div>

          {/* Paper Selection */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Ukuran Kertas Cetak (Landscape)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(INTERIOR_PAPER_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handlePaperChange(key)}
                  className={`p-2.5 text-left rounded-xl border text-xs transition-all ${
                    settings.paperKey === key
                      ? 'bg-amber-50/50 border-amber-600 text-amber-950 font-semibold ring-1 ring-amber-600'
                      : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  <div className="font-semibold">{key === 'F4' ? 'F4 / Folio (Default)' : preset.name.split(' ')[0]}</div>
                  <div className="text-[11px] text-neutral-500 mt-0.5">
                    {preset.widthMm} x {preset.heightMm} mm
                  </div>
                </button>
              ))}
            </div>

            {settings.paperKey === 'CUSTOM' && (
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <span className="text-[11px] text-neutral-500">Lebar Kertas (mm):</span>
                  <input
                    type="number"
                    value={settings.paperWidthMm}
                    onChange={(e) => {
                      const nextW = Number(e.target.value) || 330;
                      const { safeWidthMm } = computeSafeArea(
                        nextW,
                        settings.paperHeightMm,
                        settings.innerMarginMm,
                        settings.outerMarginMm,
                        settings.topBotMarginMm
                      );
                      onSettingsChange({
                        ...settings,
                        paperWidthMm: nextW,
                        safeWidthMm,
                      });
                    }}
                    className="w-full bg-neutral-50 border border-neutral-300 rounded-lg px-2 py-1 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500">Tinggi Kertas (mm):</span>
                  <input
                    type="number"
                    value={settings.paperHeightMm}
                    onChange={(e) => {
                      const nextH = Number(e.target.value) || 215;
                      const { safeHeightMm } = computeSafeArea(
                        settings.paperWidthMm,
                        nextH,
                        settings.innerMarginMm,
                        settings.outerMarginMm,
                        settings.topBotMarginMm
                      );
                      onSettingsChange({
                        ...settings,
                        paperHeightMm: nextH,
                        safeHeightMm,
                      });
                    }}
                    className="w-full bg-neutral-50 border border-neutral-300 rounded-lg px-2 py-1 text-xs tabular-nums"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Safe Area & Margins */}
          {(() => {
            const rec = computeSafeArea(
              settings.paperWidthMm,
              settings.paperHeightMm,
              settings.innerMarginMm,
              settings.outerMarginMm,
              settings.topBotMarginMm
            );
            const fmtMm = (v: number) => String(v).replace('.', ',');
            const isOutOfSync =
              Math.abs(settings.safeWidthMm - rec.safeWidthMm) > 0.05 ||
              Math.abs(settings.safeHeightMm - rec.safeHeightMm) > 0.05;

            return (
              <div className="pt-2 border-t border-neutral-200 space-y-3">
                <div className="text-xs font-semibold text-neutral-800 flex items-center justify-between gap-2">
                  <span>Dimensi Area Aman Teks & Margin:</span>
                  <div className="flex items-center gap-2">
                    {isOutOfSync && (
                      <button
                        type="button"
                        onClick={() =>
                          onSettingsChange({
                            ...settings,
                            safeWidthMm: rec.safeWidthMm,
                            safeHeightMm: rec.safeHeightMm,
                          })
                        }
                        className="text-[10.5px] font-medium text-amber-700 hover:text-amber-800 underline cursor-pointer"
                      >
                        Sesuaikan
                      </button>
                    )}
                    <span className="text-[11px] text-neutral-500 font-normal tabular-nums">
                      Belahan: {fmtMm(settings.paperWidthMm / 2)} x {fmtMm(settings.paperHeightMm)} mm
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200">
                    <span className="text-[11px] font-medium text-neutral-600 block mb-1">
                      Lebar Area Aman Teks:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.5"
                        value={settings.safeWidthMm}
                        onChange={(e) =>
                          onSettingsChange({
                            ...settings,
                            safeWidthMm: Number(e.target.value) || rec.safeWidthMm,
                          })
                        }
                        className="w-full bg-white border border-neutral-300 rounded px-2 py-1 text-xs tabular-nums font-semibold"
                      />
                      <span className="text-xs text-neutral-500 tabular-nums">mm</span>
                    </div>
                    <span className="text-[10px] text-neutral-400 mt-1 block tabular-nums">
                      Standar {settings.paperKey}: {fmtMm(rec.safeWidthMm)} mm ({fmtMm(Number((rec.safeWidthMm / 10).toFixed(2)))} cm)
                    </span>
                  </div>

                  <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200">
                    <span className="text-[11px] font-medium text-neutral-600 block mb-1">
                      Tinggi Area Aman Teks:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.5"
                        value={settings.safeHeightMm}
                        onChange={(e) =>
                          onSettingsChange({
                            ...settings,
                            safeHeightMm: Number(e.target.value) || rec.safeHeightMm,
                          })
                        }
                        className="w-full bg-white border border-neutral-300 rounded px-2 py-1 text-xs tabular-nums font-semibold"
                      />
                      <span className="text-xs text-neutral-500 tabular-nums">mm</span>
                    </div>
                    <span className="text-[10px] text-neutral-400 mt-1 block tabular-nums">
                      Standar {settings.paperKey}: {fmtMm(rec.safeHeightMm)} mm ({fmtMm(Number((rec.safeHeightMm / 10).toFixed(2)))} cm)
                    </span>
                  </div>
                </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2 bg-neutral-50 rounded-lg border border-neutral-200">
                <span className="text-[10px] font-medium text-amber-800 block">
                  Area Lem (Gutter):
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.innerMarginMm}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      innerMarginMm: Number(e.target.value) || 22,
                    })
                  }
                  className="w-full bg-white border border-neutral-300 rounded px-1.5 py-0.5 text-xs tabular-nums font-semibold mt-1"
                />
                <span className="text-[10px] text-neutral-400 block mt-0.5">22 mm (2,2 cm)</span>
              </div>

              <div className="p-2 bg-neutral-50 rounded-lg border border-neutral-200">
                <span className="text-[10px] font-medium text-neutral-700 block">
                  Margin Luar:
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.outerMarginMm}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      outerMarginMm: Number(e.target.value) || 13,
                    })
                  }
                  className="w-full bg-white border border-neutral-300 rounded px-1.5 py-0.5 text-xs tabular-nums font-semibold mt-1"
                />
                <span className="text-[10px] text-neutral-400 block mt-0.5">13 mm (1,3 cm)</span>
              </div>

              <div className="p-2 bg-neutral-50 rounded-lg border border-neutral-200">
                <span className="text-[10px] font-medium text-neutral-700 block">
                  Margin Atas/Bawah:
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.topBotMarginMm}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      topBotMarginMm: Number(e.target.value) || 17.5,
                    })
                  }
                  className="w-full bg-white border border-neutral-300 rounded px-1.5 py-0.5 text-xs tabular-nums font-semibold mt-1"
                />
                <span className="text-[10px] text-neutral-400 block mt-0.5">17,5 mm</span>
              </div>
            </div>
          </div>
            );
          })()}

          {/* Direct Content Scale & Offset Controls (Applies to ALL pages) */}
          <div className="pt-2 border-t border-neutral-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-900">
                Skala Ukuran Konten Isi (Semua Halaman):
              </span>
              <span className="tabular-nums text-xs font-bold text-[#6A4CE5] bg-[#F2EEFD] px-2 py-0.5 rounded-lg border border-[#DCD3FA] shrink-0">
                {settings.manualScalePercent}%
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F2EEFD]/80 border border-[#E2DAFC] text-[11px] text-[#4B37B3] leading-relaxed">
              <strong>Berlaku untuk {fileState.totalPages > 0 ? `seluruh ${fileState.totalPages} halaman` : 'seluruh halaman PDF'}</strong> — saat diperbesar, teks otomatis menjauhi area lem (kanan, atas, bawah pada halaman ganjil; kiri, atas, bawah pada halaman genap).
            </div>

            {/* Mode Selector */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  onSettingsChange({
                    ...settings,
                    scaleMode: 'auto_safe',
                  })
                }
                className={`p-2 rounded-lg border text-left transition-colors ${
                  settings.scaleMode === 'auto_safe'
                    ? 'bg-neutral-900 text-white font-semibold border-neutral-900 shadow-xs'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <div>Pas Area Aman (Auto-Fit)</div>
                <div className="text-[10px] opacity-75">Teks disesuaikan ke kotak 13x18 cm</div>
              </button>

              <button
                type="button"
                onClick={() =>
                  onSettingsChange({
                    ...settings,
                    scaleMode: 'original',
                  })
                }
                className={`p-2 rounded-lg border text-left transition-colors ${
                  settings.scaleMode === 'original'
                    ? 'bg-neutral-900 text-white font-semibold border-neutral-900 shadow-xs'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <div>Ukuran Asli Dokumen</div>
                <div className="text-[10px] opacity-75">Tanpa perkecil otomatis (1:1)</div>
              </button>
            </div>

            {/* Scale Slider & Quick Buttons */}
            <div className="space-y-1.5 p-3 bg-neutral-50 rounded-xl border border-neutral-200">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-600 font-medium">Atur Pembesaran Teks:</span>
                <div className="flex items-center gap-1">
                  {[90, 100, 110, 120, 130].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        onSettingsChange({
                          ...settings,
                          manualScalePercent: pct,
                        })
                      }
                      className={`px-1.5 py-0.5 text-[10px] tabular-nums rounded font-medium transition-colors ${
                        settings.manualScalePercent === pct
                          ? 'bg-amber-600 text-white'
                          : 'bg-white text-neutral-700 border border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="60"
                  max="160"
                  step="1"
                  value={settings.manualScalePercent}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      manualScalePercent: Number(e.target.value) || 100,
                    })
                  }
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    min="50"
                    max="200"
                    value={settings.manualScalePercent}
                    onChange={(e) =>
                      onSettingsChange({
                        ...settings,
                        manualScalePercent: Number(e.target.value) || 100,
                      })
                    }
                    className="w-14 bg-white border border-neutral-300 rounded px-1.5 py-0.5 text-xs tabular-nums font-bold text-center"
                  />
                  <span className="text-xs tabular-nums text-neutral-500">%</span>
                </div>
              </div>
            </div>

            {/* Position Nudge (Auto Mirror OR Separate Front & Back) */}
            {(() => {
              const offsetMode = settings.offsetMode || 'auto_mirror';
              const fx = settings.offsetXmm || 0;
              const fy = settings.offsetYmm || 0;
              const bx = offsetMode === 'separate' ? (settings.backOffsetXmm ?? 0) : fx === 0 ? 0 : -fx;
              const by = offsetMode === 'separate' ? (settings.backOffsetYmm ?? 0) : fy;
              const hasAnyOffset = fx !== 0 || fy !== 0 || bx !== 0 || by !== 0;
              const fmtX = (v: number) =>
                v === 0 ? '0 mm' : v < 0 ? `${v} mm (kiri)` : `+${v} mm (kanan)`;
              const fmtY = (v: number) =>
                v === 0 ? '0 mm' : v < 0 ? `${v} mm (bawah)` : `+${v} mm (atas)`;

              return (
                <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-neutral-700">
                      Geser Posisi (Depan & Belakang)
                    </span>
                    {hasAnyOffset && (
                      <button
                        type="button"
                        onClick={() =>
                          onSettingsChange({
                            ...settings,
                            offsetXmm: 0,
                            offsetYmm: 0,
                            backOffsetXmm: 0,
                            backOffsetYmm: 0,
                          })
                        }
                        className="text-[10.5px] font-medium text-amber-700 hover:text-amber-800 underline cursor-pointer"
                      >
                        Reset 0
                      </button>
                    )}
                  </div>

                  {/* Mode Switcher */}
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-neutral-200/70 rounded-lg text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        onSettingsChange({
                          ...settings,
                          offsetMode: 'auto_mirror',
                        })
                      }
                      className={`py-1.5 px-2 rounded-md font-medium transition-colors cursor-pointer ${
                        offsetMode === 'auto_mirror'
                          ? 'bg-white text-neutral-900 shadow-xs'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      Otomatis (2 Sisi)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSettingsChange({
                          ...settings,
                          offsetMode: 'separate',
                          backOffsetXmm:
                            settings.backOffsetXmm !== undefined
                              ? settings.backOffsetXmm
                              : fx === 0
                                ? 0
                                : -fx,
                          backOffsetYmm:
                            settings.backOffsetYmm !== undefined ? settings.backOffsetYmm : fy,
                        })
                      }
                      className={`py-1.5 px-2 rounded-md font-medium transition-colors cursor-pointer ${
                        offsetMode === 'separate'
                          ? 'bg-white text-neutral-900 shadow-xs'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      Pisah Depan & Belakang
                    </button>
                  </div>

                  {offsetMode === 'auto_mirror' ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 bg-white rounded-lg border border-neutral-200">
                          <span className="text-[11px] text-neutral-600 block mb-1">
                            Geser Horizontal (X):
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.5"
                              min="-50"
                              max="50"
                              value={settings.offsetXmm}
                              onChange={(e) =>
                                onSettingsChange({
                                  ...settings,
                                  offsetXmm: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full bg-white border border-neutral-300 rounded px-2 py-1 tabular-nums text-xs font-semibold"
                            />
                            <span className="text-[11px] text-neutral-500 tabular-nums">mm</span>
                          </div>
                        </div>

                        <div className="p-2 bg-white rounded-lg border border-neutral-200">
                          <span className="text-[11px] text-neutral-600 block mb-1">
                            Geser Vertikal (Y):
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.5"
                              min="-50"
                              max="50"
                              value={settings.offsetYmm}
                              onChange={(e) =>
                                onSettingsChange({
                                  ...settings,
                                  offsetYmm: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full bg-white border border-neutral-300 rounded px-2 py-1 tabular-nums text-xs font-semibold"
                            />
                            <span className="text-[11px] text-neutral-500 tabular-nums">mm</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-[10.5px] text-neutral-600 bg-white/80 border border-neutral-200/80 rounded-lg px-2.5 py-1.5 space-y-0.5 tabular-nums">
                        <div>
                          <span className="font-semibold text-neutral-800">Depan:</span> X {fmtX(fx)} · Y {fmtY(fy)}
                        </div>
                        <div>
                          <span className="font-semibold text-neutral-800">Belakang:</span> X {fmtX(bx)} · Y {fmtY(by)}
                        </div>
                        <div className="text-[10px] text-neutral-500 pt-0.5">
                          Nilai minus (−) menggeser Depan ke kiri & Belakang ke kanan secara otomatis.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Front Side Row */}
                      <div className="p-2 bg-white rounded-lg border border-neutral-200 space-y-1.5">
                        <div className="text-[11px] font-semibold text-neutral-800">
                          Sisi Depan (Front)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10.5px] text-neutral-500 block mb-0.5">
                              Horizontal (X)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.5"
                                min="-50"
                                max="50"
                                value={settings.offsetXmm}
                                onChange={(e) =>
                                  onSettingsChange({
                                    ...settings,
                                    offsetXmm: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-white border border-neutral-300 rounded px-2 py-1 tabular-nums text-xs font-semibold"
                              />
                              <span className="text-[10.5px] text-neutral-500">mm</span>
                            </div>
                          </div>
                          <div>
                            <span className="text-[10.5px] text-neutral-500 block mb-0.5">
                              Vertikal (Y)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.5"
                                min="-50"
                                max="50"
                                value={settings.offsetYmm}
                                onChange={(e) =>
                                  onSettingsChange({
                                    ...settings,
                                    offsetYmm: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-white border border-neutral-300 rounded px-2 py-1 tabular-nums text-xs font-semibold"
                              />
                              <span className="text-[10.5px] text-neutral-500">mm</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Back Side Row */}
                      <div className="p-2 bg-white rounded-lg border border-neutral-200 space-y-1.5">
                        <div className="text-[11px] font-semibold text-neutral-800">
                          Sisi Belakang (Back)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10.5px] text-neutral-500 block mb-0.5">
                              Horizontal (X)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.5"
                                min="-50"
                                max="50"
                                value={settings.backOffsetXmm ?? 0}
                                onChange={(e) =>
                                  onSettingsChange({
                                    ...settings,
                                    backOffsetXmm: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-white border border-neutral-300 rounded px-2 py-1 tabular-nums text-xs font-semibold"
                              />
                              <span className="text-[10.5px] text-neutral-500">mm</span>
                            </div>
                          </div>
                          <div>
                            <span className="text-[10.5px] text-neutral-500 block mb-0.5">
                              Vertikal (Y)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.5"
                                min="-50"
                                max="50"
                                value={settings.backOffsetYmm ?? 0}
                                onChange={(e) =>
                                  onSettingsChange({
                                    ...settings,
                                    backOffsetYmm: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-white border border-neutral-300 rounded px-2 py-1 tabular-nums text-xs font-semibold"
                              />
                              <span className="text-[10.5px] text-neutral-500">mm</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Cut Guide Line */}
          <div className="pt-2 border-t border-neutral-200">
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Garis Bantu Potong Tengah (x = {settings.paperWidthMm / 2} mm)
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSettingsChange({ ...settings, cutGuideType: 'line' })}
                className={`p-2 rounded-lg border text-left transition-colors ${
                  settings.cutGuideType === 'line'
                    ? 'bg-neutral-900 text-white font-medium border-neutral-900'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                Garis Tipis (#E6E6E6, 0.1 pt)
              </button>
              <button
                type="button"
                onClick={() => onSettingsChange({ ...settings, cutGuideType: 'dashed' })}
                className={`p-2 rounded-lg border text-left transition-colors ${
                  settings.cutGuideType === 'dashed'
                    ? 'bg-neutral-900 text-white font-medium border-neutral-900'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                Garis Putus-putus
              </button>
              <button
                type="button"
                onClick={() => onSettingsChange({ ...settings, cutGuideType: 'marks' })}
                className={`p-2 rounded-lg border text-left transition-colors ${
                  settings.cutGuideType === 'marks'
                    ? 'bg-neutral-900 text-white font-medium border-neutral-900'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                Crop Marks Atas-Bawah
              </button>
              <button
                type="button"
                onClick={() => onSettingsChange({ ...settings, cutGuideType: 'none' })}
                className={`p-2 rounded-lg border text-left transition-colors ${
                  settings.cutGuideType === 'none'
                    ? 'bg-neutral-900 text-white font-medium border-neutral-900'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                Tanpa Garis
              </button>
            </div>
          </div>
        </div>

        {/* Error notification */}
        {errorMessage && (
          <div className="p-3 bg-red-50 text-red-900 border border-red-200 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Download ready notification with direct manual fallback */}
        {lastDownload && !isProcessing && (
          <div className="p-3 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold truncate">File siap diunduh ({formatFileSize(lastDownload.sizeBytes)})</p>
                <p className="text-[11px] text-emerald-700 truncate">{lastDownload.filename}</p>
              </div>
            </div>
            <a
              href={lastDownload.url}
              download={lastDownload.filename}
              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shrink-0 transition-colors"
            >
              Unduh Ulang
            </a>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isProcessing || !fileState.arrayBuffer}
            onClick={handleDownload}
            className="w-full py-3.5 px-4 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:pointer-events-none text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{processProgress.message || 'Memproses Imposisi PDF...'}</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download PDF Isi Siap Cetak (F4 Cut & Stack)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenGuideModal}
            className="w-full py-2.5 px-4 bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-300 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <HelpCircle className="w-4 h-4 text-neutral-500" />
            <span>Panduan Cetak Bolak-Balik Manual (Duplex Finishing)</span>
          </button>
        </div>
      </div>

      {/* RIGHT COLUMN: Interactive Live Preview (lg:col-span-7) */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="p-5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
          <div className="flex items-center justify-between mb-3 border-b border-neutral-200 pb-2.5">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-neutral-700" />
              <h2 className="font-bold text-neutral-900 text-sm">
                Pratinjau Imposisi Cut & Stack ({settings.paperKey} Landscape)
              </h2>
            </div>
            <span className="text-xs tabular-nums text-neutral-500">
              {settings.paperWidthMm} x {settings.paperHeightMm} mm
            </span>
          </div>

          <InteriorPreviewCanvas
            settings={settings}
            totalPages={fileState.totalPages}
            pdfDocProxy={pdfProxy}
          />
        </div>
      </div>
    </div>
  );
};

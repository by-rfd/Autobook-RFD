/**
 * AutoBook Studio - Layout Isi & Cover Buku Otomatis
 * UI/UX designed in the exact OneBank lavender & white aesthetic from reference:
 * Top lavender header bar, clean white sidebar with circular dock items,
 * soft lavender canvas (#F7F5FE), and modern financial/studio card hierarchy.
 */
import React, { useState } from 'react';
import {
  InteriorSettings,
  CoverSettings,
  UploadedFileState,
} from './types';
import {
  DEFAULT_INTERIOR_SETTINGS,
  DEFAULT_COVER_SETTINGS,
} from './utils/constants';
import { TabInterior } from './components/TabInterior';
import { TabCover } from './components/TabCover';
import { PrintGuideModal } from './components/PrintGuideModal';
import {
  BookOpen,
  Layers,
  HelpCircle,
  ShieldCheck,
  Printer,
  Sparkles,
  Grid,
  ChevronRight,
  TrendingUp,
  CreditCard,
  FileCheck2,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'interior' | 'cover'>('interior');
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);

  // Interior Settings
  const [interiorSettings, setInteriorSettings] = useState<InteriorSettings>(
    DEFAULT_INTERIOR_SETTINGS
  );

  // Cover Settings
  const [coverSettings, setCoverSettings] = useState<CoverSettings>(
    DEFAULT_COVER_SETTINGS
  );

  // Interior Uploaded File State
  const [interiorFileState, setInteriorFileState] = useState<UploadedFileState>({
    file: null,
    name: '',
    sizeBytes: 0,
    totalPages: 0,
    arrayBuffer: null,
  });

  // Track spine calculated from interior to auto-update cover
  const [syncedSpineMm, setSyncedSpineMm] = useState<number | null>(null);

  // Handler when PDF interior is uploaded
  const handleInteriorUpload = (
    file: File,
    buffer: ArrayBuffer,
    totalPages: number
  ) => {
    setInteriorFileState({
      file,
      name: file.name,
      sizeBytes: file.size,
      totalPages,
      arrayBuffer: buffer,
    });
  };

  // Handler when spine is calculated in Tab 1
  const handleSpineCalculated = (spineMm: number, _totalPages: number) => {
    setSyncedSpineMm(spineMm);
    setCoverSettings((prev) => ({
      ...prev,
      spineWidthMm: spineMm,
    }));
  };

  const calculatedSpine = syncedSpineMm !== null ? syncedSpineMm : coverSettings.spineWidthMm;
  const numSheets = interiorFileState.totalPages > 0
    ? Math.ceil(interiorFileState.totalPages / 4)
    : 60;
  const totalSpreadWidthCm = ((coverSettings.coverWidthMm * 2 + coverSettings.spineWidthMm) / 10).toFixed(2);
  const totalSpreadHeightCm = (coverSettings.coverHeightMm / 10).toFixed(2);

  return (
    <div className="min-h-screen bg-[#F7F5FE] text-neutral-900 flex flex-col font-sans antialiased selection:bg-purple-100 selection:text-purple-900">
      {/* 1. Top Lavender / Purple Header Bar (matching OneBank header) */}
      <header className="bg-gradient-to-r from-[#9071F4] via-[#8565F2] to-[#997CF6] text-white px-5 sm:px-8 py-3.5 flex items-center justify-between gap-6 shadow-md select-none">
        {/* Brand Lockup */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold text-white text-base shadow-xs">
            A
          </div>
          <span className="text-lg font-bold tracking-tight text-white flex items-center gap-1">
            autobook <ArrowUpRight className="w-4 h-4 opacity-80" />
          </span>
        </div>

        {/* Navigation Pill Tabs on Header */}
        <nav className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('interior')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'interior'
                ? 'bg-white/25 text-white shadow-xs backdrop-blur-md'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Isi Buku (F4 Cut & Stack)</span>
            {interiorFileState.totalPages > 0 && (
              <span className="bg-white/30 text-white tabular-nums text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                {interiorFileState.totalPages} hal
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cover')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'cover'
                ? 'bg-white/25 text-white shadow-xs backdrop-blur-md'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Cover Studio (A3+)</span>
            {syncedSpineMm !== null && (
              <span className="bg-emerald-400/30 text-emerald-100 tabular-nums text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                {syncedSpineMm} mm
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsGuideOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-all flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Panduan Duplex</span>
          </button>
        </nav>

        {/* Right Section: Security badge & User/Studio avatar */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-white/90 bg-white/15 backdrop-blur-xs px-3 py-1.5 rounded-full">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span className="font-medium text-[11px]">100% Client-Side</span>
          </div>

          <div
            onClick={() => setIsGuideOpen(true)}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer flex items-center justify-center text-white transition-colors"
            title="Buka Panduan Cetak"
          >
            <HelpCircle className="w-4 h-4" />
          </div>

          <div className="w-9 h-9 rounded-full ring-2 ring-white/60 bg-gradient-to-tr from-amber-300 to-rose-400 flex items-center justify-center text-xs font-bold text-neutral-800 shadow-sm">
            RF
          </div>
        </div>
      </header>

      {/* Main Body with Sidebar + Canvas Viewport */}
      <div className="flex-1 flex min-w-0">
        {/* 2. White Sidebar Dock (matching the OneBank left sidebar) */}
        <aside className="w-18 md:w-20 bg-white border-r border-[#ECE7FC] shrink-0 flex flex-col items-center py-6 justify-between select-none">
          <div className="flex flex-col items-center gap-6">
            {/* 9-dot grid icon */}
            <button
              type="button"
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
              title="Menu AutoBook"
            >
              <Grid className="w-5 h-5" />
            </button>

            {/* Circular Dock Navigation Icons */}
            <div className="flex flex-col items-center gap-4">
              {/* Tab 1: Isi Buku icon */}
              <button
                type="button"
                onClick={() => setActiveTab('interior')}
                title="TAB 1: Layout Isi Buku (F4 Cut & Stack)"
                className={`relative w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                  activeTab === 'interior'
                    ? 'bg-[#10131B] text-white ring-4 ring-purple-300/50 shadow-md'
                    : 'text-neutral-500 hover:bg-purple-50 hover:text-purple-700'
                }`}
              >
                <span>IB</span>
                {activeTab === 'interior' && (
                  <span className="absolute -left-3.5 top-1/2 -translate-y-1/2 w-1.5 h-4 bg-[#8E6FF5] rounded-r-full" />
                )}
              </button>

              {/* Tab 2: Cover Studio icon */}
              <button
                type="button"
                onClick={() => setActiveTab('cover')}
                title="TAB 2: Studio Cover Buku (A3+)"
                className={`relative w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                  activeTab === 'cover'
                    ? 'bg-[#10131B] text-white ring-4 ring-purple-300/50 shadow-md'
                    : 'text-neutral-500 hover:bg-purple-50 hover:text-purple-700'
                }`}
              >
                <span>CV</span>
                {activeTab === 'cover' && (
                  <span className="absolute -left-3.5 top-1/2 -translate-y-1/2 w-1.5 h-4 bg-[#8E6FF5] rounded-r-full" />
                )}
              </button>

              {/* Panduan Cetak Duplex icon */}
              <button
                type="button"
                onClick={() => setIsGuideOpen(true)}
                title="Panduan Cetak Bolak-Balik Manual"
                className="w-11 h-11 rounded-full flex items-center justify-center text-neutral-400 hover:text-purple-700 hover:bg-purple-50 transition-colors"
              >
                <Printer className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Bottom Sidebar Action */}
          <div className="flex flex-col items-center gap-3">
            <div
              title="100% Client-Side Engine"
              className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-200"
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </aside>

        {/* 3. Main Dashboard Viewport */}
        <main className="flex-1 min-w-0 px-6 sm:px-10 py-6 overflow-y-auto space-y-6">
          {/* Breadcrumb Trail */}
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <span className="hover:text-neutral-700 cursor-pointer">Dashboard</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="hover:text-neutral-700 cursor-pointer">AutoBook</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-purple-700 font-semibold">
              {activeTab === 'interior' ? 'Imposisi Isi Buku (F4)' : 'Studio Cover Buku (A3+)'}
            </span>
          </div>

          {/* Top Cards Grid (matching OneBank Hero + Balance + Card Stack) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Card 1: Banner Card (OneBank style) - lg:col-span-5 */}
            <div className="lg:col-span-5 p-6 rounded-3xl bg-white border border-[#ECE7FC] shadow-xs flex flex-col justify-between relative overflow-hidden group">
              <div className="relative z-10 space-y-2">
                <span className="text-xs font-bold text-purple-600 uppercase tracking-wider block">
                  All in One Book Print
                </span>
                <h2 className="text-xl font-extrabold text-neutral-900 leading-snug">
                  Tata Letak Isi & Cover Otomatis
                </h2>
                <p className="text-xs text-neutral-500 leading-relaxed max-w-sm">
                  Metode F4 Cut & Stack presisi tanpa kuras rumit, dilengkapi Studio Cover A3+ dengan elemen yang dapat digeser bebas.
                </p>
                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setIsGuideOpen(true)}
                    className="px-4 py-2 bg-[#10131B] text-white hover:bg-neutral-800 rounded-full text-xs font-semibold transition-colors shadow-xs"
                  >
                    Pelajari Panduan Duplex
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('cover')}
                    className="px-4 py-2 bg-[#F2EEFD] text-[#5B46C6] hover:bg-[#E7DFFB] rounded-full text-xs font-semibold transition-colors"
                  >
                    Buka Studio Cover
                  </button>
                </div>
              </div>

              {/* Decorative soft 3D graphic shapes */}
              <div className="absolute right-3 top-3 w-32 h-32 rounded-full bg-gradient-to-br from-purple-200/50 via-purple-100/30 to-transparent pointer-events-none blur-xl" />
              <div className="absolute -right-4 -bottom-4 w-28 h-28 rounded-full border-8 border-purple-100/60 pointer-events-none" />
            </div>

            {/* Card 2: "Balance" Style Card (Tebal Punggung) - lg:col-span-4 */}
            <div className="lg:col-span-4 p-6 rounded-3xl bg-white border border-[#ECE7FC] shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-neutral-800">
                    Estimasi Punggung (Spine)
                  </span>
                  <span className="text-[11px] text-purple-600 font-semibold flex items-center gap-0.5">
                    HVS 75 gsm <TrendingUp className="w-3 h-3" />
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-neutral-900 tabular-nums tracking-tight mt-1">
                  {calculatedSpine} <span className="text-base font-semibold text-neutral-500">mm</span>
                </div>
              </div>

              {/* Mini rounded vertical bars (matching OneBank balance bar chart) */}
              <div className="pt-4 flex items-end justify-between gap-2">
                <div className="flex items-end gap-1.5 h-12">
                  <div className="w-2.5 h-6 bg-purple-200 rounded-full" />
                  <div className="w-2.5 h-9 bg-purple-300 rounded-full" />
                  <div className="w-2.5 h-5 bg-purple-200 rounded-full" />
                  <div className="w-2.5 h-12 bg-[#8E6FF5] rounded-full shadow-xs" />
                  <div className="w-2.5 h-8 bg-purple-300 rounded-full" />
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-neutral-400 block">Kertas Terpakai:</span>
                  <span className="text-xs tabular-nums font-bold text-purple-900">
                    {numSheets} Lembar F4
                  </span>
                </div>
              </div>
            </div>

            {/* Card 3: "Your Cards" Stack (Cover & Print Specs) - lg:col-span-3 */}
            <div className="lg:col-span-3 p-5 rounded-3xl bg-white border border-[#ECE7FC] shadow-xs flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-neutral-900">Spesifikasi Cetak</span>
                <span className="text-[11px] tabular-nums text-purple-600 font-bold">A3+</span>
              </div>

              {/* Stacked Card Graphic matching OneBank Visa Card Stack */}
              <div className="relative my-2 h-24 flex items-center justify-center">
                {/* Back card (dark) */}
                <div className="absolute top-0 w-44 h-20 rounded-2xl bg-[#1A1F2C] text-white p-3 shadow-md transform -rotate-3 transition-transform">
                  <div className="text-[9px] uppercase tracking-wider opacity-60">Kertas A3+</div>
                  <div className="tabular-nums text-[11px] font-semibold mt-1">483 x 329 mm</div>
                </div>

                {/* Front card (lavender gradient with frosted bottom) */}
                <div className="absolute top-2 w-48 h-20 rounded-2xl bg-gradient-to-tr from-[#8E6FF5] to-[#B79BF8] text-white p-3 shadow-lg transform rotate-1">
                  <div className="text-[9px] uppercase tracking-wider text-purple-100">Bentangan Cover Jadi</div>
                  <div className="tabular-nums text-xs font-bold mt-0.5">
                    {totalSpreadWidthCm} x {totalSpreadHeightCm} cm
                  </div>
                  <div className="mt-2 text-[9px] text-white/80 flex items-center justify-between">
                    <span>Crop Marks 6 mm</span>
                    <span>Fold Marks</span>
                  </div>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between text-[11px] text-neutral-500">
                <span>Mesin Digital Printing</span>
                <span className="font-semibold text-emerald-600">Siap Cetak</span>
              </div>
            </div>
          </div>

          {/* Active Tab Component */}
          {activeTab === 'interior' && (
            <TabInterior
              settings={interiorSettings}
              onSettingsChange={setInteriorSettings}
              fileState={interiorFileState}
              onFileUpload={handleInteriorUpload}
              onSpineCalculated={handleSpineCalculated}
              onOpenGuideModal={() => setIsGuideOpen(true)}
            />
          )}

          {activeTab === 'cover' && (
            <TabCover
              settings={coverSettings}
              onSettingsChange={setCoverSettings}
              interiorTotalPages={interiorFileState.totalPages}
              syncedSpineMm={syncedSpineMm}
              onSwitchToInterior={() => setActiveTab('interior')}
              onOpenGuide={() => setIsGuideOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Manual Duplex Finishing Guide Modal */}
      <PrintGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}

/**
 * AutoBook Studio - Manual Duplex Print & Cut-and-Stack Finishing Guide Modal
 */
import React from 'react';
import { X, Printer, Scissors, Layers, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const PrintGuideModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-neutral-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-100 text-amber-800 rounded-lg">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900">
                Panduan Praktis Cetak Bolak-Balik & Finishing Cut & Stack
              </h3>
              <p className="text-xs text-neutral-500">
                Metode cetak tercepat dan paling efisien untuk buku F4 / Folio
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm text-neutral-700">
          {/* Step 1 */}
          <div className="flex gap-4">
            <div className="shrink-0 w-8 h-8 rounded-full bg-neutral-900 text-white font-bold flex items-center justify-center text-xs">
              1
            </div>
            <div className="flex-1 space-y-1">
              <h4 className="font-semibold text-neutral-900">Cetak Halaman Ganjil (Odd Sheets - Sisi Depan)</h4>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Di dialog printer Anda (Acrobat Reader / Chrome / Foxit), pilih opsi:
              </p>
              <div className="p-2.5 bg-neutral-100 rounded-lg text-xs tabular-nums space-y-0.5">
                <div>• Halaman untuk dicetak: <strong>Hanya Halaman Ganjil (Odd Pages Only)</strong></div>
                <div>• Orientasi: <strong>Landscape</strong></div>
                <div>• Skala Cetak: <strong>100% / Ukuran Sebenarnya (Actual Size)</strong> — Jangan pilih 'Fit' atau 'Shrink'</div>
              </div>
            </div>
          </div>

          {/* Step 2 */}
          <div className="flex gap-4">
            <div className="shrink-0 w-8 h-8 rounded-full bg-neutral-900 text-white font-bold flex items-center justify-center text-xs">
              2
            </div>
            <div className="flex-1 space-y-1">
              <h4 className="font-semibold text-neutral-900">Balik Kertas pada Sisi Pendek (Flip on Short Edge)</h4>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Ambil tumpukan kertas yang baru selesai dicetak, lalu balik kertas dengan memutar pada <strong>sisi pendek (short edge)</strong> seperti membalik halaman kalender meja. Masukkan kembali ke tray printer.
              </p>
              <div className="flex items-center gap-2 p-2 bg-amber-50 text-amber-900 text-xs rounded-lg border border-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>PENTING: Jangan membalik sisi panjang (long edge) agar bagian atas dan bawah halaman tidak terbalik!</span>
              </div>
            </div>
          </div>

          {/* Step 3 */}
          <div className="flex gap-4">
            <div className="shrink-0 w-8 h-8 rounded-full bg-neutral-900 text-white font-bold flex items-center justify-center text-xs">
              3
            </div>
            <div className="flex-1 space-y-1">
              <h4 className="font-semibold text-neutral-900">Cetak Halaman Genap (Even Sheets - Sisi Belakang)</h4>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Kini jalankan perintah cetak untuk halaman genap:
              </p>
              <div className="p-2.5 bg-neutral-100 rounded-lg text-xs tabular-nums">
                <div>• Halaman untuk dicetak: <strong>Hanya Halaman Genap (Even Pages Only)</strong></div>
                <div>• Jika printer menarik lembar terakhir lebih dulu, centang opsi <em>Reverse Pages</em> sesuai tray printer Anda.</div>
              </div>
            </div>
          </div>

          {/* Step 4 */}
          <div className="flex gap-4">
            <div className="shrink-0 w-8 h-8 rounded-full bg-amber-600 text-white font-bold flex items-center justify-center text-xs">
              4
            </div>
            <div className="flex-1 space-y-1">
              <h4 className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <Scissors className="w-4 h-4 text-amber-600" />
                <span>Potong Tepat di Garis Tengah (Belah Dua)</span>
              </h4>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Ratakan seluruh tumpukan kertas, lalu gunakan mesin potong kertas (paper cutter/guillotine) untuk memotong tepat di <strong>garis bantu tengah (x = 165 mm)</strong>. Sekarang Anda memiliki 2 tumpukan: <strong>Tumpukan Kiri</strong> dan <strong>Tumpukan Kanan</strong>.
              </p>
            </div>
          </div>

          {/* Step 5 */}
          <div className="flex gap-4">
            <div className="shrink-0 w-8 h-8 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
              5
            </div>
            <div className="flex-1 space-y-1">
              <h4 className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-600" />
                <span>Tumpuk Kiri di Atas Kanan (Selesai!)</span>
              </h4>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Ambil seluruh <strong>Tumpukan Kiri</strong> dan letakkan tepat di atas <strong>Tumpukan Kanan</strong>. Buku Anda langsung otomatis berurutan dari halaman 1, 2, 3, 4 sampai halaman terakhir tanpa perlu sortir manual!
              </p>
              <div className="p-3 bg-emerald-50 text-emerald-950 rounded-xl border border-emerald-200 text-xs flex items-start gap-2 mt-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Area Lem Sudah Otomatis di Punggung:</strong> Seluruh halaman ganjil memiliki gutter lem di sisi kiri (22 mm), dan seluruh halaman genap memiliki gutter lem di sisi kanan (22 mm). Siap langsung masuk ke mesin bending lem panas (perfect binding)!
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-neutral-50 border-t border-neutral-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-neutral-900 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 transition-colors"
          >
            Mengerti & Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

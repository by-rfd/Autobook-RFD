/**
 * AutoBook Studio - Constants & Presets
 */
import {
  PaperSize,
  PaperGrammage,
  InteriorSettings,
  CoverSettings,
  ElementFontFamily,
} from '../types';

export type FontCategoryLabel =
  | 'Sans-Serif Modern'
  | 'Display & Judul'
  | 'Serif & Buku'
  | 'Script & Kaligrafi'
  | 'Klasik & Monospace';

export interface FontOption {
  value: ElementFontFamily;
  label: string;
  cssFamily: string;
  category: FontCategoryLabel;
  pdfCategory: 'sans' | 'serif' | 'mono';
}

export const FONT_CATEGORY_ORDER: FontCategoryLabel[] = [
  'Sans-Serif Modern',
  'Display & Judul',
  'Serif & Buku',
  'Script & Kaligrafi',
  'Klasik & Monospace',
];

export const ELEMENT_FONT_OPTIONS: FontOption[] = [
  // Sans-Serif Modern
  { value: 'inter', label: 'Inter', cssFamily: '"Inter", system-ui, sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'poppins', label: 'Poppins', cssFamily: '"Poppins", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'montserrat', label: 'Montserrat', cssFamily: '"Montserrat", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'roboto', label: 'Roboto', cssFamily: '"Roboto", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'open_sans', label: 'Open Sans', cssFamily: '"Open Sans", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'lato', label: 'Lato', cssFamily: '"Lato", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'plus_jakarta', label: 'Plus Jakarta Sans', cssFamily: '"Plus Jakarta Sans", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'dm_sans', label: 'DM Sans', cssFamily: '"DM Sans", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'outfit', label: 'Outfit', cssFamily: '"Outfit", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'work_sans', label: 'Work Sans', cssFamily: '"Work Sans", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'nunito', label: 'Nunito', cssFamily: '"Nunito", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'raleway', label: 'Raleway', cssFamily: '"Raleway", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'quicksand', label: 'Quicksand', cssFamily: '"Quicksand", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'rubik', label: 'Rubik', cssFamily: '"Rubik", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },
  { value: 'josefin', label: 'Josefin Sans', cssFamily: '"Josefin Sans", "Inter", sans-serif', category: 'Sans-Serif Modern', pdfCategory: 'sans' },

  // Display & Judul
  { value: 'oswald', label: 'Oswald', cssFamily: '"Oswald", "Inter", sans-serif', category: 'Display & Judul', pdfCategory: 'sans' },
  { value: 'bebas_neue', label: 'Bebas Neue', cssFamily: '"Bebas Neue", "Oswald", sans-serif', category: 'Display & Judul', pdfCategory: 'sans' },
  { value: 'anton', label: 'Anton', cssFamily: '"Anton", "Oswald", sans-serif', category: 'Display & Judul', pdfCategory: 'sans' },
  { value: 'archivo_black', label: 'Archivo Black', cssFamily: '"Archivo Black", "Inter", sans-serif', category: 'Display & Judul', pdfCategory: 'sans' },
  { value: 'righteous', label: 'Righteous', cssFamily: '"Righteous", "Inter", sans-serif', category: 'Display & Judul', pdfCategory: 'sans' },
  { value: 'cinzel', label: 'Cinzel', cssFamily: '"Cinzel", Georgia, serif', category: 'Display & Judul', pdfCategory: 'serif' },

  // Serif & Buku
  { value: 'playfair', label: 'Playfair Display', cssFamily: '"Playfair Display", Georgia, serif', category: 'Serif & Buku', pdfCategory: 'serif' },
  { value: 'merriweather', label: 'Merriweather', cssFamily: '"Merriweather", Georgia, serif', category: 'Serif & Buku', pdfCategory: 'serif' },
  { value: 'lora', label: 'Lora', cssFamily: '"Lora", Georgia, serif', category: 'Serif & Buku', pdfCategory: 'serif' },
  { value: 'pt_serif', label: 'PT Serif', cssFamily: '"PT Serif", Georgia, serif', category: 'Serif & Buku', pdfCategory: 'serif' },
  { value: 'cormorant', label: 'Cormorant Garamond', cssFamily: '"Cormorant Garamond", Georgia, serif', category: 'Serif & Buku', pdfCategory: 'serif' },
  { value: 'libre_baskerville', label: 'Libre Baskerville', cssFamily: '"Libre Baskerville", Georgia, serif', category: 'Serif & Buku', pdfCategory: 'serif' },
  { value: 'eb_garamond', label: 'EB Garamond', cssFamily: '"EB Garamond", Georgia, serif', category: 'Serif & Buku', pdfCategory: 'serif' },
  { value: 'georgia', label: 'Georgia', cssFamily: 'Georgia, "Times New Roman", serif', category: 'Serif & Buku', pdfCategory: 'serif' },

  // Script & Kaligrafi
  { value: 'dancing_script', label: 'Dancing Script', cssFamily: '"Dancing Script", cursive', category: 'Script & Kaligrafi', pdfCategory: 'serif' },
  { value: 'pacifico', label: 'Pacifico', cssFamily: '"Pacifico", cursive', category: 'Script & Kaligrafi', pdfCategory: 'serif' },
  { value: 'great_vibes', label: 'Great Vibes', cssFamily: '"Great Vibes", cursive', category: 'Script & Kaligrafi', pdfCategory: 'serif' },
  { value: 'satisfy', label: 'Satisfy', cssFamily: '"Satisfy", cursive', category: 'Script & Kaligrafi', pdfCategory: 'serif' },
  { value: 'caveat', label: 'Caveat (Tulisan Tangan)', cssFamily: '"Caveat", cursive', category: 'Script & Kaligrafi', pdfCategory: 'serif' },

  // Klasik & Monospace
  { value: 'helvetica', label: 'Helvetica / Arial', cssFamily: 'Helvetica, Arial, sans-serif', category: 'Klasik & Monospace', pdfCategory: 'sans' },
  { value: 'times', label: 'Times New Roman', cssFamily: '"Times New Roman", Times, serif', category: 'Klasik & Monospace', pdfCategory: 'serif' },
  { value: 'courier', label: 'Courier New', cssFamily: '"Courier New", Courier, monospace', category: 'Klasik & Monospace', pdfCategory: 'mono' },
  { value: 'jetbrains_mono', label: 'JetBrains Mono', cssFamily: '"JetBrains Mono", "Courier New", monospace', category: 'Klasik & Monospace', pdfCategory: 'mono' },
];

export const MM_TO_PT = 2.83465; // 72 / 25.4 pt per mm

export const INTERIOR_PAPER_PRESETS: Record<string, PaperSize> = {
  F4: {
    name: 'F4 / Folio (330 x 215 mm)',
    widthMm: 330,
    heightMm: 215,
    description: 'Standar cetak buku Indonesia. Per belahan = 165 x 215 mm.',
  },
  A4: {
    name: 'A4 Landscape (297 x 210 mm)',
    widthMm: 297,
    heightMm: 210,
    description: 'Ukuran A4 bentang landscape. Per belahan = 148.5 x 210 mm.',
  },
  A3: {
    name: 'A3 Landscape (420 x 297 mm)',
    widthMm: 420,
    heightMm: 297,
    description: 'Ukuran A3 bentang landscape. Per belahan = 210 x 297 mm.',
  },
  CUSTOM: {
    name: 'Custom (Kustom mm)',
    widthMm: 330,
    heightMm: 215,
    description: 'Tentukan lebar dan tinggi kertas bebas.',
  },
};

export const COVER_PAPER_PRESETS: Record<string, PaperSize> = {
  A3_PLUS: {
    name: 'A3+ Standar Percetakan (483 x 329 mm)',
    widthMm: 483,
    heightMm: 329,
    description: 'Standar mesin digital printing A3+ (Fuji Xerox, Konica Minolta, Canon, Ricoh, HP Indigo).',
  },
  A3_PLUS_ALT: {
    name: 'A3+ Alternatif (480 x 320 mm)',
    widthMm: 480,
    heightMm: 320,
    description: 'Ukuran plano potong A3+ alternatif di percetakan lokal.',
  },
  CUSTOM: {
    name: 'Custom (Kustom mm)',
    widthMm: 483,
    heightMm: 329,
    description: 'Tentukan dimensi kertas cover sendiri.',
  },
};

export const PAPER_GRAMMAGES: PaperGrammage[] = [
  { id: 'hvs-70', name: 'HVS 70 gsm', caliperMm: 0.098, category: 'HVS' },
  { id: 'hvs-75', name: 'HVS 75 gsm (Default)', caliperMm: 0.105, category: 'HVS' },
  { id: 'hvs-80', name: 'HVS 80 gsm', caliperMm: 0.114, category: 'HVS' },
  { id: 'bp-57', name: 'Bookpaper 57 gsm', caliperMm: 0.130, category: 'Bookpaper' },
  { id: 'bp-70', name: 'Bookpaper 70 gsm', caliperMm: 0.155, category: 'Bookpaper' },
  { id: 'art-120', name: 'Art Paper 120 gsm', caliperMm: 0.110, category: 'Art Paper' },
  { id: 'art-150', name: 'Art Paper 150 gsm', caliperMm: 0.135, category: 'Art Paper' },
];

export const DEFAULT_INTERIOR_SETTINGS: InteriorSettings = {
  paperKey: 'F4',
  paperWidthMm: 330,
  paperHeightMm: 215,
  safeWidthMm: 130,   // 13.0 cm
  safeHeightMm: 180,  // 18.0 cm
  innerMarginMm: 22,  // 2.2 cm (area lem / gutter)
  outerMarginMm: 13,  // 1.3 cm
  topBotMarginMm: 17.5, // 1.75 cm
  cutGuideType: 'line',
  cutGuideColor: '#E6E6E6', // very light subtle gray (0.1 pt)
  scaleMode: 'auto_safe',
  manualScalePercent: 100,
  offsetMode: 'auto_mirror',
  offsetXmm: 0,
  offsetYmm: 0,
  backOffsetXmm: 0,
  backOffsetYmm: 0,
};

export const DEFAULT_COVER_SETTINGS: CoverSettings = {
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
  spineTextRotation: '270', // standard Indonesia: top to bottom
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
};

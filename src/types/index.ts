/**
 * AutoBook Studio - Types & Interfaces
 */

export type PaperPresetKey = 'F4' | 'A4' | 'A3' | 'CUSTOM';
export type CoverPaperPresetKey = 'A3_PLUS' | 'A3_PLUS_ALT' | 'CUSTOM';

export type CutGuideType = 'line' | 'dashed' | 'marks' | 'none';

export type CoverInputMode = 'separate' | 'two_page_pdf' | 'full_spread';
export type CoverFitMode = 'safe_area' | 'full_bleed';
export type InteriorScaleMode = 'auto_safe' | 'original' | 'manual';

export type ShapeKind = 'rect' | 'rounded' | 'ellipse' | 'line';
export type ElementFontFamily =
  | 'inter'
  | 'poppins'
  | 'montserrat'
  | 'roboto'
  | 'open_sans'
  | 'lato'
  | 'nunito'
  | 'raleway'
  | 'dm_sans'
  | 'plus_jakarta'
  | 'work_sans'
  | 'quicksand'
  | 'outfit'
  | 'rubik'
  | 'josefin'
  | 'oswald'
  | 'bebas_neue'
  | 'anton'
  | 'archivo_black'
  | 'righteous'
  | 'cinzel'
  | 'playfair'
  | 'merriweather'
  | 'lora'
  | 'pt_serif'
  | 'cormorant'
  | 'libre_baskerville'
  | 'eb_garamond'
  | 'georgia'
  | 'dancing_script'
  | 'pacifico'
  | 'great_vibes'
  | 'satisfy'
  | 'caveat'
  | 'helvetica'
  | 'times'
  | 'courier'
  | 'jetbrains_mono';
export type TextAlignKind = 'left' | 'center' | 'right';
export type BlendModeKind = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';
export type PreviewColorMode = 'normal' | 'grayscale' | 'print_contrast';
export type PaperBgMode = 'solid' | 'gradient' | 'transparent' | 'image';

export interface PaperSize {
  name: string;
  widthMm: number;
  heightMm: number;
  description?: string;
}

export interface PaperGrammage {
  id: string;
  name: string;
  caliperMm: number; // thickness per sheet (1 sheet = 2 pages)
  category: 'HVS' | 'Bookpaper' | 'Art Paper' | 'Lainnya';
}

export interface InteriorSettings {
  paperKey: PaperPresetKey;
  paperWidthMm: number;
  paperHeightMm: number;
  safeWidthMm: number;   // default 130 mm
  safeHeightMm: number;  // default 180 mm
  innerMarginMm: number; // default 22 mm (area lem / gutter)
  outerMarginMm: number; // default 13 mm
  topBotMarginMm: number;// default 17.5 mm
  cutGuideType: CutGuideType;
  cutGuideColor: string; // default #E6E6E6

  // Direct content scale & offset controls (applies to ALL pages)
  scaleMode: InteriorScaleMode;
  manualScalePercent: number; // e.g. 100% (default: 100)
  offsetMode?: 'auto_mirror' | 'separate'; // auto_mirror: Front +X, Back -X; separate: independent Front & Back
  offsetXmm: number;          // front / shared horizontal nudge (-50mm to +50mm)
  offsetYmm: number;          // front / shared vertical nudge (-50mm to +50mm)
  backOffsetXmm?: number;     // back-side horizontal nudge when offsetMode === 'separate'
  backOffsetYmm?: number;     // back-side vertical nudge when offsetMode === 'separate'
}

export interface CoverCanvasElement {
  id: string;
  type: 'image' | 'text' | 'barcode' | 'shape';
  name: string;
  groupId?: string;
  xMm: number; // position on sheet (mm from bottom-left)
  yMm: number; // position on sheet (mm from bottom-left)
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  flipX?: boolean;
  flipY?: boolean;
  opacity: number;
  visible?: boolean;
  locked?: boolean;

  // Photoshop-style Effects & Blending
  blendMode?: BlendModeKind;
  shadowEnabled?: boolean;
  shadowColor?: string;
  shadowBlurMm?: number;
  shadowOffsetXMm?: number;
  shadowOffsetYMm?: number;
  strokeEnabled?: boolean;
  strokeColor?: string;
  strokeWidthMm?: number;
  glowEnabled?: boolean;
  glowColor?: string;
  glowBlurMm?: number;
  filterBrightness?: number; // 0..200, default 100
  filterContrast?: number;   // 0..200, default 100
  filterSaturation?: number; // 0..200, default 100
  filterGrayscale?: number;  // 0..100, default 0
  filterSepia?: number;      // 0..100, default 0
  filterBlurPx?: number;     // 0..12, default 0

  // Text properties
  text?: string;
  fontSizePt?: number;
  fontFamily?: ElementFontFamily;
  textColor?: string;
  textBgColor?: string;
  textAlign?: TextAlignKind;
  fontBold?: boolean;
  fontItalic?: boolean;
  letterSpacingPx?: number;

  // Shape properties
  shapeKind?: ShapeKind;
  fillColor?: string;
  borderColor?: string;
  borderWidthMm?: number;
  cornerRadiusMm?: number;

  // Barcode properties
  barcodeFgColor?: string;
  barcodeBgColor?: string;

  // Image / PDF properties
  dataUrl?: string;
  bytes?: Uint8Array;
  format?: 'png' | 'jpg';
  pdfBytes?: Uint8Array;
  keepAspectRatio?: boolean;
}

export interface CoverLayerStyle {
  rotationDeg?: number;
  flipX?: boolean;
  flipY?: boolean;
  opacity?: number;
  blendMode?: BlendModeKind;
  shadowEnabled?: boolean;
  shadowColor?: string;
  shadowBlurMm?: number;
  shadowOffsetXMm?: number;
  shadowOffsetYMm?: number;
  strokeEnabled?: boolean;
  strokeColor?: string;
  strokeWidthMm?: number;
  glowEnabled?: boolean;
  glowColor?: string;
  glowBlurMm?: number;
  filterBrightness?: number;
  filterContrast?: number;
  filterSaturation?: number;
  filterGrayscale?: number;
  filterSepia?: number;
  filterBlurPx?: number;
}

export interface CoverSettings {
  inputMode: CoverInputMode;
  paperKey: CoverPaperPresetKey;
  paperWidthMm: number;
  paperHeightMm: number;
  coverWidthMm: number;    // default 165 mm
  coverHeightMm: number;   // default 215 mm
  safeWidthMm: number;     // default 156 mm
  safeHeightMm: number;    // default 205 mm
  safeMarginXMm: number;   // default 4.5 mm
  safeMarginYMm: number;   // default 5.0 mm
  fitMode: CoverFitMode;
  spineWidthMm: number;    // default 12.5 mm

  // Spine Design options
  spineUploadMode: 'color_text' | 'uploaded_design';
  spineColor: string;      // default #FFFFFF
  spineTextColor: string;  // default #1F2937
  spineTitle: string;      // text on spine
  spineFontSizePt: number; // default 13 pt
  spineTextRotation: '270' | '90'; // 270 = top-to-bottom (standard Indonesia)

  showCropMarks: boolean;
  showFoldMarks: boolean;
  drawSpineBoundaryLines: boolean; // subtle dashed line on spine boundaries

  // Draggable & Customizable Cover & Spine Positions / Visibility / Lock
  frontCoverOffsetXmm: number;
  frontCoverOffsetYmm: number;
  frontCoverCustomWMm?: number;
  frontCoverCustomHMm?: number;
  frontCoverVisible?: boolean;
  frontCoverLocked?: boolean;

  backCoverOffsetXmm: number;
  backCoverOffsetYmm: number;
  backCoverCustomWMm?: number;
  backCoverCustomHMm?: number;
  backCoverVisible?: boolean;
  backCoverLocked?: boolean;

  spineOffsetXmm: number;
  spineOffsetYmm: number;
  spineVisible?: boolean;
  spineLocked?: boolean;

  // Photoshop-style transform, blend, FX & filter styles for built-in cover layers
  frontCoverStyle?: CoverLayerStyle;
  backCoverStyle?: CoverLayerStyle;
  spineStyle?: CoverLayerStyle;

  // Canvas / Paper Background Layer (Photoshop-style Background)
  paperBgMode?: PaperBgMode;
  paperBgColor?: string;         // default #FFFFFF
  paperBgColor2?: string;        // second color for gradient
  paperBgGradientAngle?: number; // degrees, default 135
  paperBgVisible?: boolean;      // default true
  paperBgLocked?: boolean;       // default false
}

export interface CoverEditorSnapshot {
  settings: CoverSettings;
  extraElements: CoverCanvasElement[];
}

export interface UploadedFileState {
  file: File | null;
  name: string;
  sizeBytes: number;
  totalPages: number;
  arrayBuffer: ArrayBuffer | null;
  dataUrl?: string; // for images
}

export interface ImpositionStats {
  totalPages: number;
  paddedTotal: number;
  numSheets: number;
  halfStack: number;
  estimatedSpineMm: number;
}

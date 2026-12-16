export type PageSize = 'a4' | 'legal';
export type PageOrientation = 'p' | 'l';
export type BorderStyle =
  | 'none'
  | 'single'
  | 'double'
  | 'thickthin'
  | 'dashed'
  | 'dotted'
  | 'round'
  | 'corner'
  | 'ornate'
  | 'shadow';
export type AlignOption = 'c' | 'l' | 'r';
export type ImagePerPage = '1' | '2' | '4';
export type ImageFitMode = 'fit' | 'fill';
export type ImageVAlign = 'center' | 'top';

export interface PdfSettings {
  ttl: string;
  txt: string;
  sz: PageSize;
  fs: number;
  mg: number;
  ff: string;
  ls: number;
  or: PageOrientation;
  qual: string;
  fit1: boolean;
  mgt: string;
  mgb: string;
  mgl: string;
  mgr: string;
  bs: BorderStyle;
  bc: string;
  bw: number;
  bi: number;
  cv: boolean;
  cvt: string;
  cvs: string;
  cva: string;
  hd: string;
  ft: string;
  hfa: AlignOption;
  wm: string;
  pw: string;
  pn: boolean;
  imgfirst: boolean;
  ipp: ImagePerPage;
  isc: number;
  ifm: ImageFitMode;
  iva: ImageVAlign;
}

export const DEFAULT_PDF_SETTINGS: PdfSettings = {
  ttl: 'document',
  txt: '',
  sz: 'a4',
  fs: 13,
  mg: 50,
  ff: 'FreeSans BN',
  ls: 1.6,
  or: 'p',
  qual: '2',
  fit1: false,
  mgt: '',
  mgb: '',
  mgl: '',
  mgr: '',
  bs: 'none',
  bc: '#333333',
  bw: 1.5,
  bi: 20,
  cv: false,
  cvt: '',
  cvs: '',
  cva: '',
  hd: '',
  ft: '',
  hfa: 'c',
  wm: '',
  pw: '',
  pn: false,
  imgfirst: false,
  ipp: '1',
  isc: 100,
  ifm: 'fit',
  iva: 'center',
};

export interface PdfImageItem {
  id: string;
  name: string;
  img: HTMLImageElement;
  url: string;
  cap: string;
}

export interface SavedNote {
  id: number;
  title: string;
  text: string;
  ts: number;
}

export interface LibraryPdfItem {
  id: string;
  name: string;
  size: number;
  data: ArrayBuffer;
  ts: number;
}

export interface ReadingProgress {
  p: number;
  z: number;
}

export type ReadingProgressMap = Record<string, ReadingProgress>;

export type ActiveTab = 'dashboard' | 'create' | 'notes' | 'bijoy' | 'read';

export type AppAccentTheme = 'teal' | 'blue' | 'rose' | 'violet' | 'emerald' | 'amber';

export type AppSurfaceMode = 'paper' | 'crisp' | 'sepia';

export interface DashboardStats {
  createdCount: number;
  totalPagesExported: number;
  lastCreatedTitle: string;
  lastCreatedTs: number | null;
  daily: Record<string, number>;
}

export interface FontOption {
  name: string;
  label: string;
  installed: boolean;
  isLocal: boolean;
  category?: 'bangla' | 'english' | 'custom';
}

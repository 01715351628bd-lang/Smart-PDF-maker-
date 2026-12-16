import type {
  AppAccentTheme,
  AppSurfaceMode,
  DashboardStats,
  LibraryPdfItem,
  PdfSettings,
  ReadingProgressMap,
  SavedNote,
} from '../types';

const DRAFT_KEYS: Array<keyof PdfSettings> = [
  'qual', 'mgt', 'mgb', 'mgl', 'mgr', 'bs', 'bc', 'bw', 'bi',
  'cvt', 'cvs', 'cva', 'ifm', 'ttl', 'txt', 'sz', 'fs', 'mg',
  'ff', 'ls', 'or', 'hd', 'ft', 'hfa', 'wm', 'ipp', 'isc', 'iva',
  'pn', 'imgfirst', 'cv', 'fit1',
];

export function getNotes(): SavedNote[] {
  try {
    return JSON.parse(localStorage.getItem('pm_notes') || '[]');
  } catch {
    return [];
  }
}

export function setNotes(notes: SavedNote[]): boolean {
  try {
    localStorage.setItem('pm_notes', JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
}

export function getCustomBijoyMap(): string {
  try {
    return localStorage.getItem('pm_bmap') || '';
  } catch {
    return '';
  }
}

export function saveCustomBijoyMap(val: string): void {
  try {
    localStorage.setItem('pm_bmap', val);
  } catch {
    // ignore storage errors
  }
}

export function saveDraft(settings: PdfSettings): boolean {
  try {
    const data: Record<string, unknown> = {};
    for (const k of DRAFT_KEYS) {
      data[k] = settings[k];
    }
    localStorage.setItem('pm_draft', JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadDraft(): Partial<PdfSettings> | null {
  try {
    const raw = localStorage.getItem('pm_draft');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const out: Record<string, unknown> = {};
    for (const k of DRAFT_KEYS) {
      if (parsed[k] !== undefined) {
        if (k === 'fs' || k === 'mg' || k === 'ls' || k === 'bw' || k === 'bi' || k === 'isc') {
          out[k] = Number(parsed[k]);
        } else {
          out[k] = parsed[k];
        }
      }
    }
    return out as Partial<PdfSettings>;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem('pm_draft');
  } catch {
    // ignore
  }
}

export function getReadingProgress(): ReadingProgressMap {
  try {
    return JSON.parse(localStorage.getItem('pm_rdp') || '{}');
  } catch {
    return {};
  }
}

export function saveReadingProgress(key: string, p: number, z: number): void {
  try {
    const map = getReadingProgress();
    map[key] = { p, z };
    localStorage.setItem('pm_rdp', JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getReaderNightMode(): boolean {
  try {
    return localStorage.getItem('pm_rdnight') === '1';
  } catch {
    return false;
  }
}

export function setReaderNightMode(on: boolean): void {
  try {
    localStorage.setItem('pm_rdnight', on ? '1' : '0');
  } catch {
    // ignore
  }
}

export function getAppDarkMode(): boolean {
  try {
    return localStorage.getItem('pm_theme') === 'dark';
  } catch {
    return false;
  }
}

export function setAppDarkMode(dark: boolean): void {
  try {
    localStorage.setItem('pm_theme', dark ? 'dark' : 'light');
  } catch {
    // ignore
  }
}

/* IndexedDB: Custom Fonts (pm_fonts) */
function openFontDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('pm_fonts', 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains('f')) {
        r.result.createObjectStore('f', { keyPath: 'name' });
      }
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function getAllStoredFonts(): Promise<Array<{ name: string; buf: ArrayBuffer }>> {
  const db = await openFontDb();
  return new Promise((res, rej) => {
    const q = db.transaction('f', 'readonly').objectStore('f').getAll();
    q.onsuccess = () => res(q.result || []);
    q.onerror = () => rej(q.error);
  });
}

export async function saveStoredFont(name: string, buf: ArrayBuffer): Promise<void> {
  const db = await openFontDb();
  return new Promise((res, rej) => {
    const t = db.transaction('f', 'readwrite');
    t.objectStore('f').put({ name, buf });
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

/* IndexedDB: PDF Library (pm_lib) */
function openLibDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('pm_lib', 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains('f')) {
        r.result.createObjectStore('f', { keyPath: 'id' });
      }
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function libTx<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openLibDb();
  return new Promise((res, rej) => {
    const t = db.transaction('f', mode);
    const o = fn(t.objectStore('f'));
    t.oncomplete = () => res(o.result);
    t.onerror = () => rej(t.error);
  });
}

export const getLibraryPdfs = (): Promise<LibraryPdfItem[]> =>
  libTx('readonly', (s) => s.getAll());

export const saveLibraryPdf = (item: LibraryPdfItem): Promise<IDBValidKey> =>
  libTx('readwrite', (s) => s.put(item));

export const deleteLibraryPdf = (id: string): Promise<undefined> =>
  libTx('readwrite', (s) => s.delete(id));

export async function pruneLibraryPdfs(): Promise<void> {
  try {
    const all = (await getLibraryPdfs()).sort((a, b) => b.ts - a.ts);
    for (const f of all.slice(8)) {
      await deleteLibraryPdf(f.id);
    }
  } catch {
    // ignore
  }
}

export function triggerFileDownload(filename: string, data: Blob | Uint8Array): void {
  const mime = filename.endsWith('.pdf')
    ? 'application/pdf'
    : filename.endsWith('.vcf')
      ? 'text/vcard;charset=utf-8'
      : 'text/plain;charset=utf-8';
  const blob =
    data instanceof Blob ? data : new Blob([data.slice().buffer], { type: mime });

  const isNative = Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
      .Capacitor?.isNativePlatform?.(),
  );

  if (isNative && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file], title: filename }).catch(() => {});
      return;
    }
  }

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const DEFAULT_STATS: DashboardStats = {
  createdCount: 0,
  totalPagesExported: 0,
  lastCreatedTitle: '',
  lastCreatedTs: null,
  daily: {},
};

export function getDashboardStats(): DashboardStats {
  try {
    const raw = localStorage.getItem('pm_stats');
    if (!raw) return { ...DEFAULT_STATS, daily: {} };
    const parsed = JSON.parse(raw);
    return {
      createdCount: Number(parsed?.createdCount) || 0,
      totalPagesExported: Number(parsed?.totalPagesExported) || 0,
      lastCreatedTitle: String(parsed?.lastCreatedTitle || ''),
      lastCreatedTs: parsed?.lastCreatedTs ? Number(parsed.lastCreatedTs) : null,
      daily: parsed?.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
    };
  } catch {
    return { ...DEFAULT_STATS, daily: {} };
  }
}

export function recordPdfActivity(title: string, pageCount: number): DashboardStats {
  const current = getDashboardStats();
  const todayKey = new Date().toISOString().slice(0, 10);
  const next: DashboardStats = {
    createdCount: current.createdCount + 1,
    totalPagesExported: current.totalPagesExported + pageCount,
    lastCreatedTitle: title || 'document',
    lastCreatedTs: Date.now(),
    daily: {
      ...current.daily,
      [todayKey]: (current.daily[todayKey] || 0) + 1,
    },
  };
  try {
    localStorage.setItem('pm_stats', JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

const VALID_ACCENT_THEMES: AppAccentTheme[] = [
  'teal',
  'blue',
  'rose',
  'violet',
  'emerald',
  'amber',
];

const VALID_SURFACE_MODES: AppSurfaceMode[] = ['paper', 'crisp', 'sepia'];

export function getAppAccentTheme(): AppAccentTheme {
  try {
    const val = localStorage.getItem('pm_accent') as AppAccentTheme | null;
    if (val && VALID_ACCENT_THEMES.includes(val)) return val;
  } catch {
    // ignore storage errors
  }
  return 'teal';
}

export function setAppAccentTheme(theme: AppAccentTheme): void {
  try {
    localStorage.setItem('pm_accent', theme);
  } catch {
    // ignore storage errors
  }
}

export function getAppSurfaceMode(): AppSurfaceMode {
  try {
    const val = localStorage.getItem('pm_surface') as AppSurfaceMode | null;
    if (val && VALID_SURFACE_MODES.includes(val)) return val;
  } catch {
    // ignore storage errors
  }
  return 'paper';
}

export function setAppSurfaceMode(surface: AppSurfaceMode): void {
  try {
    localStorage.setItem('pm_surface', surface);
  } catch {
    // ignore storage errors
  }
}

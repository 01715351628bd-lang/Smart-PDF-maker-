/* Offline PDF.js loader using extracted local assets under /public/pdfjs/ */

export interface PdfJsModule {
  GlobalWorkerOptions: { workerSrc: string };
  PDFWorker: new (opts: { port: Worker }) => { promise: Promise<void>; destroy: () => void };
  getDocument: (params: { data: Uint8Array; worker?: unknown }) => {
    promise: Promise<PdfDocumentProxy>;
    onPassword?: (cb: (pw: string) => void, reason: number) => void;
  };
}

export interface PdfPageViewport {
  width: number;
  height: number;
}

export interface PdfRenderTask {
  promise: Promise<void>;
  cancel: () => void;
}

export interface PdfPageProxy {
  getViewport: (opts: { scale: number }) => PdfPageViewport;
  render: (opts: {
    canvas: HTMLCanvasElement;
    viewport: PdfPageViewport;
    transform?: number[];
  }) => PdfRenderTask;
  getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
}

export interface PdfDocumentProxy {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageProxy>;
  destroy: () => Promise<void>;
}

let cachedLib: PdfJsModule | null = null;
let cachedWorkerText: string | null = null;

export async function loadPdfJs(): Promise<PdfJsModule> {
  if (cachedLib) return cachedLib;
  const [libRes, workerRes] = await Promise.all([
    fetch('/pdfjs/pdf.mjs'),
    fetch('/pdfjs/pdf.worker.mjs'),
  ]);
  if (!libRes.ok || !workerRes.ok) {
    throw new Error('PDF ইঞ্জিন লোড করা যায়নি');
  }
  const [libText, workerTextRaw] = await Promise.all([
    libRes.text(),
    workerRes.text(),
  ]);
  const libUrl = URL.createObjectURL(new Blob([libText], { type: 'text/javascript' }));
  const workerUrl = URL.createObjectURL(
    new Blob([workerTextRaw], { type: 'text/javascript' }),
  );
  const mod = (await import(/* @vite-ignore */ libUrl)) as PdfJsModule;
  mod.GlobalWorkerOptions.workerSrc = workerUrl;
  cachedWorkerText = workerTextRaw
    .replace(/export\{WorkerMessageHandler\};?\s*$/, '')
    .replace(/import\.meta\.url/g, 'self.location.href');
  cachedLib = mod;
  return mod;
}

export async function makePdfWorker(lib: PdfJsModule) {
  if (!cachedWorkerText) return null;
  try {
    const w = new Worker(
      URL.createObjectURL(new Blob([cachedWorkerText], { type: 'text/javascript' })),
    );
    const pw = new lib.PDFWorker({ port: w });
    await Promise.race([
      pw.promise,
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000)),
    ]);
    return { pw, w };
  } catch {
    return null;
  }
}

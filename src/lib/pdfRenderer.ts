import type { PdfImageItem, PdfSettings } from '../types';

export const PAGE_SIZES: Record<'a4' | 'legal', [number, number]> = {
  a4: [595.28, 841.89],
  legal: [612, 1008],
};

const BASE_FONT = "'FreeSans BN',system-ui,sans-serif";

export interface BuiltinFontMeta {
  name: string;
  label: string;
  category: 'bangla' | 'english';
}

export const BUILTIN_FONT_META: BuiltinFontMeta[] = [
  { name: 'FreeSans BN', label: 'FreeSans BN — ডিফল্ট স্যান্স', category: 'bangla' },
  { name: 'FreeSerif BN', label: 'FreeSerif BN — ডিফল্ট সেরিফ', category: 'bangla' },
  { name: 'SolaimanLipi', label: 'SolaimanLipi — জনপ্রিয় বাংলা', category: 'bangla' },
  { name: 'Kalpurush', label: 'Kalpurush — ক্লাসিক ডকুমেন্ট', category: 'bangla' },
  { name: 'NikoshBAN', label: 'NikoshBAN — অফিসিয়াল ও সরকারি', category: 'bangla' },
  { name: 'SutonnyOMJ', label: 'SutonnyOMJ — প্রচলিত প্রিন্ট', category: 'bangla' },
  { name: 'Siyam Rupali', label: 'Siyam Rupali — পরিচ্ছন্ন বাংলা', category: 'bangla' },
  { name: 'Noto Sans Bengali', label: 'Noto Sans Bengali — আধুনিক স্যান্স', category: 'bangla' },
  { name: 'Noto Serif Bengali', label: 'Noto Serif Bengali — এডিটোরিয়াল সেরিফ', category: 'bangla' },
  { name: 'Hind Siliguri', label: 'Hind Siliguri — মডার্ন হেডলাইন', category: 'bangla' },
  { name: 'Tiro Bangla', label: 'Tiro Bangla — বই ও সাহিত্য', category: 'bangla' },
  { name: 'Galada', label: 'Galada — ক্যালিগ্রাফি ও কভার', category: 'bangla' },
  { name: 'Roboto', label: 'Roboto — ক্লিন মডার্ন', category: 'english' },
  { name: 'Inter', label: 'Inter — প্রফেশনাল ডক', category: 'english' },
  { name: 'Poppins', label: 'Poppins — জ্যামিতিক হেডলাইন', category: 'english' },
  { name: 'Open Sans', label: 'Open Sans — সহজপাঠ্য', category: 'english' },
  { name: 'Merriweather', label: 'Merriweather — ক্লাসিক সেরিফ', category: 'english' },
  { name: 'Playfair Display', label: 'Playfair Display — এলিগ্যান্ট টাইটেল', category: 'english' },
  { name: 'JetBrains Mono', label: 'JetBrains Mono — কোড ও টেবিল', category: 'english' },
];

export const BUILTIN_FONTS: Array<[string, boolean]> = BUILTIN_FONT_META.map(
  (f) => [f.name, false],
);

export function isFontInstalled(name: string): boolean {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return false;
  const testStr = 'আমার সোনার বাংলা ABC';
  return ['serif', 'monospace'].some((base) => {
    ctx.font = `20px ${base}`;
    const a = ctx.measureText(testStr).width;
    ctx.font = `20px "${name}",${base}`;
    return ctx.measureText(testStr).width !== a;
  });
}

export function sanitizeFileName(ttl: string): string {
  return (ttl.trim() || 'document').replace(/[\\/:*?"<>|]/g, '_');
}

export function deriveTitleFromText(txt: string): string {
  const line = (txt.split('\n').find((x) => x.trim()) || '')
    .replace(/^(\^[lcrj] )?(#{1,3} |- )?/, '')
    .replace(/\{#[0-9a-fA-F]{6}\||[*_\\{}|#^]/g, '')
    .trim()
    .slice(0, 30);
  return line || 'document';
}

interface TextRun {
  t: string;
  b: boolean;
  i: boolean;
  u: boolean;
  c: string | null;
}

interface TokenSeg extends TextRun {
  w: number;
}

interface TableBlock {
  rows: string[][];
  header: boolean;
}

interface TextLine {
  pb?: boolean;
  tbl?: boolean;
  cells?: Array<Array<{ segs: TokenSeg[]; w: number }>>;
  cw?: number;
  hdr?: boolean;
  segs: TokenSeg[];
  size: number;
  al?: string;
  w?: number;
  gap: number;
  h: number;
  last?: boolean;
}

interface Margins {
  t: number;
  b: number;
  l: number;
  r: number;
}

interface RenderCtx {
  settings: PdfSettings;
  S: number;
  JQ: number;
  MG: Margins;
  BE: number;
  BON: boolean;
  fontCss: string;
}

function parseInline(s: string): TextRun[] {
  const runs: TextRun[] = [];
  let b = 0;
  let i = 0;
  let u = 0;
  let c: string | null = null;
  let cur = '';
  const push = () => {
    if (cur) {
      runs.push({ t: cur, b: !!b, i: !!i, u: !!u, c });
      cur = '';
    }
  };
  for (let k = 0; k < s.length; k++) {
    if (s[k] === '\\' && '*_\\{}#^'.includes(s[k + 1] || '')) {
      cur += s[++k];
      continue;
    }
    let cm: RegExpExecArray | null = null;
    if (
      c === null &&
      s[k] === '{' &&
      (cm = /^\{(#[0-9a-fA-F]{6})\|/.exec(s.slice(k, k + 10)))
    ) {
      push();
      c = cm[1];
      k += cm[0].length - 1;
    } else if (c !== null && s[k] === '}') {
      push();
      c = null;
    } else if (s.startsWith('**', k)) {
      push();
      b ^= 1;
      k++;
    } else if (s.startsWith('__', k)) {
      push();
      u ^= 1;
      k++;
    } else if (s[k] === '*') {
      push();
      i ^= 1;
    } else {
      cur += s[k];
    }
  }
  push();
  return runs;
}

function prepBlocks(text: string): Array<string | TableBlock> {
  const out: Array<string | TableBlock> = [];
  const L = text.replace(/\r/g, '').split('\n');
  for (let i = 0; i < L.length; i++) {
    if (!L[i].trim().startsWith('|')) {
      out.push(L[i]);
      continue;
    }
    const rows: string[][] = [];
    let header = false;
    while (i < L.length && L[i].trim().startsWith('|')) {
      const cells = L[i]
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) {
        if (rows.length === 1) header = true;
      } else {
        rows.push(cells);
      }
      i++;
    }
    i--;
    out.push({ rows, header });
  }
  return out;
}

function computeMargins(
  settings: PdfSettings,
  m: number,
): { MG: Margins; BE: number; BON: boolean } {
  const getVal = (raw: string): number =>
    raw === '' ? m : Math.max(0, Number(raw) || 0);
  const r: Margins = {
    t: getVal(settings.mgt),
    b: getVal(settings.mgb),
    l: getVal(settings.mgl),
    r: getVal(settings.mgr),
  };
  const st = settings.bs;
  const BON = st !== 'none';
  let BE = 0;
  if (BON) {
    const bw = Number(settings.bw) || 1.5;
    const ins = Number(settings.bi) || 20;
    const ex =
      (
        {
          double: bw * 4,
          thickthin: bw * 5,
          ornate: bw * 4 + 7,
          shadow: bw * 3 + 3,
        } as Record<string, number>
      )[st] || bw;
    BE = ins + ex;
    const pad = st === 'round' ? 14 : 10;
    r.l = Math.max(r.l, BE + pad);
    r.r = Math.max(r.r, BE + pad);
    r.t = Math.max(r.t, BE + pad + (settings.hd.trim() ? 16 : 0));
    r.b = Math.max(
      r.b,
      BE + pad + (settings.ft.trim() ? 14 : 0) + (settings.pn ? 14 : 0),
    );
  }
  return { MG: r, BE, BON };
}

function richPages(
  text: string,
  W: number,
  H: number,
  fs: number,
  lh: number,
  mkc: () => [HTMLCanvasElement, CanvasRenderingContext2D],
  tp: Array<() => HTMLCanvasElement>,
  rc: RenderCtx,
) {
  const { S, MG, fontCss } = rc;
  const [, x0] = mkc();
  const maxW = (W - MG.l - MG.r) * S;
  const ratio = lh / fs;
  const SZ: Record<number, number> = { 1: 1.9, 2: 1.5, 3: 1.2 };
  const fnt = (sz: number, b: boolean, i: boolean) =>
    `${i ? 'italic ' : ''}${b ? 'bold ' : ''}${sz * S}px ${fontCss}`;

  const mkToks = (s: string, fb: boolean): TextRun[] => {
    const t: TextRun[] = [];
    for (const r of parseInline(s)) {
      for (const p of r.t.split(/(\s+)/)) {
        if (p) t.push({ t: p, b: r.b || fb, i: r.i, u: r.u, c: r.c });
      }
    }
    return t;
  };

  const wrapToks = (toks: TextRun[], size: number, width: number) => {
    const out: Array<{ segs: TokenSeg[]; w: number }> = [];
    let cur: TokenSeg[] = [];
    let cw = 0;
    const fl = () => {
      while (cur.length && /^\s+$/.test(cur[cur.length - 1].t)) {
        cw -= cur.pop()!.w;
      }
      out.push({ segs: cur, w: cw });
      cur = [];
      cw = 0;
    };
    for (const tk of toks) {
      x0.font = fnt(size, tk.b, tk.i);
      const w = x0.measureText(tk.t).width;
      const ws = /^\s+$/.test(tk.t);
      if (ws && !cur.length) continue;
      if (cw + w > width) {
        if (ws) continue;
        if (cur.length) fl();
      }
      if (w > width) {
        for (const ch of Array.from(tk.t)) {
          const q = x0.measureText(ch).width;
          if (cw + q > width && cur.length) fl();
          cur.push({ ...tk, t: ch, w: q });
          cw += q;
        }
      } else {
        cur.push({ ...tk, w });
        cw += w;
      }
    }
    fl();
    return out;
  };

  const tableRows = (tb: TableBlock, out: TextLine[]) => {
    const n = Math.max(...tb.rows.map((r) => r.length));
    const cw = maxW / n;
    tb.rows.forEach((row, ri) => {
      const hdr = tb.header && ri === 0;
      const cells: Array<Array<{ segs: TokenSeg[]; w: number }>> = [];
      for (let k = 0; k < n; k++) {
        cells.push(wrapToks(mkToks(row[k] || '', hdr), fs, cw - 8 * S));
      }
      const nl = Math.max(1, ...cells.map((c) => c.length));
      out.push({
        tbl: true,
        cells,
        cw,
        hdr,
        size: fs,
        h: nl * fs * ratio + 8,
        gap: 0,
        segs: [],
      });
    });
  };

  const lines: TextLine[] = [];
  for (const raw of prepBlocks(text)) {
    if (typeof raw === 'string' && raw.trim() === '<<pb>>') {
      lines.push({ pb: true, h: 0, gap: 0, size: fs, segs: [] });
      continue;
    }
    if (typeof raw !== 'string') {
      tableRows(raw, lines);
      continue;
    }
    let s = raw;
    let al = 'l';
    let hd = 0;
    let mt: RegExpExecArray | null = null;
    if ((mt = /^\^([lcrj]) /.exec(s))) {
      al = mt[1];
      s = s.slice(3);
    }
    if ((mt = /^(#{1,3}) /.exec(s))) {
      hd = mt[1].length;
      s = s.slice(hd + 1);
    } else if (s.startsWith('- ')) {
      s = '• ' + s.slice(2);
    }
    const size = fs * (hd ? SZ[hd] : 1);
    const gap = hd ? size * 0.5 : 0;
    const toks: TextRun[] = [];
    for (const r of parseInline(s)) {
      for (const p of r.t.split(/(\s+)/)) {
        if (p) toks.push({ t: p, b: r.b || !!hd, i: r.i, u: r.u, c: r.c });
      }
    }
    if (!toks.length) {
      lines.push({ segs: [], size: fs, al, w: 0, gap: 0, h: fs * ratio });
      continue;
    }
    let cur: TokenSeg[] = [];
    let cw = 0;
    let first = true;
    let wr = false;
    const flush = (last?: boolean) => {
      while (cur.length && /^\s+$/.test(cur[cur.length - 1].t)) {
        cw -= cur.pop()!.w;
      }
      lines.push({
        segs: cur,
        size,
        al,
        w: cw,
        gap: first ? gap : 0,
        h: size * ratio,
        last: !!last,
      });
      first = false;
      wr = true;
      cur = [];
      cw = 0;
    };
    const add = (t: TextRun, w: number) => {
      cur.push({ ...t, w });
      cw += w;
    };
    for (const tk of toks) {
      x0.font = fnt(size, tk.b, tk.i);
      const w = x0.measureText(tk.t).width;
      const ws = /^\s+$/.test(tk.t);
      if (ws && wr && !cur.length) continue;
      if (cw + w > maxW) {
        if (ws) continue;
        if (cur.length) flush();
      }
      if (w > maxW) {
        for (const ch of Array.from(tk.t)) {
          const cwid = x0.measureText(ch).width;
          if (cw + cwid > maxW && cur.length) flush();
          add({ ...tk, t: ch }, cwid);
        }
      } else {
        add(tk, w);
      }
    }
    flush(true);
  }

  const avail = (H - MG.t - MG.b) * S;
  const pg: TextLine[][] = [[]];
  let used = 0;
  for (const L of lines) {
    if (L.pb) {
      if (pg[pg.length - 1].length) {
        pg.push([]);
        used = 0;
      }
      continue;
    }
    const hh = (L.h + L.gap) * S;
    if (used + hh > avail && pg[pg.length - 1].length) {
      pg.push([]);
      used = 0;
    }
    pg[pg.length - 1].push(L);
    used += hh;
  }

  for (const pl of pg) {
    if (!pl.length) continue;
    tp.push(() => {
      const [c, x] = mkc();
      x.fillStyle = '#000';
      let y = MG.t * S;
      for (const L of pl) {
        if (L.tbl && L.cells && L.cw !== undefined) {
          const top = y;
          const hpx = L.h * S;
          const lH = L.size * ratio;
          L.cells.forEach((cl, k) => {
            const cx = MG.l * S + k * L.cw!;
            if (L.hdr) {
              x.fillStyle = '#eeeeee';
              x.fillRect(cx, top, L.cw!, hpx);
            }
            x.strokeStyle = '#777777';
            x.lineWidth = S * 0.7;
            x.strokeRect(cx, top, L.cw!, hpx);
            cl.forEach((ln, j) => {
              let sx = cx + 4 * S;
              const base =
                top + 4 * S + j * lH * S + ((lH - L.size) * S) / 2 + L.size * S * 0.8;
              for (const g of ln.segs) {
                x.font = fnt(L.size, g.b, g.i);
                x.fillStyle = g.c || '#000';
                x.fillText(g.t, sx, base);
                if (g.u) {
                  x.fillRect(
                    sx,
                    base + L.size * S * 0.12,
                    g.w,
                    Math.max(1, L.size * S * 0.06),
                  );
                }
                sx += g.w;
              }
            });
          });
          y += hpx;
          continue;
        }
        y += L.gap * S;
        const lw = L.w || 0;
        let sx =
          L.al === 'c'
            ? MG.l * S + (maxW - lw) / 2
            : L.al === 'r'
              ? (W - MG.r) * S - lw
              : MG.l * S;
        const base = y + ((L.h - L.size) * S) / 2 + L.size * S * 0.8;
        const sp = L.segs.filter((g) => /^\s+$/.test(g.t)).length;
        const ex = L.al === 'j' && !L.last && sp ? (maxW - lw) / sp : 0;
        for (const g of L.segs) {
          x.font = fnt(L.size, g.b, g.i);
          x.fillStyle = g.c || '#000';
          x.fillText(g.t, sx, base);
          if (g.u) {
            x.fillRect(
              sx,
              base + L.size * S * 0.12,
              g.w,
              Math.max(1, L.size * S * 0.06),
            );
          }
          sx += g.w + (ex && /^\s+$/.test(g.t) ? ex : 0);
        }
        y += L.h * S;
      }
      return c;
    });
  }
}

function fitFontSize(
  text: string,
  W: number,
  H: number,
  fs: number,
  ratio: number,
  rc: RenderCtx,
): number {
  const mkc = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    return [c, c.getContext('2d')!];
  };
  let f = fs;
  for (; f > 7; f -= 0.5) {
    const t: Array<() => HTMLCanvasElement> = [];
    richPages(text, W, H, f, f * ratio, mkc, t, rc);
    if (t.length <= 1) break;
  }
  return f <= 7 ? fs : f;
}

function drawBorder(c: HTMLCanvasElement, rc: RenderCtx) {
  const { settings, S } = rc;
  const st = settings.bs;
  if (st === 'none') return;
  const x = c.getContext('2d')!;
  const bw = (Number(settings.bw) || 1.5) * S;
  const ins = (Number(settings.bi) || 20) * S;
  const col = settings.bc;
  const l = ins;
  const t = ins;
  const w = c.width - 2 * ins;
  const h = c.height - 2 * ins;
  x.save();
  x.strokeStyle = col;
  x.fillStyle = col;
  x.lineWidth = bw;
  x.setLineDash([]);
  x.lineJoin = 'miter';
  const R = (a: number, b: number, ww: number, hh: number, r?: number) => {
    x.beginPath();
    if (r && x.roundRect) x.roundRect(a, b, ww, hh, r);
    else x.rect(a, b, ww, hh);
    x.stroke();
  };
  if (st === 'single') {
    R(l, t, w, h);
  } else if (st === 'double') {
    R(l, t, w, h);
    const g = bw * 3;
    R(l + g, t + g, w - 2 * g, h - 2 * g);
  } else if (st === 'thickthin') {
    x.lineWidth = bw * 3;
    R(l, t, w, h);
    x.lineWidth = bw * 0.8;
    const g = bw * 3.5;
    R(l + g, t + g, w - 2 * g, h - 2 * g);
  } else if (st === 'dashed') {
    x.setLineDash([bw * 5, bw * 3]);
    R(l, t, w, h);
  } else if (st === 'dotted') {
    x.lineCap = 'round';
    x.setLineDash([0.1, bw * 2.2]);
    R(l, t, w, h);
  } else if (st === 'round') {
    R(l, t, w, h, 28 * S);
  } else if (st === 'corner') {
    const L = 40 * S;
    [
      [l, t, 1, 1],
      [l + w, t, -1, 1],
      [l, t + h, 1, -1],
      [l + w, t + h, -1, -1],
    ].forEach(([px, py, sx, sy]) => {
      x.beginPath();
      x.moveTo(px + sx * L, py);
      x.lineTo(px, py);
      x.lineTo(px, py + sy * L);
      x.stroke();
    });
  } else if (st === 'ornate') {
    R(l, t, w, h);
    const g = bw * 3;
    x.lineWidth = bw * 0.6;
    R(l + g, t + g, w - 2 * g, h - 2 * g);
    const d = 7 * S;
    [
      [l, t],
      [l + w, t],
      [l, t + h],
      [l + w, t + h],
    ].forEach(([px, py]) => {
      x.beginPath();
      x.moveTo(px, py - d);
      x.lineTo(px + d, py);
      x.lineTo(px, py + d);
      x.lineTo(px - d, py);
      x.closePath();
      x.fill();
    });
  } else if (st === 'shadow') {
    R(l, t, w, h);
    x.lineWidth = bw * 3;
    x.beginPath();
    x.moveTo(l + 4 * S, t + h + 3 * S);
    x.lineTo(l + w + 3 * S, t + h + 3 * S);
    x.lineTo(l + w + 3 * S, t + 4 * S);
    x.stroke();
  }
  x.restore();
}

function drawCoverPage(
  mkc: () => [HTMLCanvasElement, CanvasRenderingContext2D],
  W: number,
  H: number,
  rc: RenderCtx,
): HTMLCanvasElement {
  const { settings, S, BE, fontCss } = rc;
  const [c, x] = mkc();
  const t = settings.cvt.trim() || settings.ttl.trim();
  const s = settings.cvs.trim();
  const a = settings.cva.trim();
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  const put = (txt: string, sz: number, b: boolean, y: number, col: string) => {
    if (!txt) return;
    let f = sz * S;
    const ft = (k: number) => `${b ? 'bold ' : ''}${k}px ${fontCss}`;
    x.font = ft(f);
    const w = x.measureText(txt).width;
    const mx = (W - 2 * Math.max(60, BE + 20)) * S;
    if (w > mx) {
      f *= mx / w;
      x.font = ft(f);
    }
    x.fillStyle = col;
    x.fillText(txt, c.width / 2, y * S);
  };
  put(t, 38, true, H * 0.38, '#000000');
  x.fillStyle = '#888888';
  x.fillRect(c.width / 2 - 40 * S, H * 0.38 * S + 18 * S, 80 * S, 2 * S);
  put(s, 18, false, H * 0.38 + 60, '#444444');
  put(a, 14, false, H * 0.82, '#444444');
  x.textAlign = 'left';
  return c;
}

function drawHeaderFooterWatermark(
  c: HTMLCanvasElement,
  i: number,
  N: number,
  rc: RenderCtx,
) {
  const { settings, S, MG, BON, BE, fontCss } = rc;
  const x = c.getContext('2d')!;
  const al = settings.hfa;
  const t = settings.ttl.trim();
  const sub = (s: string) =>
    s
      .replace(/\{n\}/g, String(i + 1))
      .replace(/\{N\}/g, String(N))
      .replace(/\{title\}/g, t);
  const px = al === 'l' ? MG.l * S : al === 'r' ? c.width - MG.r * S : c.width / 2;
  x.fillStyle = '#555555';
  x.font = `${10 * S}px ${fontCss}`;
  x.textAlign = al === 'l' ? 'left' : al === 'r' ? 'right' : 'center';
  x.textBaseline = 'alphabetic';
  const h = settings.hd.trim();
  const f = settings.ft.trim();
  const maxW = c.width - (MG.l + MG.r) * S;
  if (h) {
    x.fillText(sub(h), px, (BON ? BE + 13 : Math.min(MG.t * 0.6, 30)) * S, maxW);
  }
  if (f) {
    x.fillText(
      sub(f),
      px,
      c.height -
        (BON ? BE + 8 : Math.min(MG.b / 2, 24)) * S -
        (settings.pn ? 12 * S : 0),
      maxW,
    );
  }
  x.textAlign = 'left';
  const wm = settings.wm.trim();
  if (wm) {
    x.save();
    if (BON) {
      x.beginPath();
      x.rect(BE * S, BE * S, c.width - 2 * BE * S, c.height - 2 * BE * S);
      x.clip();
    }
    x.globalAlpha = 0.13;
    x.fillStyle = '#000000';
    x.translate(c.width / 2, c.height / 2);
    x.rotate(-Math.atan2(c.height, c.width));
    let sz = Math.min(c.width, c.height) * 0.12;
    x.font = `bold ${sz}px ${fontCss}`;
    const w = x.measureText(wm).width;
    const dg = Math.hypot(c.width, c.height) * 0.75;
    if (w > dg) {
      sz *= dg / w;
      x.font = `bold ${sz}px ${fontCss}`;
    }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(wm, 0, 0);
    x.restore();
  }
}

function buildImagePages(
  mkc: () => [HTMLCanvasElement, CanvasRenderingContext2D],
  W: number,
  H: number,
  ip: Array<() => HTMLCanvasElement>,
  images: PdfImageItem[],
  rc: RenderCtx,
) {
  const { settings, S, MG, fontCss } = rc;
  const n = Number(settings.ipp) || 1;
  const sc = (Number(settings.isc) || 100) / 100;
  const va = settings.iva;
  const cols = n === 4 ? 2 : 1;
  const rows = n === 1 ? 1 : 2;
  const gap = 10 * S;
  const aw = (W - MG.l - MG.r) * S;
  const ah = (H - MG.t - MG.b) * S;
  const cw = (aw - gap * (cols - 1)) / cols;
  const ch = (ah - gap * (rows - 1)) / rows;

  for (let i = 0; i < images.length; i += n) {
    const chunk = images.slice(i, i + n);
    ip.push(() => {
      const [c, x] = mkc();
      chunk.forEach((im, j) => {
        const col = j % cols;
        const row = Math.floor(j / cols);
        const bw = im.img.naturalWidth;
        const bh = im.img.naturalHeight;
        const cp = (im.cap || '').trim();
        const cH = cp ? 16 * S : 0;
        const fl = settings.ifm === 'fill';
        const r = Math.min(cw / bw, (ch - cH) / bh, 3) * sc;
        const w = fl ? cw * sc : bw * r;
        const h = fl ? (ch - cH) * sc : bh * r;
        const ox = MG.l * S + col * (cw + gap);
        const oy = MG.t * S + row * (ch + gap) + (va === 'top' ? 0 : (ch - cH - h) / 2);
        if (fl) {
          const tg = w / h;
          let sw = bw;
          let sh = bh;
          if (bw / bh > tg) sw = bh * tg;
          else sh = bw / tg;
          x.drawImage(im.img, (bw - sw) / 2, (bh - sh) / 2, sw, sh, ox + (cw - w) / 2, oy, w, h);
        } else {
          x.drawImage(im.img, ox + (cw - w) / 2, oy, w, h);
        }
        if (cp) {
          x.fillStyle = '#333333';
          x.font = `${11 * S}px ${fontCss}`;
          x.textAlign = 'center';
          x.textBaseline = 'top';
          x.fillText(cp, ox + cw / 2, oy + h + 3 * S, cw);
          x.textAlign = 'left';
        }
      });
      return c;
    });
  }
}

export interface BuildPdfResult {
  pages: string[];
  W: number;
  H: number;
  S: number;
  tooManyPages?: number;
}

export async function buildPdfPages(
  settings: PdfSettings,
  images: PdfImageItem[],
): Promise<BuildPdfResult> {
  let [W, H] = PAGE_SIZES[settings.sz];
  if (settings.or === 'l') [W, H] = [H, W];
  const fs = Math.min(72, Math.max(6, Number(settings.fs) || 13));
  const m = Math.max(10, Number(settings.mg) || 50);
  const lsRatio = Number(settings.ls) || 1.6;
  const lh = fs * lsRatio;

  const { MG, BE, BON } = computeMargins(settings, m);
  const mx = W - 120;
  const my = H - 120;
  if (MG.l + MG.r > mx) {
    const k = mx / (MG.l + MG.r);
    MG.l *= k;
    MG.r *= k;
  }
  if (MG.t + MG.b > my) {
    const k = my / (MG.t + MG.b);
    MG.t *= k;
    MG.b *= k;
  }

  const S = Number(settings.qual) || 2;
  const JQ = S >= 3 ? 0.95 : S <= 1.5 ? 0.8 : 0.9;
  const fam = settings.ff || 'FreeSans BN';
  const fontCss = `"${fam}",${BASE_FONT}`;
  const sampleText = settings.txt || 'আমার সোনার বাংলা ABC 123';

  try {
    await Promise.allSettled([
      document.fonts.load(`${fs * S}px "${fam}"`, sampleText),
      document.fonts.load(`bold ${fs * S}px "${fam}"`, sampleText),
      document.fonts.load(`italic ${fs * S}px "${fam}"`, sampleText),
      document.fonts.load(`${fs * S}px "FreeSans BN"`, 'অ'),
    ]);
  } catch {
    // ignore font load errors
  }

  const rc: RenderCtx = { settings, S, JQ, MG, BE, BON, fontCss };

  const mkc = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = Math.round(W * S);
    c.height = Math.round(H * S);
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    return [c, x];
  };

  const tp: Array<() => HTMLCanvasElement> = [];
  const ip: Array<() => HTMLCanvasElement> = [];

  if (settings.txt.trim()) {
    const f = settings.fit1
      ? fitFontSize(settings.txt, W, H, fs, lsRatio, rc)
      : fs;
    richPages(settings.txt, W, H, f, f * lsRatio, mkc, tp, rc);
  }
  if (images.length) {
    buildImagePages(mkc, W, H, ip, images, rc);
  }

  const cvFn = settings.cv ? () => drawCoverPage(mkc, W, H, rc) : null;
  const all = [
    ...(cvFn ? [cvFn] : []),
    ...(settings.imgfirst ? [...ip, ...tp] : [...tp, ...ip]),
  ];

  if (all.length > 300) {
    return { pages: [], W, H, S, tooManyPages: all.length };
  }

  const pages: string[] = [];
  all.forEach((fn, i) => {
    const c = fn();
    drawBorder(c, rc);
    drawHeaderFooterWatermark(c, i, all.length, rc);
    if (settings.pn) {
      const x = c.getContext('2d')!;
      x.fillStyle = '#555';
      x.font = `${10 * S}px sans-serif`;
      x.textAlign = 'center';
      x.textBaseline = 'alphabetic';
      x.fillText(
        String(i + 1),
        c.width / 2,
        c.height - (BON ? BE + 8 : Math.min(MG.b / 2, 24)) * S,
      );
    }
    pages.push(c.toDataURL('image/jpeg', JQ));
    c.width = 0;
    c.height = 0;
  });

  return { pages, W, H, S };
}

export async function shrinkImage(img: HTMLImageElement): Promise<HTMLImageElement> {
  const M = 3000;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const k = Math.min(1, M / Math.max(w, h));
  if (k === 1) return img;
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  const n = new Image();
  n.src = c.toDataURL('image/jpeg', 0.9);
  await n.decode();
  return n;
}

export async function rotateImage90(
  item: PdfImageItem,
): Promise<PdfImageItem | null> {
  const w = item.img.naturalWidth;
  const h = item.img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = h;
  c.height = w;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, h, w);
  x.translate(h, 0);
  x.rotate(Math.PI / 2);
  x.drawImage(item.img, 0, 0);
  const ni = new Image();
  ni.src = c.toDataURL('image/jpeg', 0.92);
  try {
    await ni.decode();
    return { ...item, img: ni, url: ni.src };
  } catch {
    return null;
  }
}

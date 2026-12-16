/* Minimal offline PDF writer: JPEG pages + optional RC4-128 encryption */

export interface PdfPageInput {
  jpg: Uint8Array;
  w: number;
  h: number;
}

function md5(d: Uint8Array): Uint8Array {
  const K = new Int32Array(64);
  const R = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  for (let i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  }
  const n = d.length;
  const t = (((n + 8) >> 6) + 1) << 6;
  const m = new Uint8Array(t);
  m.set(d);
  m[n] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(t - 8, (n << 3) >>> 0, true);
  dv.setUint32(t - 4, Math.floor(n / 536870912), true);

  let a0 = 0x67452301 | 0;
  let b0 = 0xefcdab89 | 0;
  let c0 = 0x98badcfe | 0;
  let d0 = 0x10325476 | 0;

  for (let o = 0; o < t; o += 64) {
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i] + dv.getInt32(o + g * 4, true)) | 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << R[i]) | (F >>> (32 - R[i])))) | 0;
    }
    a0 = (a0 + A) | 0;
    b0 = (b0 + B) | 0;
    c0 = (c0 + C) | 0;
    d0 = (d0 + D) | 0;
  }

  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setInt32(0, a0, true);
  ov.setInt32(4, b0, true);
  ov.setInt32(8, c0, true);
  ov.setInt32(12, d0, true);
  return out;
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i++) s[i] = i;
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
  }
  const o = new Uint8Array(data.length);
  for (let k = 0, i = 0, j = 0; k < data.length; k++) {
    i = (i + 1) & 255;
    j = (j + s[i]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
    o[k] = data[k] ^ s[(s[i] + s[j]) & 255];
  }
  return o;
}

const cat = (...a: Uint8Array[]): Uint8Array => {
  const n = a.reduce((x, y) => x + y.length, 0);
  const o = new Uint8Array(n);
  let p = 0;
  for (const y of a) {
    o.set(y, p);
    p += y.length;
  }
  return o;
};

const enc = (s: string): Uint8Array => {
  const o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i) & 255;
  return o;
};

const hex = (b: Uint8Array): string =>
  '<' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('') + '>';

const PAD = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

function padPw(p: string): Uint8Array {
  const b = new TextEncoder().encode(p).slice(0, 32);
  return cat(b, PAD.slice(0, 32 - b.length));
}

export function makePdf(
  pages: PdfPageInput[],
  W: number,
  H: number,
  pw?: string,
): Uint8Array {
  const id = crypto.getRandomValues(new Uint8Array(16));
  let key: Uint8Array | null = null;
  let O: Uint8Array = new Uint8Array(0);
  let U: Uint8Array = new Uint8Array(0);
  const P = -1836;

  if (pw) {
    const up = padPw(pw);
    const op = padPw(pw);
    let h = md5(op);
    for (let i = 0; i < 50; i++) h = md5(h);
    const ok = h.slice(0, 16);
    let o = rc4(ok, up);
    for (let i = 1; i <= 19; i++) o = rc4(ok.map((x) => x ^ i), o);
    O = o;
    const pb = new Uint8Array(4);
    new DataView(pb.buffer).setInt32(0, P, true);
    let k = md5(cat(up, O, pb, id));
    for (let i = 0; i < 50; i++) k = md5(k.slice(0, 16));
    key = k.slice(0, 16);
    let u = rc4(key, md5(cat(PAD, id)));
    for (let i = 1; i <= 19; i++) u = rc4(key.map((x) => x ^ i), u);
    U = cat(u, new Uint8Array(16));
  }

  const encStream = (num: number, data: Uint8Array): Uint8Array => {
    if (!key) return data;
    const nb = new Uint8Array([num & 255, (num >> 8) & 255, (num >> 16) & 255, 0, 0]);
    return rc4(md5(cat(key, nb)).slice(0, 16), data);
  };

  const chunks: Uint8Array[] = [];
  const offs: number[] = [];
  let pos = 0;
  const push = (b: Uint8Array) => {
    chunks.push(b);
    pos += b.length;
  };
  const obj = (num: number, dict: string, stream?: Uint8Array) => {
    offs[num] = pos;
    if (stream) {
      const s = encStream(num, stream);
      push(enc(`${num} 0 obj\n<< ${dict} /Length ${s.length} >>\nstream\n`));
      push(s);
      push(enc('\nendstream\nendobj\n'));
    } else {
      push(enc(`${num} 0 obj\n${dict}\nendobj\n`));
    }
  };

  push(enc('%PDF-1.4\n'));
  push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const n = pages.length;
  const total = 2 + n * 3 + (key ? 1 : 0);

  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(
    2,
    `<< /Type /Pages /Count ${n} /Kids [${pages
      .map((_, i) => `${3 + i * 3} 0 R`)
      .join(' ')}] >>`,
  );

  pages.forEach((p, i) => {
    const pn = 3 + i * 3;
    obj(
      pn,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(
        2,
      )}] /Resources << /XObject << /Im0 ${pn + 2} 0 R >> >> /Contents ${
        pn + 1
      } 0 R >>`,
    );
    obj(pn + 1, '', enc(`q ${W.toFixed(2)} 0 0 ${H.toFixed(2)} 0 0 cm /Im0 Do Q`));
    obj(
      pn + 2,
      `/Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      p.jpg,
    );
  });

  if (key) {
    obj(
      2 + n * 3 + 1,
      `<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${P} /O ${hex(O)} /U ${hex(
        U,
      )} >>`,
    );
  }

  const xr = pos;
  let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= total; i++) {
    x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  }
  x += `trailer\n<< /Size ${total + 1} /Root 1 0 R ${
    key ? `/Encrypt ${total} 0 R ` : ''
  }/ID [${hex(id)} ${hex(id)}] >>\nstartxref\n${xr}\n%%EOF`;
  push(enc(x));

  return cat(...chunks);
}

export function dataUrlPagesToPdfInputs(
  pages: string[],
  widthPx: number,
  heightPx: number,
): PdfPageInput[] {
  return pages.map((p) => {
    const a = atob(p.split(',')[1]);
    const u = new Uint8Array(a.length);
    for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i);
    return { jpg: u, w: widthPx, h: heightPx };
  });
}

/* Bijoy (ANSI) -> Unicode Converter */

const BJMAP: Record<string, string> = {
  K: 'ক', L: 'খ', M: 'গ', N: 'ঘ', O: 'ঙ', P: 'চ', Q: 'ছ', R: 'জ', S: 'ঝ', T: 'ঞ',
  U: 'ট', V: 'ঠ', W: 'ড', X: 'ঢ', Y: 'ণ', Z: 'ত', _: 'থ', '`': 'দ', a: 'ধ', b: 'ন',
  c: 'প', d: 'ফ', e: 'ব', f: 'ভ', g: 'ম', h: 'য', i: 'র', j: 'ল', k: 'শ', l: 'ষ',
  m: 'স', n: 'হ', o: 'ড়', p: 'ঢ়', q: 'য়', r: 'ৎ', s: 'ং', t: 'ঃ', u: 'ঁ',
  A: 'অ', B: 'ই', C: 'ঈ', D: 'উ', E: 'ঊ', F: 'ঋ', G: 'এ', H: 'ঐ', I: 'ও', J: 'ঔ',
  v: 'া', w: 'ি', x: 'ী', y: 'ু', z: 'ু', '~': 'ূ', '…': 'ৃ', '†': 'ে', '‡': 'ে',
  'ˆ': 'ৈ', '‰': 'ৈ', 'Š': 'ৗ', '&': '্', 'ª': '্র', '¨': '্য', '^': '্ব',
  'œ': '্ন', '¶': 'ক্ষ', 'Î': 'ত্র',
  '|': '।', 'Ô': '‘', 'Õ': '’', 'Ò': '“', 'Ó': '”', '©': '\uE000',
};

const BDIG = '০১২৩৪৫৬৭৮৯';
const C_ = '[\u0995-\u09B9\u09DC\u09DD\u09DF\u09CE]';
const CL = `${C_}(?:\u09CD${C_})*`;

export function parseCustomBijoyMap(txt: string): Array<[string, string]> {
  const m: Array<[string, string]> = [];
  (txt || '').split('\n').forEach((l) => {
    const i = l.indexOf('=');
    if (i > 0) {
      const k = l.slice(0, i).trim();
      const v = l.slice(i + 1).trim();
      if (k && v) m.push([k, v]);
    }
  });
  return m.sort((a, b) => b[0].length - a[0].length);
}

export function bijoy2uni(
  src: string,
  opt?: { digits?: boolean; custom?: string },
): { text: string; bad: string[] } {
  const options = opt || {};
  const cm = parseCustomBijoyMap(options.custom || '');
  const bad = new Set<string>();
  const s = src.replace(/\r/g, '');
  let o = '';

  for (let i = 0; i < s.length; ) {
    let hit = false;
    for (const [k, v] of cm) {
      if (s.startsWith(k, i)) {
        o += v;
        i += k.length;
        hit = true;
        break;
      }
    }
    if (hit) continue;

    const ch = s[i];
    if (ch === 'A' && s[i + 1] === 'v') {
      o += 'আ';
      i += 2;
      continue;
    }
    if (options.digits !== false && ch >= '0' && ch <= '9') {
      o += BDIG[+ch];
      i++;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(BJMAP, ch)) {
      o += BJMAP[ch];
      i++;
      continue;
    }
    if (
      ch.charCodeAt(0) > 127 &&
      !/[\u0980-\u09FF\u200C\u200D\u2013\u2014\u2018-\u201D\u2022\u00A0]/.test(ch)
    ) {
      bad.add(ch);
    }
    o += ch;
    i++;
  }

  o = o.replace(new RegExp(`(${CL})\uE000`, 'g'), '\u09B0\u09CD$1');
  o = o.replace(/\uE000/g, '').replace(/\u09CD{2,}/g, '\u09CD');
  o = o.replace(new RegExp(`([\u09BF\u09C7\u09C8])(${CL})`, 'g'), '$2$1');
  o = o.replace(/\u09C7\u09BE/g, '\u09CB').replace(/\u09C7\u09D7/g, '\u09CC');
  return { text: o, bad: [...bad] };
}

export function looksBijoy(t: string): boolean {
  const sp = (t.match(/[†‡ˆ‰Š…ª¨©¶Îœ¯ÍšÂ]/g) || []).length;
  const bn = (t.match(/[\u0980-\u09FF]/g) || []).length;
  return sp >= 2 && bn < t.length * 0.2;
}

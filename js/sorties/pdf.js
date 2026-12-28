// Un PDF écrit à la main (Gᴿ 1.3, Q383) : aucune bibliothèque (P4). A4, polices standard du format (Helvetica,
// que tout lecteur de PDF connaît), texte sélectionnable, tableaux et pages numérotées. Sans DOM.
// Le document est une liste de blocs ; cet écrivain ne sait rien du carnet.

/** @typedef {keyof typeof W} Police */

/**
 * @typedef {{t: 'titre'|'sous'|'texte'|'petit', texte: string}
 *  | {t: 'liste', lignes: string[]}
 *  | {t: 'chiffres', chiffres: Array<[string, string]>}
 *  | {t: 'table', entetes: string[], parts: number[], lignes: string[][]}} BlocPdf
 * @typedef {{titre: string, sous: string[], pied: string, blocs: BlocPdf[], quand?: Date}} DocPdf
 */

const L = 595.28;

const H = 841.89;

const MARGE = 48;

const BAS = 56;

const LARGE = L - 2 * MARGE;

/** Largeurs des caractères 32 à 255 (codage Windows-1252), en millièmes de la taille. */
const W = {
  R: '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 0 556 0 222 556 333 1000 556 556 333 1000 667 333 1000 0 611 0 0 222 222 333 333 350 556 1000 333 1000 500 333 944 0 500 500 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500'
    .split(' ')
    .map(Number),
  B: '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 0 556 0 278 556 500 1000 556 556 333 1000 667 333 1000 0 611 0 0 278 278 500 500 350 556 1000 333 1000 556 333 944 0 500 556 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556'
    .split(' ')
    .map(Number)
};

const CODES = (() => {
  /** @type {Map<string, number>} */
  const m = new Map();
  const d = new TextDecoder('windows-1252');
  for (let c = 32; c < 256; c++) if (c !== 127) m.set(d.decode(Uint8Array.of(c)), c);
  return m;
})();

/** Signes que le codage du PDF n'a pas : écrits autrement, jamais perdus en silence quand ils ont un sens. */
const AUTREMENT = /** @type {Record<string, string>} */ ({
  '→': '-',
  '←': '-',
  '≥': '>=',
  '≤': '<=',
  '≈': 'env. ',
  '−': '-',
  '✓': 'oui',
  '✗': 'non',
  '★': '',
  'ᴿ': 'R',
  '\u202F': ' ',
  '\u2009': ' ',
  '\u2011': '-',
  'ł': 'l',
  'Ł': 'L',
  'đ': 'd',
  'Đ': 'D',
  'ı': 'i',
  '\t': ' '
});

/**
 * Un texte en octets Windows-1252 (chaîne de caractères 32 à 255). Un signe inconnu perd son accent, sinon
 * devient « ? » ; les émojis disparaissent. @param {string} s
 */
export function coder(s) {
  let r = '';
  for (const c of String(s)
    .normalize('NFC')
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu, x => AUTREMENT[x] ?? (CODES.has(x) ? x : ''))) {
    const k = CODES.get(c);
    if (k !== undefined) {
      r += String.fromCharCode(k);
      continue;
    }
    if (c < ' ' && c !== '\t') continue;
    const a = AUTREMENT[c] ?? c.normalize('NFD').replace(/\p{M}/gu, '');
    for (const x of a) r += String.fromCharCode(CODES.get(x) ?? 63);
  }
  return r;
}

/** Largeur d'un texte codé. @param {string} s @param {number} taille @param {Police} [p] */
export function largeur(s, taille, p = 'R') {
  let n = 0;
  for (let i = 0; i < s.length; i++) n += W[p][s.charCodeAt(i) - 32] ?? 0;
  return (n * taille) / 1000;
}

/**
 * Coupe un texte codé en lignes qui tiennent dans une largeur (un mot trop long est coupé).
 * @param {string} s @param {number} large @param {number} taille @param {Police} [p]
 */
export function couper(s, large, taille, p = 'R') {
  /** @type {string[]} */
  const lignes = [];
  let l = '';
  for (let mot of s.split(/ +/).filter(Boolean)) {
    const essai = l ? l + ' ' + mot : mot;
    if (largeur(essai, taille, p) <= large) {
      l = essai;
      continue;
    }
    if (l) lignes.push(l);
    while (largeur(mot, taille, p) > large && mot.length > 1) {
      let k = mot.length - 1;
      while (k > 1 && largeur(mot.slice(0, k), taille, p) > large) k--;
      lignes.push(mot.slice(0, k));
      mot = mot.slice(k);
    }
    l = mot;
  }
  if (l) lignes.push(l);
  return lignes.length ? lignes : [''];
}

const hex = (/** @type {string} */ s) => '<' + [...s].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('') + '>';

const n2 = (/** @type {number} */ x) => String(Math.round(x * 100) / 100);

/** Titre du document, en UTF-16 (les métadonnées ne suivent pas le codage des pages). @param {string} s */
const utf16 = s => '<FEFF' + [...Array(s.length)].map((_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';

const NUIT = '0.149 0.122 0.188';

const OCRE = '0.89 0.706 0.353';

const ENCRE = '0.165 0.137 0.125';

const GRIS = '0.369 0.325 0.282';

const SABLE = '0.929 0.89 0.827';

const CLAIR = '0.98 0.945 0.863';

/** @param {DocPdf} doc @returns {Uint8Array<ArrayBuffer>} */
export function ecrirePdf(doc) {
  /** @type {string[]} */
  const pages = [];
  let c = '',
    y = 0;
  const texte = (
    /** @type {string} */ s,
    /** @type {number} */ x,
    /** @type {number} */ yy,
    /** @type {number} */ taille,
    /** @type {Police} */ p = 'R',
    coul = ENCRE
  ) => {
    if (s) c += `BT /${p} ${taille} Tf ${coul} rg ${n2(x)} ${n2(yy)} Td ${hex(s)} Tj ET\n`;
  };
  const pave = (
    /** @type {number} */ x,
    /** @type {number} */ yy,
    /** @type {number} */ w,
    /** @type {number} */ h,
    /** @type {string} */ coul
  ) => {
    c += `${coul} rg ${n2(x)} ${n2(yy)} ${n2(w)} ${n2(h)} re f\n`;
  };
  const page = () => {
    if (c) pages.push(c);
    c = '';
    y = H - MARGE;
  };
  /** Assez de place, sinon une nouvelle page. @param {number} h */
  const place = h => {
    if (y - h < BAS) {
      page();
      return true;
    }
    return false;
  };
  /**
   * @param {string} t
   * @param {number} taille
   * @param {Police} p
   * @param {string} coul
   * @param {number} [x]
   * @param {number} [large]
   */
  const paragraphe = (t, taille, p, coul, x = MARGE, large = LARGE) => {
    for (const brut of t.split(/\r?\n/))
      for (const l of couper(coder(brut), large, taille, p)) {
        const h = taille * 1.4;
        place(h);
        y -= h;
        texte(l, x, y + taille * 0.3, taille, p, coul);
      }
  };

  // en-tête : bandeau nuit, liseré ocre
  y = H;
  const titre = couper(coder(doc.titre), LARGE, 22, 'B');
  const sous = doc.sous.filter(Boolean).flatMap(s => couper(coder(s), LARGE, 11));
  const haut = 34 + titre.length * 27 + sous.length * 16 + 14;
  pave(0, H - haut, L, haut, NUIT);
  pave(0, H - haut - 3, L, 3, OCRE);
  y = H - 34;
  for (const l of titre) {
    y -= 20;
    texte(l, MARGE, y, 22, 'B', OCRE);
    y -= 7;
  }
  for (const l of sous) {
    y -= 13;
    texte(l, MARGE, y, 11, 'R', CLAIR);
    y -= 3;
  }
  y = H - haut - 18;

  for (const b of doc.blocs) {
    if (b.t === 'titre') {
      place(64);
      y -= 30;
      pave(MARGE, y - 5, LARGE, 1.2, OCRE);
      texte(couper(coder(b.texte), LARGE, 15, 'B')[0], MARGE, y, 15, 'B', NUIT);
      y -= 12;
    } else if (b.t === 'sous') {
      place(40);
      y -= 6;
      paragraphe(b.texte, 11.5, 'B', ENCRE);
    } else if (b.t === 'texte') {
      paragraphe(b.texte, 10.5, 'R', ENCRE);
      y -= 3;
    } else if (b.t === 'petit') {
      paragraphe(b.texte, 9, 'R', GRIS);
      y -= 3;
    } else if (b.t === 'liste') {
      for (const l of b.lignes) {
        if (y - 15 < BAS) page();
        texte(coder('•'), MARGE + 2, y - 10.5 * 1.4 + 10.5 * 0.3, 10.5);
        paragraphe(l, 10.5, 'R', ENCRE, MARGE + 14, LARGE - 14);
        y -= 1.5;
      }
      y -= 3;
    } else if (b.t === 'chiffres') {
      const w = LARGE / Math.max(1, b.chiffres.length);
      place(48);
      y -= 44;
      b.chiffres.forEach(([v, lib], i) => {
        pave(MARGE + i * w, y, w - 6, 40, SABLE);
        texte(couper(coder(v), w - 18, 15, 'B')[0], MARGE + i * w + 8, y + 20, 15, 'B', NUIT);
        texte(couper(coder(lib), w - 18, 8.5)[0], MARGE + i * w + 8, y + 8, 8.5, 'R', GRIS);
      });
      y -= 6;
    } else if (b.t === 'table') {
      const total = b.parts.reduce((a, x) => a + x, 0);
      const ws = b.parts.map(x => (x / total) * LARGE);
      const xs = ws.map((_, i) => MARGE + ws.slice(0, i).reduce((a, x) => a + x, 0));
      const tete = () => {
        y -= 18;
        pave(MARGE, y, LARGE, 17, SABLE);
        b.entetes.forEach((e, i) => texte(couper(coder(e), ws[i] - 6, 8.5, 'B')[0], xs[i] + 4, y + 5, 8.5, 'B', GRIS));
      };
      if (y - 50 < BAS) page();
      tete();
      for (const l of b.lignes) {
        const cases = l.map((v, i) => couper(coder(v.replace(/\s+/g, ' ')), ws[i] - 6, 9.5));
        const h = Math.max(...cases.map(x => x.length)) * 12 + 5;
        if (place(h)) tete();
        y -= h;
        cases.forEach((ls, i) => ls.forEach((s, k) => texte(s, xs[i] + 4, y + h - 11 - k * 12, 9.5)));
        pave(MARGE, y, LARGE, 0.5, SABLE);
      }
      y -= 8;
    }
  }
  page();

  // pied : sur chaque page
  const pied = couper(coder(doc.pied), LARGE - 60, 8.5)[0];
  const corps = pages.map((p, i) => {
    c = p;
    const n = `${i + 1} / ${pages.length}`;
    texte(pied, MARGE, 30, 8.5, 'R', GRIS);
    texte(n, L - MARGE - largeur(n, 8.5), 30, 8.5, 'R', GRIS);
    return c;
  });

  const d = doc.quand ?? new Date();
  const z = (/** @type {number} */ x) => String(x).padStart(2, '0');
  const quand = `(D:${d.getUTCFullYear()}${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}${z(d.getUTCHours())}${z(d.getUTCMinutes())}${z(d.getUTCSeconds())}Z)`;
  /** @type {string[]} */
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (fr-BE) /ViewerPreferences << /DisplayDocTitle true >> >>',
    `<< /Type /Pages /Count ${corps.length} /Kids [${corps.map((_, i) => `${6 + 2 * i} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Title ${utf16(doc.titre)} /CreationDate ${quand} >>`,
    ...corps.flatMap((p, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${7 + 2 * i} 0 R >>`,
      `<< /Length ${p.length} >>\nstream\n${p}endstream`
    ])
  ];
  let f = '%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n';
  const ou = objets.map((o, i) => {
    const p = f.length;
    f += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return p;
  });
  const xref = f.length;
  f += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${ou.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const octets = new Uint8Array(f.length);
  for (let i = 0; i < f.length; i++) octets[i] = f.charCodeAt(i);
  return octets;
}

// Lire un tableau reçu (Gᴿ 1.9, PR19 et PR21) : Excel, Numbers ou un éditeur de texte. Le fichier peut venir de n'importe qui : taille,
// lignes et cellules bornées, aucune formule lue ni gardée. Aucun DOM.

export const LIMITES = /** @type {const} */ ({ octets: 2_000_000, lignes: 20_000, colonnes: 60, cellule: 4000 });

/** Le séparateur le plus fréquent dans la première ligne, hors guillemets. @param {string} t */
function separateur(t) {
  const n = { ';': 0, ',': 0, '\t': 0 };
  let g = false;
  for (const c of t) {
    if (c === '"') g = !g;
    else if (!g && (c === '\n' || c === '\r')) break;
    else if (!g && c in n) n[/** @type {';'} */ (c)]++;
  }
  return n[';'] >= n[','] && n[';'] >= n['\t'] ? ';' : n['\t'] > n[','] ? '\t' : ',';
}

/** Une cellule en texte simple : sans l'apostrophe qui empêche une formule, sans caractère de commande. @param {string} s */
const propre = s =>
  s
    .slice(0, LIMITES.cellule)
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/^'(?=[=+\-@\t])/, '')
    .trim();

/**
 * Les lignes d'un tableau ; null s'il est trop gros ou vide.
 * @param {string} texte
 * @returns {string[][]|null}
 */
export function lireLignes(texte) {
  if (typeof texte !== 'string' || !texte.trim() || texte.length > LIMITES.octets || texte.includes('\u0000')) return null;
  const t = texte.replace(/^\uFEFF/, '').replace(/^sep=.\r?\n/i, ''),
    sep = separateur(t);
  /** @type {string[][]} */ const out = [];
  let l = /** @type {string[]} */ ([]),
    c = '',
    g = false;
  const cellule = () => {
    if (l.length < LIMITES.colonnes) l.push(propre(c));
    c = '';
  };
  const ligne = () => {
    cellule();
    if (l.some(Boolean)) out.push(l);
    l = [];
  };
  for (let i = 0; i < t.length && out.length <= LIMITES.lignes; i++) {
    const x = t[i];
    if (g) {
      if (x === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else g = false;
      } else c += x;
    } else if (x === '"' && !c.trim()) {
      g = true;
      c = '';
    } else if (x === sep) cellule();
    else if (x === '\n' || x === '\r') {
      if (x === '\r' && t[i + 1] === '\n') i++;
      ligne();
    } else c += x;
  }
  if (c || l.length) ligne();
  return out.length > LIMITES.lignes || !out.length ? null : out;
}

const simple = (/** @type {string} */ s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Où est chaque colonne, par son titre, quel que soit l'ordre ; null s'il manque une colonne nécessaire.
 * @param {string[]} entetes
 * @param {Record<string, string[]>} noms
 * @param {string[]} necessaires
 */
export function colonnes(entetes, noms, necessaires) {
  const e = entetes.map(simple),
    /** @type {Record<string, number>} */ m = {};
  for (const [k, l] of Object.entries(noms)) {
    const i = e.findIndex(x => l.includes(x));
    if (i >= 0) m[k] = i;
  }
  return necessaires.every(k => k in m) ? m : null;
}

/** Un jour écrit « 2027-01-13 », « 13/01/2027 », « 13.1.27 » → minuit ici ; null si ce n'est pas un vrai jour. @param {string} s */
export function lireJour(s) {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s),
    be = /^(?:\p{L}+\.?\s+)?(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/u.exec(s);
  const [a, m, j] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : be
      ? [Number(be[3]) + (be[3].length === 2 ? 2000 : 0), Number(be[2]), Number(be[1])]
      : [0, 0, 0];
  const d = new Date(a, m - 1, j);
  return a >= 1950 && a <= 2200 && d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === j ? d.getTime() : null;
}

/** Un nombre à la française ou à l'anglaise ; null si ce n'en est pas un. @param {string} s */
export function lireNombre(s) {
  const t = s
    .replace(/[\s\u00A0]/g, '')
    .replace(',', '.')
    .replace('−', '-');
  return /^[+-]?\d{1,9}(\.\d{1,6})?$/.test(t) ? Number(t) : null;
}

/** Des minutes : « 90 », « 1h30 », « 1 h », « 1:30 ». @param {string} s */
export function lireMinutes(s) {
  const t = s.toLowerCase().replace(/\s/g, ''),
    h = /^(\d{1,2})(?:h|:)(\d{1,2})?(?:min|m)?$/.exec(t),
    m = /^(\d{1,3})(?:[.,]0+)?(?:min|mn|m|')?$/.exec(t),
    v = h ? Number(h[1]) * 60 + Number(h[2] ?? 0) : m ? Number(m[1]) : NaN;
  return Number.isFinite(v) && v <= 600 ? v : null;
}

// Un jour est une date, pas une heure (1.7.2, AC5, Q498). Dans l'app, un jour reste « minuit, ici » : tous les calculs s'en
// servent. Sur le téléphone, dans la sauvegarde et dans l'export, il s'écrit « 2027-01-13 » : la même date partout, que l'on
// soit à Bruxelles, à Lisbonne ou à Montréal. La traduction se fait ici, et seulement ici.
//
// Avant la 1.7.2, un jour était gardé comme une heure (minuit en Belgique). Ces valeurs se lisent encore : une heure pile qui
// n'est pas minuit ici est le minuit d'ailleurs le plus proche. Une vraie heure (Date.now()) n'est jamais une heure pile.

/** @typedef {import('./modele.js').Element} Element */

/** Les champs qui disent un jour, par type. @type {Record<string, string[]>} */
export const CHAMPS_JOUR = {
  cycle: ['debut'],
  prevue: ['jour'],
  objectif: ['echeance', 'debut'],
  periode: ['debut', 'fin'],
  episode: ['debut', 'fin'],
  mesure: ['date'],
  bilan: ['date'],
  bloc: ['monte'],
  coach: ['depuis']
};

/** Les listes dont chaque ligne porte un jour. @type {Record<string, Array<[string, string]>>} */
const LISTES_JOUR = { cycle: [['decalages', 'depuis']], episode: [['lignes', 'date']] };

/** Un champ de texte qui finit par un jour (« objectif|jour »). @type {Record<string, string[]>} */
const CLES_JOUR = { reco: ['cle'] };

/** Tous les fuseaux du monde sont décalés d'un nombre entier de quarts d'heure. */
const QUART = 900_000;

const DEMI_JOUR = 43_200_000;

const FORME = /^(\d{4})-(\d{2})-(\d{2})$/;

const deux = (/** @type {number} */ n) => String(n).padStart(2, '0');

/**
 * Une valeur gardée comme une heure est-elle un jour ?
 * @param {unknown} v
 * @returns {v is number}
 */
const estPile = v => typeof v === 'number' && Number.isFinite(v) && v > 0 && v % QUART === 0;

/** Le minuit d'ici le plus proche d'un minuit d'ailleurs. @param {number} v */
export const minuitProche = v => (estPile(v) ? new Date(v + DEMI_JOUR).setHours(0, 0, 0, 0) : v);

/** Ce qui se garde : la date. @param {unknown} v @returns {unknown} */
export function enDate(v) {
  if (!estPile(v)) return v;
  const d = new Date(minuitProche(v));
  return `${String(d.getFullYear()).padStart(4, '0')}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

/** Ce que l'app lit : minuit, ici. @param {unknown} v @returns {unknown} */
export function enMinuit(v) {
  const m = typeof v === 'string' ? FORME.exec(v) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : estPile(v) ? minuitProche(v) : v;
}

/**
 * @param {Element} el @param {(v: unknown) => unknown} f
 * @returns {Element} le même élément si rien ne change
 */
function traduire(el, f) {
  const simples = CHAMPS_JOUR[el.type],
    listes = LISTES_JOUR[el.type],
    cles = CLES_JOUR[el.type];
  if (!simples && !listes && !cles) return el;
  if (el.type === 'mesure' && el.champs.seance?.v) return el; // prise pendant une journée tests : c'est une heure
  /** @type {Record<string, import('./modele.js').Champ>|null} */
  let champs = null;
  const poser = (/** @type {string} */ k, /** @type {unknown} */ v) => {
    if (v !== el.champs[k].v) (champs ??= { ...el.champs })[k] = { ...el.champs[k], v };
  };
  for (const k of simples ?? []) if (el.champs[k]) poser(k, f(el.champs[k].v));
  for (const [k, c] of listes ?? []) {
    const l = el.champs[k]?.v;
    if (Array.isArray(l) && l.some(x => x && f(x[c]) !== x[c]))
      poser(
        k,
        l.map(x => (x && typeof x === 'object' && c in x ? { ...x, [c]: f(x[c]) } : x))
      );
  }
  for (const k of cles ?? []) {
    const v = el.champs[k]?.v;
    if (typeof v === 'string')
      poser(
        k,
        v.replace(/(^|\|)(\d{12,14}|\d{4}-\d{2}-\d{2})$/, (_, a, b) => a + String(f(b.includes('-') ? b : Number(b))))
      );
  }
  return champs ? { ...el, champs } : el;
}

/** Un élément tel qu'il s'écrit (téléphone, sauvegarde, export). @param {Element} el */
export const aEcrire = el => traduire(el, enDate);

/** Un élément tel que l'app s'en sert. @param {Element} el */
export const aLire = el => traduire(el, enMinuit);

// Ce que l'athlète peut régler (Gᴿ 1.9, 27/12/2026 : « tout paramètre qui peut évoluer reste réglable »). Chaque nombre a
// une valeur de départ qui marche sans rien toucher, des bornes, et se règle là où il se lit (ecrans/reglerici.js). Seul ce
// qui s'écarte du départ est gardé, dans le champ « reglages » du profil. Aucun DOM. Des repères de l'app, à revoir avec
// l'usage ; doigts et allègements à faire relire par un professionnel (N25).

import { lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {{d: number, min: number, max: number, pas?: number}} Borne */
/** @typedef {keyof typeof REGLAGES} CleReglage */

export const REGLAGES = /** @type {const} */ ({
  // l'habitude (PR4) : sur combien de semaines, et ce qui s'en écarte nettement
  habSemaines: { d: 8, min: 4, max: 26 },
  habPct: { d: 30, min: 10, max: 100, pas: 5 },
  habPlus: { d: 2, min: 1, max: 10 },
  habSuite: { d: 2, min: 1, max: 7 },
  // les limites fixes, tant que l'habitude n'est pas connue, ou quand quelque chose fait mal ou fatigue
  fixeSuite: { d: 1, min: 1, max: 7 },
  fixeSemaine: { d: 6, min: 1, max: 21 },
  // un projet se propose après tant d'essais ratés (PR5) ; un jour dur pour les doigts (PR11)
  essaisProjet: { d: 5, min: 1, max: 50 },
  essaisDoigts: { d: 5, min: 1, max: 50 },
  // la charge en falaise, en minutes par essai (PR24)
  chargeVoie: { d: 15, min: 1, max: 60 },
  chargeBloc: { d: 8, min: 1, max: 60 },
  // la compétition (PR8) : 1 = le repos part tout seul
  reposComp: { d: 0, min: 0, max: 1 },
  // une longue pause (R81) : tant de semaines sans grimper, et l'app propose de compter le niveau depuis la reprise
  pauseNiveau: { d: 6, min: 2, max: 52 },
  // la saison (PR9) : jours allégés avant une date importante, semaines allégées avant un grand rendez-vous, écart minimum entre deux
  joursImportant: { d: 3, min: 1, max: 14 },
  semainesGrand: { d: 1, min: 1, max: 3 },
  ecartGrands: { d: 4, min: 2, max: 12 }
});

/**
 * Un nombre valable pour ce réglage, ou undefined.
 * @param {CleReglage} k
 * @param {unknown} v
 * @returns {number|undefined}
 */
export function borne(k, v) {
  const b = REGLAGES[k],
    n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= b.min && n <= b.max ? n : undefined;
}

/**
 * La valeur de l'athlète, sinon celle de l'app.
 * @param {Element|undefined} profil
 * @param {CleReglage} k
 * @returns {number}
 */
export const reglage = (profil, k) => borne(k, (profil ? lire(profil, 'reglages', /** @type {any} */ (null)) : null)?.[k]) ?? REGLAGES[k].d;

/**
 * Tous les réglages d'un coup.
 * @param {Element|undefined} profil
 * @returns {Record<CleReglage, number>}
 */
export const reglagesDe = profil =>
  /** @type {any} */ (Object.fromEntries(Object.keys(REGLAGES).map(k => [k, reglage(profil, /** @type {CleReglage} */ (k))])));

/**
 * Ce qui s'écrit dans le profil quand on change des réglages : une valeur de départ n'est pas gardée.
 * @param {Element|undefined} profil @param {Partial<Record<CleReglage, number>>} v
 */
export function avecReglages(profil, v) {
  const out = /** @type {Record<string, number>} */ ({ ...(profil ? (lire(profil, 'reglages', /** @type {any} */ (null)) ?? {}) : {}) });
  for (const [k, n] of Object.entries(v)) {
    const c = /** @type {CleReglage} */ (k),
      x = borne(c, n);
    if (x === undefined || x === REGLAGES[c].d) delete out[k];
    else out[k] = x;
  }
  return out;
}

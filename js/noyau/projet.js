// Un projet (Gᴿ 1.9, PR5 et PB2) : la même fiche en salle et en falaise. Aucun DOM ; rien n'est écrit ici.
//
// Seul ce que l'athlète marque est un projet : l'élément « projet » {bloc, actif, etoile, methode, propose}. « methode » est une
// note libre (santé : jamais partagée) ; « propose » : l'heure où l'app a proposé d'en faire un projet, une seule fois. Un passage
// peut porter « phrase », une note libre aussi. Le point haut se compte en dégaines pour une voie, en mouvements pour un bloc.

import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {{cle: string, t: number, essais: Element[], ok: number, haut: number|'top'|0, phrases: string[]}} Jour */

const jourDe = (/** @type {number} */ t) => new Date(t).toDateString();

const nb = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;

/** Sur combien se compte le point haut : les mouvements d'un bloc, les dégaines d'une voie ; 0 = pas dit. @param {Element} l */
export const totalDe = l => nb(l, String(lire(l, 'discipline', 'bloc')) === 'voie' ? 'degaines' : 'mouvements');

/** Le point haut se note-t-il ? Toujours sur une voie de falaise ; ailleurs, seulement si le nombre est indiqué. @param {Element} l */
export const seNote = l => totalDe(l) > 0 || (l.type === 'ligne' && String(lire(l, 'discipline', '')) === 'voie');

/**
 * Le point haut d'un essai qui n'a pas réussi ; 'top' = en haut avec du repos.
 * @param {Element} p
 * @returns {number|'top'|0}
 */
export function hautDe(p) {
  if (lire(p, 'resultat') === 'ok') return 0;
  const h = lire(p, 'pointHaut', /** @type {any} */ (0));
  return h === 'top' || (!h && lire(p, 'resultat') === 'sec') ? 'top' : Number(h) || 0;
}

/** Le plus haut de deux points. @param {number|'top'|0} a @param {number|'top'|0} b */
export const plusHaut = (a, b) => (a === 'top' || b === 'top' ? 'top' : Math.max(a, b));

/**
 * Mes essais, un jour par ligne, du plus récent au plus ancien.
 * @param {Element[]} passages
 * @returns {Jour[]}
 */
export function jours(passages) {
  /** @type {Map<string, Jour>} */
  const m = new Map();
  for (const p of passages.filter(x => !estSupprime(x)).sort((a, b) => nb(b, 'heure') - nb(a, 'heure'))) {
    const t = nb(p, 'heure'),
      k = jourDe(t),
      j = m.get(k) ?? { cle: k, t, essais: [], ok: 0, haut: /** @type {number|'top'|0} */ (0), phrases: [] };
    j.essais.push(p);
    if (lire(p, 'resultat') === 'ok') j.ok++;
    j.haut = plusHaut(j.haut, hautDe(p));
    const ph = String(lire(p, 'phrase', '')).trim();
    if (ph) j.phrases.push(ph);
    m.set(k, j);
  }
  return [...m.values()];
}

/**
 * Le point haut, jour après jour ; « en haut avec du repos » vaut le dernier point de la voie.
 * @param {Jour[]} l
 * @param {number} total
 */
export function courbeHaut(l, total) {
  const pts = l.filter(j => j.haut).reverse(),
    max = Math.max(total, ...pts.map(j => (j.haut === 'top' ? 0 : Number(j.haut))));
  return pts.map(j => ({ t: j.t, v: j.haut === 'top' ? max : Number(j.haut) }));
}

/**
 * L'app propose-t-elle d'en faire un projet ? Assez d'essais ratés, jamais réussi, pas déjà marqué, jamais demandé.
 * @param {Element[]} passages ceux du bloc @param {Element|undefined} projet @param {number} seuil
 */
export function aProposer(passages, projet, seuil) {
  const ps = passages.filter(p => !estSupprime(p) && !lire(p, 'enGros', false));
  return (
    !(projet && (lire(projet, 'actif', false) || lire(projet, 'propose', 0))) &&
    !ps.some(p => lire(p, 'resultat') === 'ok') &&
    ps.filter(p => lire(p, 'resultat') === 'echec').length >= seuil
  );
}

// Les jours durs pour les doigts (Gᴿ 1.9, PR11), sans rien saisir : un jour compte s'il a des suspensions, ou assez d'essais à la
// cote tenue ce jour-là ou plus dure (« En gros » compris). Un repère, comparé à l'habitude de l'athlète ; à faire relire par un
// professionnel (N25). Aucun DOM ; rien n'est écrit ici.

import { lundi, minuit, plusJours } from './dates.js';
import { milieu, seuil } from './habitude.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./stats.js').Note} Note */
/** @typedef {{jour: number, essais: number, suspensions: number, mieux: string}} JourDur */

/**
 * @param {Note[]} notes tous les essais, réussis ou non @param {Element[]} suspensions
 * @param {(d: 'bloc'|'voie', falaise: boolean, t: number) => number} tenu le rang tenu juste avant un instant, -1 s'il n'est pas connu
 * @param {number} mini combien d'essais font un jour dur @returns {JourDur[]} du plus récent au plus ancien
 */
export function joursDurs(notes, suspensions, tenu, mini) {
  /** @type {Map<number, {essais: number, suspensions: number}>} */
  const m = new Map(),
    /** @type {Map<string, number>} */ vus = new Map();
  const de = (/** @type {number} */ j) => {
    const x = m.get(j) ?? { essais: 0, suspensions: 0 };
    m.set(j, x);
    return x;
  };
  for (const n of notes) {
    if (n.r < 0) continue;
    const j = minuit(n.t),
      k = `${n.d}|${n.falaise}|${j}`;
    let r = vus.get(k);
    if (r === undefined) {
      r = tenu(n.d, n.falaise, j);
      vus.set(k, r);
    }
    if (r >= 0 && n.r >= r) de(j).essais++;
  }
  for (const s of suspensions) if (!estSupprime(s) && Number(lire(s, 'heure', 0))) de(minuit(Number(lire(s, 'heure', 0)))).suspensions++;
  return [...m]
    .filter(([, x]) => x.suspensions || x.essais >= mini)
    .map(([jour, x]) => ({ jour, ...x, mieux: '' }))
    .sort((a, b) => b.jour - a.jour);
}

/**
 * Cette semaine et l'habitude (la semaine du milieu des semaines notées ; null si elles sont trop peu).
 * @param {JourDur[]} jours
 * @param {number[]} semaines les lundis des semaines notées, finies
 * @param {number} assez combien il en faut
 * @param {{pct: number, plus: number}} r
 * @param {number} [t]
 */
export function semaineDoigts(jours, semaines, assez, r, t = Date.now()) {
  const n = (/** @type {number} */ l) => jours.filter(j => j.jour >= l && j.jour < plusJours(l, 7)).length,
    l0 = lundi(t),
    cette = n(l0);
  const h = semaines.length >= assez ? milieu(semaines.slice(0, assez).map(n)) : null;
  return {
    cette,
    habitude: h,
    beaucoup: h === null ? false : cette >= Math.min(7, seuil(h, r.pct, r.plus)),
    semaines: Array.from({ length: 8 }, (_, i) => {
      const l = plusJours(l0, -7 * (7 - i));
      return { lundi: l, n: n(l) };
    })
  };
}

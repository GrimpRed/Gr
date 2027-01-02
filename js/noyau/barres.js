// Forme, nuit : une barre par jour, par semaine ou par mois (Gᴿ 1.16, R82, N36). Aucun DOM.

import { JOUR, lundi, minuit, plusJours } from './dates.js';

/** @typedef {{t: number, v: number}} Point */
/** Une barre : le début de sa semaine ou de son mois, et sa moyenne (0 : rien de noté). @typedef {{t: number, v: number}} Barre */

/** @param {Point[]} l */
export const moyenne = l => (l.length ? l.reduce((n, x) => n + x.v, 0) / l.length : 0);

/**
 * Les dernières semaines, du lundi au dimanche ; 0 : rien de noté ce jour-là.
 * @param {Point[]} pts @param {number} [n] @param {number} [maintenant]
 * @returns {Array<{lundi: number, jours: number[]}>} de la plus ancienne à celle en cours
 */
export function semaines(pts, n = 4, maintenant = Date.now()) {
  const par = new Map(pts.map(p => [minuit(p.t), p.v])),
    l0 = lundi(maintenant);
  return Array.from({ length: n }, (_, i) => {
    const l = plusJours(l0, -7 * (n - 1 - i));
    return { lundi: l, jours: Array.from({ length: 7 }, (_, j) => par.get(plusJours(l, j)) ?? 0) };
  });
}

const tasser = (/** @type {Point[]} */ pts, /** @type {number[]} */ bords) =>
  bords.slice(0, -1).map((t, i) => ({ t, v: moyenne(pts.filter(p => p.t >= t && p.t < bords[i + 1])) }));

/** La moyenne de chaque semaine. @param {Point[]} pts @param {number} [n] @param {number} [maintenant] @returns {Barre[]} */
export const parSemaine = (pts, n = 13, maintenant = Date.now()) =>
  tasser(
    pts,
    Array.from({ length: n + 1 }, (_, i) => plusJours(lundi(maintenant), -7 * (n - 1 - i)))
  );

/** Le premier jour des derniers mois, et celui d'après. @param {number} n @param {number} maintenant */
const bordsMois = (n, maintenant) => {
  const d = new Date(maintenant);
  return Array.from({ length: n + 1 }, (_, i) => new Date(d.getFullYear(), d.getMonth() - (n - 1) + i, 1).getTime());
};

/** La moyenne de chaque mois. @param {Point[]} pts @param {number} [n] @param {number} [maintenant] @returns {Barre[]} */
export const parMois = (pts, n = 12, maintenant = Date.now()) => tasser(pts, bordsMois(n, maintenant));

/**
 * Où ça a fait mal, mois par mois : une ligne par zone et côté, la plus récente d'abord.
 * @param {Array<{t: number, zone: string, cote: string}>} douleurs seulement celles qui font mal (intensité au-dessus de 0)
 * @param {number} [maintenant]
 * @returns {{mois: number[], lignes: Array<{zone: string, cote: string, mois: boolean[]}>}}
 */
export function douleursSurUnAn(douleurs, maintenant = Date.now()) {
  const b = bordsMois(12, maintenant);
  /** @type {Map<string, {zone: string, cote: string, mois: boolean[], derniere: number}>} */
  const m = new Map();
  for (const d of douleurs) {
    const i = b.findIndex((t, k) => k < 12 && d.t >= t && d.t < b[k + 1]);
    if (i < 0) continue;
    const k = `${d.zone}|${d.cote}`,
      x = m.get(k) ?? { zone: d.zone, cote: d.cote, mois: Array(12).fill(false), derniere: 0 };
    x.mois[i] = true;
    x.derniere = Math.max(x.derniere, d.t);
    m.set(k, x);
  }
  return {
    mois: b.slice(0, 12),
    lignes: [...m.values()].sort((a, c) => c.derniere - a.derniere).map(({ zone, cote, mois }) => ({ zone, cote, mois }))
  };
}

/**
 * Les endroits notés le plus souvent, pour les proposer d'abord ; à égalité, le plus récent.
 * @param {Array<{t: number, zone: string, cote: string}>} douleurs @param {number} [n] @param {number} [maintenant]
 * @returns {Array<{zone: string, cote: string}>}
 */
export function zonesFrequentes(douleurs, n = 3, maintenant = Date.now()) {
  /** @type {Map<string, {zone: string, cote: string, n: number, t: number}>} */
  const m = new Map();
  for (const d of douleurs) {
    if (!d.zone || d.zone === 'autre' || d.t < maintenant - 730 * JOUR) continue;
    const k = `${d.zone}|${d.cote}`,
      x = m.get(k) ?? { zone: d.zone, cote: d.cote, n: 0, t: 0 };
    x.n++;
    x.t = Math.max(x.t, d.t);
    m.set(k, x);
  }
  return [...m.values()]
    .sort((a, b) => b.n - a.n || b.t - a.t)
    .slice(0, n)
    .map(({ zone, cote }) => ({ zone, cote }));
}

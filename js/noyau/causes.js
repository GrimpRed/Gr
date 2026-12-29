// Pourquoi un essai a raté (1.12, CV4) : six causes et « autre ». Les anciennes notes (bras, technique, tete) gardent leur mot.

import { JOUR } from './dates.js';
import { lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */

/** Celles qu'on propose, dans l'ordre. */
export const CAUSES = /** @type {const} */ (['lecture', 'pieds', 'placement', 'force', 'endurance', 'peur', 'autre']);

/** Sans assez de notes. */
const DEPART = ['pieds', 'placement', 'force'];

/** Combien de causes notées il faut pour en parler. */
export const ASSEZ = 5;

/**
 * Les trois causes les plus fréquentes des quatre dernières semaines ; « autre » n'en est pas.
 * @param {Element[]} passages
 * @param {number} [maintenant]
 * @returns {string[]}
 */
export function troisCauses(passages, maintenant = Date.now()) {
  /** @type {Record<string, number>} */
  const n = {};
  for (const p of passages) {
    const c = String(lire(p, 'cause', ''));
    if (c === 'autre' || !(/** @type {readonly string[]} */ (CAUSES).includes(c)) || Number(lire(p, 'heure', 0)) <= maintenant - 28 * JOUR)
      continue;
    n[c] = (n[c] ?? 0) + 1;
  }
  const total = Object.values(n).reduce((a, b) => a + b, 0),
    l = total >= ASSEZ ? Object.keys(n).sort((a, b) => n[b] - n[a]) : [];
  return [...new Set([...l, ...DEPART])].slice(0, 3);
}

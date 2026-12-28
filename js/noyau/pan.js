// Un pan à inclinaison réglable (Gᴿ 1.9, PR14) : une salle « pan ». L'inclinaison se choisit à la séance ; elle est gardée avec chaque
// essai, et le même bloc à deux inclinaisons compte comme deux blocs. Aucun DOM.

import { lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */

/** En degrés, depuis la verticale. */
export const ANGLES = Array.from({ length: 15 }, (_, i) => i * 5);

/** @param {Element|undefined} salle */
export const estPan = salle => Boolean(salle && salle.type === 'salle' && lire(salle, 'pan', false));

/**
 * L'inclinaison d'un essai ou d'une séance ; null si elle n'est pas dite.
 * @param {Element|undefined} e
 * @returns {number|null}
 */
export const angleDe = e => {
  const a = e ? lire(e, 'angle', /** @type {any} */ (null)) : null;
  return typeof a === 'number' && a >= 0 && a <= 90 ? a : null;
};

/** L'inclinaison en mots, comme pour un bloc de salle. @param {number} a */
export const inclinaisonDe = a => (a >= 60 ? 'toit' : a >= 5 ? 'devers' : 'vertical');

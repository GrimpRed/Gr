// « Ce que j'affiche » (Gᴿ 1.5, Q428, toile page 29, Aff1) : les parties de l'app qu'on peut éteindre. Rien n'est
// jamais effacé : éteindre cache, rallumer remet. Une douleur importante reste toujours signalée. Aucun DOM.

import { lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'falaise'|'grandesVoies'|'competition'|'journal'|'doigts'|'sante'|'conseils'|'recos'|'lundi'|'stats'|'coachs'} Partie */

/** Tout est allumé au départ, sauf le suivi des doigts (Q430). @type {Record<Partie, boolean>} */
export const DEPART = {
  falaise: true,
  grandesVoies: true,
  competition: true,
  journal: true,
  doigts: false,
  sante: true,
  conseils: true,
  recos: true,
  lundi: true,
  stats: true,
  coachs: true
};

export const PARTIES = /** @type {Partie[]} */ (Object.keys(DEPART));

/**
 * Les choix de l'athlète, complets ; une valeur inconnue revient au départ.
 * @param {Element|undefined} profil
 * @returns {Record<Partie, boolean>}
 */
export function lireAffiche(profil) {
  const x = profil ? lire(profil, 'affiche', /** @type {any} */ (null)) : null;
  const v = /** @type {Record<Partie, boolean>} */ (
    Object.fromEntries(PARTIES.map(k => [k, typeof x?.[k] === 'boolean' ? x[k] : DEPART[k]]))
  );
  if (!v.falaise) v.grandesVoies = false; // elles vivent dans la falaise
  return v;
}

/**
 * « Tout rallumer » : tout, sauf le suivi des doigts, qui demande son propre accord.
 * @param {Record<Partie, boolean>} v
 * @returns {Record<Partie, boolean>}
 */
export const toutRallumer = v => /** @type {any} */ (Object.fromEntries(PARTIES.map(k => [k, k === 'doigts' ? v.doigts : true])));

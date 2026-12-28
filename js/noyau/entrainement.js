// « Comment tu t'entraînes ? » (Gᴿ 1.9, PR12) : une réponse qui règle seulement des valeurs de départ. Rien n'est effacé ni caché ;
// chaque réglage se change ensuite un par un, et changer de réponse montre d'abord ce qui changerait. Aucun DOM.

import { COMMUNE } from './echelles.js';
import { lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'debute'|'seul'|'coach'} Mode */
/** @typedef {{seances: boolean, exercices: 'debutant'|'niveau'|'tous', kilos: boolean}} Departs */

export const MODES = /** @type {const} */ (['debute', 'seul', 'coach']);

/** Sans réponse (un carnet d'avant la 1.9) : l'app fait comme avant. @type {Departs} */
export const AVANT = { seances: true, exercices: 'tous', kilos: false };

/** @type {Record<Mode, Departs>} */
export const DEPARTS = {
  debute: { seances: true, exercices: 'debutant', kilos: false },
  seul: { seances: true, exercices: 'niveau', kilos: false },
  coach: { seances: false, exercices: 'tous', kilos: true }
};

/** @param {unknown} m @returns {m is Mode} */
export const estMode = m => /** @type {readonly unknown[]} */ (MODES).includes(m);

/** Les réglages d'aujourd'hui, un par un. @param {Element|undefined} profil @returns {Departs} */
export function departsDe(profil) {
  const x = /** @type {any} */ (profil ? lire(profil, 'departs', /** @type {any} */ (null)) : null) ?? {};
  return {
    seances: typeof x.seances === 'boolean' ? x.seances : AVANT.seances,
    exercices: ['debutant', 'niveau', 'tous'].includes(x.exercices) ? x.exercices : AVANT.exercices,
    kilos: typeof x.kilos === 'boolean' ? x.kilos : AVANT.kilos
  };
}

/**
 * Ce qui changerait avec cette réponse.
 * @param {Departs} d
 * @param {Mode} m
 * @returns {Array<{k: keyof Departs, avant: any, apres: any}>}
 */
export const changements = (d, m) =>
  /** @type {Array<keyof Departs>} */ (Object.keys(AVANT))
    .filter(k => d[k] !== DEPARTS[m][k])
    .map(k => ({ k, avant: d[k], apres: DEPARTS[m][k] }));

/**
 * Où en est le grimpeur, de 1 (débutant) à 3 (avancé), d'après ses niveaux tenus ; 1 sans niveau connu.
 * @param {{bloc?: string|null, voie?: string|null}} n
 */
export function rangGrimpeur(n) {
  const r = (/** @type {'bloc'|'voie'} */ d, /** @type {string} */ moyen, /** @type {string} */ haut) => {
    const i = n[d] ? COMMUNE[d].indexOf(String(n[d])) : -1;
    return i >= COMMUNE[d].indexOf(haut) ? 3 : i >= COMMUNE[d].indexOf(moyen) ? 2 : 1;
  };
  return Math.max(r('bloc', '6B', '7A'), r('voie', '6b', '7a'));
}

/**
 * Une fiche de débutant ne se propose plus à un grimpeur avancé : l'app se tait.
 * @param {number} fiche
 * @param {number} grimpeur
 */
export const ficheAdaptee = (fiche, grimpeur) => grimpeur < 3 || fiche >= 2;

/**
 * Dans quel ordre montrer les fiches.
 * @param {{niveau: number}} a
 * @param {{niveau: number}} b
 * @param {Departs['exercices']} quoi
 * @param {number} grimpeur
 */
export const ordreFiches = (a, b, quoi, grimpeur) =>
  quoi === 'niveau'
    ? Math.abs(a.niveau - grimpeur) - Math.abs(b.niveau - grimpeur) || a.niveau - b.niveau
    : quoi === 'debutant'
      ? a.niveau - b.niveau
      : 0;

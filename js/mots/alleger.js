// Alléger une séance : lire les mots d'une étape (« max », « projet », « facile »…) et l'adoucir, sans toucher au reste.

import { etapesDe } from '../noyau/plan.js';
import { act, num } from '../noyau/recos.js';
import { T } from '../textes.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

// ---- Alléger une séance ----
// 1.5.1 (AU8) : des mots entiers. « Renforcement » n'est pas « force », « Durée » n'est pas « dur ». Un mot fort suffit
// (« Projet, pieds doux ») ; un mot moyen se laisse adoucir (« essais faciles »). Une étape qui commence par
// l'échauffement ou le retour au calme reste, sauf si le mot dur vient avant (« Blocs durs après échauffement »).
const mots = (/** @type {string} */ l) => new RegExp(`(^|[^\\p{L}])(${l})(?![\\p{L}])`, 'iu');

const FORT = mots(
  'limites?|maxi|max|maximum|maximal|maximale|projets?|durs?|dures?|force|puissance|campus|pan güllich|poutre|suspensions?|lest|lestée?s?|lestées|niveau visé|au-dessus'
);

const MOYEN = mots(
  'essais?|ton niveau|intense|intenses|intensité|intensif|intensive|accélérations?|accélérer|accélère|variations?|fractions?|fractionnée?s?'
);

const DOUX = mots('facile|faciles|doux|douce|douces|doucement|sous ton niveau|sous ton|léger|légère|légers|légères|moitié|sans forcer');

const CALME = /^[^\p{L}]*(échauffement|s'échauffer|retour au calme|étirements?|mobilité)(?![\p{L}])/iu;

/**
 * Une étape dure, et par quoi la remplacer ; null si elle peut rester.
 * @param {string} etape
 * @param {string} activite
 * @returns {string|null}
 */
export function plusDoux(etape, activite) {
  const e = etape.replace(/sans forcer|sans force/giu, 'sans-forcer').replace(/sous (ton|le) (niveau|maximum|max)(?![\p{L}])/giu, 'facile');
  if (CALME.test(e) || !(FORT.test(e) || (MOYEN.test(e) && !DOUX.test(e)))) return null;
  return T.recos.doux[/** @type {'bloc'} */ (activite)] ?? T.recos.doux.autre;
}

/**
 * Une séance prévue, allégée : durée et effort en moins, étapes dures remplacées. Tout se change avant d'enregistrer.
 * @param {Element} p @param {'alleger'|'reprise'} code @param {number} [dureeParDefaut] minutes, si la séance n'en dit pas
 */
export function allegee(p, code, dureeParDefaut = 0) {
  const avant = num(p, 'duree') || dureeParDefaut,
    d = avant ? Math.max(15, Math.round((avant * (code === 'reprise' ? 0.6 : 0.7)) / 5) * 5) : 0;
  const effort = num(p, 'effort');
  const etapes = etapesDe(p).map(e => {
    const r = plusDoux(e, act(p));
    return r ? { avant: e, texte: r } : { avant: e, texte: e };
  });
  return { duree: { avant, apres: Math.min(d, avant) }, effort: { avant: effort, apres: effort ? Math.min(effort, 5) : 5 }, etapes };
}

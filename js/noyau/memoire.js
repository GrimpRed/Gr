// La mémoire (Gᴿ 1.3, D15 précisée, Q243, Q261, Q262, Q378 à Q382) : moments forts et résumés d'une période.
// Des faits, jamais une comparaison ni une courbe (les stats viennent en 1.4). Aucun DOM ; rien n'est écrit ici.
//
// Éléments :
// - entree (journal de vie, suit la règle des notes : santé) : {sorte ('lecture' · 'rencontre' · 'stage' · 'reflexion'),
//   date, fin (stage), titre, texte, garde (« ce que j'en garde »), livreDe (auteur du livre), avec (qui), lieu,
//   photo (référence d'une photo ou vidéo, jamais le fichier, Q245), liens: Lien[], etoile}
// - moment : {cle, ote} : un moment fort repéré par l'app que l'athlète a retiré (ou remis). Les moments eux-mêmes
//   ne sont jamais gardés : ils se recalculent.

import { compte, coteCommune } from './calculs.js';
import { passagesCompetition } from './competition.js';
import { JOUR, lundi } from './dates.js';
import { rang } from './echelles.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {'lecture'|'rencontre'|'stage'|'reflexion'} SorteEntree */
/** @typedef {{type: 'objectif'|'qualite'|'exercice', id: string}} Lien */
/** @typedef {ReturnType<typeof import('../mots/souvenirs.js').resumer>} Resume */

/**
 * @typedef {{cle: string, t: number, sorte: 'cote'|'croix'|'objectif'|'test'|'competition'|'seance'|'entree', titre: string,
 *  source: string, app: boolean, sante: boolean}} Moment  source : l'élément qui l'explique ; sante : ne sort que si l'athlète l'allume
 * @typedef {{seances: Element[], passages: Element[], mesures: Element[], objectifs: Element[], entrees: Element[], tests: import('./capacites.js').Test[],
 * moments: Element[], trouver: (id: string) => Element|undefined}} Donnees  passages : ceux qui sont notés (les compétitions s'y ajoutent
 * ici)
 * @typedef {{t: number, d: Discipline, falaise: boolean, eq: string, r: number, seance: string}} Reussite
 */

export const SORTES_ENTREE = /** @type {const} */ (['lecture', 'rencontre', 'stage', 'reflexion']);

export const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

export const cleReussite = (/** @type {Reussite} */ r) => `${r.d}:${r.falaise ? 'falaise' : 'salle'}`;

/**
 * Les réussites cotées, de la plus ancienne à la plus récente (en falaise, en tête seulement, Q354).
 * @param {Donnees} x
 * @returns {Reussite[]}
 */
export function reussites(x) {
  /** @type {Reussite[]} */
  const out = [];
  for (const p of [...vivants(x.passages), ...passagesCompetition(x.seances)]) {
    const t = Number(lire(p, 'heure', 0));
    if (!t || lire(p, 'resultat') !== 'ok') continue;
    const c = coteCommune(p, x.trouver);
    if (!c || !compte(p, c)) continue;
    const r = rang(c.discipline, c.eq);
    if (r >= 0) out.push({ t, d: c.discipline, falaise: Boolean(c.falaise), eq: c.eq, r, seance: String(lire(p, 'seance', '')) });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Rien du tout pendant la période. @param {Resume} r */
export const resumeVide = r => !r.seances && !r.entrees && !r.moments.length;

/**
 * Les semaines (lundi) d'une période, de la plus récente à la plus ancienne.
 * @param {number} de
 * @param {number} a exclu
 */
export function semainesDe(de, a) {
  /** @type {number[]} */
  const out = [];
  for (let l = lundi(de); l < a; l = lundi(l + 8 * JOUR)) out.push(l);
  return out.reverse();
}

/** Le lundi suivant (changement d'heure compris). @param {number} l */
export const lundiSuivant = l => lundi(l + 8 * JOUR);

/**
 * Les objectifs, exercices et qualités reliés à une entrée.
 * @param {Element} e
 * @returns {Lien[]}
 */
export const liensDe = e =>
  lire(e, 'liens', /** @type {Lien[]} */ ([])).filter(
    l => l && ['objectif', 'qualite', 'exercice'].includes(l.type) && typeof l.id === 'string'
  );

// Une salle : ses disciplines, ses échelles, ses blocs, ses secteurs.

import { LIEUX, rangLieu } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */

/** @param {Element} salle @returns {Discipline[]} */
export const disciplinesDe = salle => lire(salle, 'disciplines', /** @type {Discipline[]} */ (['bloc']));

/** @param {Element} salle @param {Discipline} d @returns {Niveau[]} */
export const echelleDe = (salle, d) => lire(salle, 'echelles', /** @type {Record<string, Niveau[]>} */ ({}))[d] ?? [];

/**
 * Les salles qu'on propose (1.17, B54) : pas celles qui sont archivées, sauf celle qui sert déjà.
 * @param {string} [garder] l'identifiant de la salle en cours
 */
export const sallesEnService = (garder = '') => coffre.liste('salle').filter(s => !lire(s, 'archive', false) || s.id === garder);

/** Une autre salle porte-t-elle déjà ce nom (1.17, B60) ? @param {string} nom @param {string} [sauf] */
export const nomPris = (nom, sauf = '') =>
  coffre.liste('salle').some(
    s =>
      s.id !== sauf &&
      String(lire(s, 'nom', ''))
        .trim()
        .toLowerCase() === nom.trim().toLowerCase()
  );

/** @param {string} idSalle */
export const blocsDe = idSalle => coffre.liste('bloc').filter(b => lire(b, 'salle') === idSalle);

/** @param {string} idSalle @param {Discipline} d */
export const secteursDe = (idSalle, d) =>
  coffre
    .liste('secteur')
    .filter(s => lire(s, 'salle') === idSalle && lire(s, 'discipline') === d)
    .sort((a, b) => Number(lire(a, 'ordre', 0)) - Number(lire(b, 'ordre', 0)));

/** La classe de couleur d'une salle (l-1 à l-8) : choisie, sinon d'après son rang alphabétique. @param {Element} salle */
export function classeSalle(salle) {
  const toutes = coffre.liste('salle').sort((a, b) => String(lire(a, 'nom')).localeCompare(String(lire(b, 'nom')), 'fr'));
  return `l-${
    rangLieu(String(lire(salle, 'couleurCarte', ''))) ||
    (Math.max(
      0,
      toutes.findIndex(x => x.id === salle.id)
    ) %
      LIEUX.length) +
      1
  }`;
}

/** Q174 : repère court d'un secteur (S1…), proposé d'office, modifiable. @param {Element} sct */
export const repereDe = sct => String(lire(sct, 'repere', '')) || String(lire(sct, 'nom', '')).slice(0, 3);

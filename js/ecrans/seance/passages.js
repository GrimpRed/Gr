// Les passages d'une séance, et la façon de ranger les blocs d'une salle.

import { lire } from '../../noyau/modele.js';
import { grouper as grouperBlocs } from '../../noyau/rangement.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { secteursDe } from '../lieux/sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/rangement.js').Rangement} Rangement */

const X = T.seance;

/**
 * Passages d'une séance, du plus ancien au plus récent.
 * @param {string} idSeance
 */
export const passagesDe = idSeance =>
  coffre
    .liste('passage')
    .filter(p => lire(p, 'seance') === idSeance)
    .sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)));

/** @param {string} idBloc */
export const passagesDuBloc = idBloc => coffre.liste('passage').filter(p => lire(p, 'bloc') === idBloc && p.carnet === monCarnet());

/**
 * R22 : les blocs d'une salle en groupes (par secteur, ligne, couleur ou niveau).
 * @param {Element[]} blocs @param {Rangement} par @param {Element} salle @param {string} act
 * @param {import('../../noyau/echelles.js').Niveau[]} echelle
 */
export function grouper(blocs, par, salle, act, echelle) {
  return grouperBlocs(blocs, par, { secteurs: secteursDe(salle.id, /** @type {any} */ (act)), echelle, libelles: X });
}

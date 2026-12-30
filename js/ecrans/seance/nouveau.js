// « Nouveau bloc » (1.14, Q543) : une réussite notée par sa cote est un bloc refait ; ce bouton dit que c'est un nouveau, qui compte
// donc parmi les blocs différents (niveau, objectifs, feux verts). Facultatif, et modifiable après.

import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

/** Une réussite sans bloc précis, en salle. @param {Element} p */
export const peutEtreNouveau = p => lire(p, 'resultat') === 'ok' && !lire(p, 'bloc', '') && !lire(p, 'falaise', false);

/**
 * @param {boolean} oui @param {string} act @param {() => void} f
 */
export const puceNouveau = (oui, act, f) =>
  h(
    'button.puce.puce-nouveau',
    { type: 'button', 'data-nom': 'nouveau-bloc', 'aria-pressed': String(oui), on: { click: f } },
    act === 'voie' ? T.seance.nouvelleVoie : T.seance.nouveauBloc
  );

/** Le même, qui écrit tout de suite. @param {Element} p @param {string} act @param {() => void} apres */
export const boutonNouveau = (p, act, apres) =>
  puceNouveau(Boolean(lire(p, 'nouveau', false)), act, async () => {
    const la = coffre.trouver(p.id) ?? p;
    await changer(la, { nouveau: !lire(la, 'nouveau', false) });
    apres();
  });

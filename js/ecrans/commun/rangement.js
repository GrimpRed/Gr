// Dans quel ordre on range les blocs d'une salle (N2 ; 1.11, RS41) : une liste, la même en séance et sur la fiche de la salle. Le choix
// est retenu.

import { T } from '../../textes.js';

/** @typedef {import('../../noyau/rangement.js').Rangement} Rangement */

const X = T.seance;

const RANGEMENTS = /** @type {Rangement[]} */ (['secteur', 'ligne', 'couleur', 'niveau']);

export const rangementVoulu = () => {
  const r = /** @type {Rangement} */ (localStorage.getItem('gr-rangement') || 'secteur');
  return RANGEMENTS.includes(r) ? r : 'secteur';
};

/**
 * La liste « Ranger les blocs ».
 * @param {Rangement} choisi
 * @param {() => void} apres
 * @returns {import('./filtres.js').Liste}
 */
export const listeRanger = (choisi, apres) => ({
  aria: X.ranger,
  choix: RANGEMENTS.map(k => ({ k, lib: X.rangements[k] })),
  choisi,
  choisir: r => {
    localStorage.setItem('gr-rangement', r);
    apres();
  }
});

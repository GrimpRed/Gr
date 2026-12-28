// Une grande voie en une ligne.

import * as F from '../../noyau/falaise.js';
import { T } from '../../textes.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const G = T.grandeVoie;

/** « 5 longueurs · 130 m ». @param {Element} l */
export const resumeLongueurs = l => {
  const x = F.longueursDe(l);
  return G.resume(x.length, F.metresEnTout(x));
};

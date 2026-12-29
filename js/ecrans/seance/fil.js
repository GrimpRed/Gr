// Le fil d'une séance, en salle et en falaise : les derniers passages en petites tuiles, et ce qui est noté « En gros » (1.12, R54).

import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { court } from '../commun/tuile.js';
import { panneauEnGros } from './engros.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** Une cote et un résultat, comptés ensemble. @typedef {{cote: string, resultat: string, n: number}} Gros */

/** Ce que prend une tuile sur la ligne, et la place qu'il y a. */
const TUILE = 34,
  TUILE_GROS = 43,
  PLACE = 250;

/**
 * Les passages un par un et les comptes « En gros » réunis, le plus récent d'abord ; seulement ce qui tient sur la ligne.
 * @param {Element[]} ps
 * @returns {Array<{p?: Element, gros?: Gros}>}
 */
function dansLOrdre(ps) {
  /** @type {Array<{i: number, p?: Element, gros?: Gros}>} */
  const l = [];
  ps.forEach((p, i) => {
    if (!lire(p, 'enGros', false)) {
      l.push({ i, p });
      return;
    }
    const cote = String(lire(p, 'cote', '')),
      resultat = String(lire(p, 'resultat', '')),
      deja = l.find(x => x.gros?.cote === cote && x.gros.resultat === resultat);
    if (deja?.gros) {
      deja.gros.n++;
      deja.i = i;
    } else l.push({ i, gros: { cote, resultat, n: 1 } });
  });
  let place = PLACE;
  return l
    .sort((a, b) => b.i - a.i)
    .filter(x => {
      place -= x.gros && x.gros.n > 1 ? TUILE_GROS : TUILE;
      return place >= 0;
    });
}

/**
 * Les petites tuiles du fil ; un compte « En gros » n'a pas de couleur (aucun bloc précis) et ouvre le compteur.
 * @param {Element[]} ps les passages de la séance
 * @param {string} seance
 * @param {(p: Element) => HTMLElement} tuile un passage noté un par un
 * @param {() => void} apres
 */
export const tuilesDuFil = (ps, seance, tuile, apres) =>
  dansLOrdre(ps).map(x => {
    if (!x.gros) return tuile(/** @type {Element} */ (x.p));
    const { cote, resultat, n } = x.gros,
      ok = resultat === 'ok';
    return h(
      'button.mini.mini-gros',
      {
        'data-nom': 'fil-gros',
        'aria-label': T.seance.enGrosDit(cote, n, ok),
        on: { click: () => panneauEnGros(/** @type {Element} */ (coffre.trouver(seance)), apres) }
      },
      court(cote),
      h('span.point', { class: resultat }, `${ok ? '✓' : '✗'}${n > 1 ? n : ''}`)
    );
  });

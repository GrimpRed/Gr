// Un tour de compétition en une phrase.

import { compteTour, pointsTour } from '../noyau/competition.js';
import { T } from '../textes.js';

/**
 * « 3 tops, 4 zones » ou « top, 32+ » : le résultat d'un tour en quelques mots.
 * @param {import('../noyau/competition.js').Tour} tour
 * @param {import('../noyau/competition.js').Format} f
 * @param {import('../noyau/competition.js').Bareme} [b] 1.9 : les points, s'il y a un barème
 */
export function phraseTour(tour, f, b) {
  const K = T.competition;
  if (f === 'autre') return (tour.texte ?? '').trim();
  const c = compteTour(tour, f);
  if (f === 'voie')
    return tour.lignes
      .map((l, i) => (l.top ? K.voieTop(i + 1) : l.hauteur ? K.voieHauteur(i + 1, l.hauteur) : ''))
      .filter(Boolean)
      .join(', ');
  return c.notees
    ? K.compte(c.tops, c.zones, tour.lignes.length) + (b && b.type !== 'simple' ? ` · ${K.points(pointsTour(tour, b))}` : '')
    : '';
}

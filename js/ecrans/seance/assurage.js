// Moulinette, tête ou auto : le choix, et ce qu'une séance ou un passage en dit.

import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { mesSeances } from '../commun/mesdonnees.js';

/**
 * 1.5 (Q439) : l'assurage de la dernière séance de voie dans ce lieu, sinon celui d'habitude.
 * @param {string} lieu
 * @param {boolean} dehors
 * @param {string} sauf la séance qu'on change
 */
export function assurageDe(lieu, dehors, sauf) {
  const d = lieu
      ? mesSeances()
          .filter(
            s => s.id !== sauf && String(lire(s, 'activite', '')) === 'voie' && lire(s, 'salle', '') === lieu && lire(s, 'assurage', '')
          )
          .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))[0]
      : undefined,
    x = d ? String(lire(d, 'assurage', '')) : '';
  return x && !(dehors && x === 'auto') ? x : dehors ? 'tete' : 'moulinette';
}

/** Q258 : le repos part seul après chaque passage noté (réglable, oui par défaut). */
/**
 * 1.7.2 (AC20) : moulinette, tête ou auto, pour une voie de salle.
 * @param {string} choix
 * @param {(k: string) => void} f
 * @param {boolean} [dehors]
 */
export const choixAssurage = (choix, f, dehors = false) =>
  h(
    'div',
    { style: 'display:flex;flex-direction:column;gap:6px', 'data-nom': 'assurage' },
    h('span.etiquette', T.seance.assurage),
    h(
      'div.segments',
      { role: 'group', 'aria-label': T.seance.assurage },
      ...Object.entries(T.seance.assurages)
        .filter(([k]) => !dehors || k !== 'auto')
        .map(([k, lib]) => h('button', { 'aria-pressed': String(choix === k), on: { click: () => f(k) } }, lib))
    )
  );

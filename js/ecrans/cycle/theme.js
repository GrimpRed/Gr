// Choisir le thème d'un cycle : ce qui freine le plus.

import { THEMES } from '../../noyau/programme.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';

/** Le thème d'un cycle (1.6). @param {string} choisi @param {(t: string) => void} fini */
export function choisirTheme(choisi, fini) {
  const X = T.programme;
  panneau(X.quelTheme, fermer => [
    h(
      'div.lignes',
      ...[...Object.keys(X.themes), ''].map(k =>
        h(
          'button.ligne',
          {
            'aria-pressed': String(choisi === k),
            'data-theme-cycle': k || 'sans',
            on: {
              click: () => {
                fermer();
                fini(k);
              }
            }
          },
          h(
            'span.lib',
            k ? X.themes[/** @type {'devers'} */ (k)] : X.sansTheme,
            k && h('span.petit', `« ${THEMES[/** @type {'devers'} */ (k)].fil} »`)
          ),
          h('span.val', choisi === k ? '✓' : '›')
        )
      )
    )
  ]);
}

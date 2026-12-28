// Data (Gᴿ 1.7, R46, D16 modifiée ; toile page 33, Y1 à Y6) : l'athlète, du général au détail. Trois pages : Évolution (qui je
// suis, mon niveau, ce qui a changé), Cap (mes objectifs) et Corps (à surveiller, état, capacités, santé). La santé reste dans
// Corps : Évolution dit seulement combien de choses sont à surveiller, jamais lesquelles.

import { T } from '../../textes.js';
import { ongletCap } from '../cap/cap.js';
import { h } from '../commun/dom.js';
import { touteLaCarriere } from '../commun/mesdonnees.js';
import { barrePages } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { etat, pageEvolution } from './evolution.js';
import { pageCorps } from './pagecorps.js';

/** @typedef {{revenir: () => void, effacer: () => Promise<void>, ouvrirSeance: (id: string) => void}} Nav */

const D = T.data;

/** Ouvrir Data sur une page (depuis Plan). @param {'evolution'|'cap'|'corps'} v */
export function pageData(v) {
  etat.vue = v;
}

/** @param {HTMLElement} racine @param {Nav} nav @returns {HTMLElement[]} */
export function ongletData(racine, nav) {
  touteLaCarriere('.ecran[data-onglet="data"]', nav.revenir);
  const cap = etat.vue === 'cap';
  return [
    h(
      'header.entete.avec-barre',
      h('div.titres', h('h1.grand', D.titre)),
      cap &&
        h(
          'button.icone',
          {
            'aria-label': T.cap.nouvelTitre,
            'data-nom': 'nouvel-objectif',
            on: { click: () => ecrans.editeurObjectif(racine, nav.revenir) }
          },
          '+'
        ),
      barrePages(D.vuesTitre, 'vues-data', /** @type {Array<[string, string]>} */ (Object.entries(D.vues)), etat.vue, k => {
        etat.vue = /** @type {'cap'} */ (k);
        nav.revenir();
      })
    ),
    h(
      'div.contenu',
      { 'data-page': etat.vue },
      ...(cap ? ongletCap(racine, nav) : etat.vue === 'corps' ? pageCorps(racine, nav) : pageEvolution(racine, nav))
    )
  ];
}

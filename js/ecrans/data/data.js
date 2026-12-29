// Progrès (1.12 ; D16, R46) : où j'en suis. Deux pages : Évolution (mon niveau, ce qui a changé, à travailler, mes projets, mes tests)
// et Bilans (saisons, mois, moments forts). Qui je suis et mon corps sont dans Profil.

import { T } from '../../textes.js';
import { pageBilans, vueMemoire } from '../carnet/bilans.js';
import { h } from '../commun/dom.js';
import { logo } from '../commun/entete.js';
import { touteLaCarriere } from '../commun/mesdonnees.js';
import { barrePages } from '../commun/tuiles.js';
import { etat, pageEvolution } from './evolution.js';

/**
 * `versMois` ouvre un mois dans le Journal.
 * @typedef {{revenir: () => void, ouvrirSeance: (id: string) => void, versMois: (premier: number) => void}} Nav
 */

const D = T.data;

/** Ouvrir Progrès sur une page. @param {'evolution'|'bilans'} v */
export function pageData(v) {
  etat.vue = v;
}

/** @param {HTMLElement} racine @param {Nav} nav @returns {HTMLElement[]} */
export function ongletData(racine, nav) {
  touteLaCarriere('.ecran[data-onglet="data"]', nav.revenir);
  return [
    h(
      'header.entete.avec-barre',
      logo(),
      h('div.titres', h('h1.grand', D.titre)),
      barrePages(D.vuesTitre, 'vues-data', Object.entries(D.vues), etat.vue, k => {
        Object.assign(vueMemoire, { saison: 0, mois: '', tous: false });
        etat.vue = k;
        nav.revenir();
      })
    ),
    h('div.contenu', { 'data-page': etat.vue }, ...(etat.vue === 'bilans' ? pageBilans(racine, nav) : pageEvolution(racine, nav)))
  ];
}

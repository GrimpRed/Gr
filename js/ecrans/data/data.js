// Progrès (1.12 ; D16, R46) : où j'en suis. 1.17 (R92) : une seule page, et une liste « Voir » : en ce moment (mon niveau, ce qui a
// changé, à travailler, mes projets, mes tests), une saison, ou toute ma carrière. Qui je suis et mon corps sont dans Profil.

import { T } from '../../textes.js';
import { pageBilans, vueMemoire } from '../carnet/bilans.js';
import { h } from '../commun/dom.js';
import { logo } from '../commun/entete.js';
import { listeVoir } from '../commun/filtres.js';
import { touteLaCarriere } from '../commun/mesdonnees.js';
import { etat, pageEvolution } from './evolution.js';

/**
 * `versMois` ouvre un mois dans le Journal.
 * @typedef {{revenir: () => void, ouvrirSeance: (id: string) => void, versMois: (premier: number) => void}} Nav
 */

const D = T.data;

/** Ouvrir Progrès sur « En ce moment », ou sur la dernière période regardée. @param {'evolution'|'bilans'} v */
export function pageData(v) {
  etat.vue = v;
}

/** @param {HTMLElement} racine @param {Nav} nav @returns {HTMLElement[]} */
export function ongletData(racine, nav) {
  touteLaCarriere('.ecran[data-onglet="data"]', nav.revenir);
  const bilans = etat.vue === 'bilans';
  const voir = listeVoir(
    'voir-progres',
    /** @type {const} */ (['moment', 'saison', 'carriere']).map(k => ({ k, lib: D.voir[k] })),
    bilans ? vueMemoire.vue : 'moment',
    k => {
      etat.vue = k === 'moment' ? 'evolution' : 'bilans';
      Object.assign(vueMemoire, { saison: 0, mois: '', tous: false }, k === 'moment' ? {} : { vue: k });
      nav.revenir();
    }
  );
  return [
    h('header.entete', logo(), h('div.titres', h('h1.grand', D.titre))),
    h('div.contenu', { 'data-page': etat.vue }, voir, ...(bilans ? pageBilans(racine, nav) : pageEvolution(racine, nav)))
  ];
}

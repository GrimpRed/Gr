// Plan (D16, 1.12) : ce que je veux faire. Deux pages : Cycles (la saison, le cycle choisi, ses semaines, ses feux verts) et Objectifs
// (de la vision au mois). Le calendrier est dans le Carnet, Ma journée.

import { T } from '../../textes.js';
import { ongletCap } from '../cap/cap.js';
import { majObjectifs } from '../cap/capcommun.js';
import { P } from '../commun/activite.js';
import { h } from '../commun/dom.js';
import { logo } from '../commun/entete.js';
import { barrePages } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { panneauAjouter } from './ajouterplan.js';
import { carteBrouillon } from './brouillon.js';
import { pageCycles } from './cycles.js';
import { etat, revenirAuCalendrier } from './etatplan.js';

/** Où on est dans Plan. @typedef {{revenir: () => void, jour: () => void, ouvrirSeance: (id: string) => void}} Nav */

/**
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @returns {HTMLElement[]}
 */
export function ongletPlan(racine, nav) {
  majObjectifs().catch(() => {}); // 0.3 : objectifs atteints (feux verts reliés à Cap)
  const cap = etat.page === 'cap',
    bouton = (/** @type {string} */ nom, /** @type {string} */ aria, /** @type {string} */ signe, /** @type {() => void} */ f) =>
      h('button.icone', { 'aria-label': aria, 'data-nom': nom, on: { click: f } }, signe);
  return [
    h(
      'header.entete.avec-barre',
      // 1.11 (RS32) : venu du calendrier, on y retourne à la même date
      etat.retour
        ? bouton('revenir-calendrier', P.revenirCalendrier, '‹', () => {
            revenirAuCalendrier();
            nav.jour();
          })
        : logo(),
      h('div.titres', h('h1.grand', P.titre)),
      cap
        ? bouton('nouvel-objectif', T.cap.nouvelTitre, '+', () => ecrans.editeurObjectif(racine, nav.revenir))
        : bouton('ajouter', P.ajouter, '+', () => panneauAjouter(racine, nav.revenir)),
      barrePages(P.pagesTitre, 'vues', Object.entries(P.pages), etat.page, k => {
        Object.assign(etat, { page: k, retour: null });
        nav.revenir();
      })
    ),
    h(
      'div.contenu',
      { 'data-page': etat.page },
      ...(cap ? ongletCap(racine, nav) : [carteBrouillon(racine, nav), ...pageCycles(racine, nav)])
    )
  ];
}

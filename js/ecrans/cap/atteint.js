// L'écran d'un objectif atteint. L'app ne le dit jamais seule : l'athlète a confirmé (Q307).

import { date } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { phraseCritere, servis, titreDe } from './capcommun.js';

/** @typedef {import('../../noyau/cap.js').Critere} Critere */

const K_ = T.cap;

/**
 * L'objectif atteint, sur tout l'écran (1.8, STYLE-FINAL §4) : son nom, ce qu'il demandait, le jour, ce qu'il sert.
 * @param {HTMLElement} racine @param {string} id @param {() => void} continuer @param {() => void} voir
 */
export function ecranAtteint(racine, id, continuer, voir) {
  const o = coffre.trouver(id);
  if (!o) {
    continuer();
    return;
  }
  const nom = titreDe(o),
    sert = servis(o),
    crit = /** @type {Critere[]} */ (lire(o, 'criteres', []));
  // sans h1 : cet écran ne compte pas dans le chemin (« Plan › Objectifs »)
  afficher(
    racine,
    h(
      'section.ecran.fete.relief',
      { 'data-nom': 'objectif-atteint' },
      h(
        'div.haut-fete',
        h('span.sur-titre', K_.atteint),
        h('div.nom-fete', { class: nom.length > 28 ? 'long' : '', role: 'heading', 'aria-level': '1', 'data-titre': '' }, nom),
        crit.length > 0 && h('ul', ...crit.map(c => h('li', h('span', phraseCritere(c))))),
        h('span.quand', K_.leJour(date(Number(lire(o, 'atteintLe', 0)) || Date.now(), { day: 'numeric', month: 'long', year: 'numeric' }))),
        sert.length > 0 && h('span.sert', K_.sertA(sert.map(titreDe).join(' · ')))
      ),
      h('button.btn.principal', { 'data-nom': 'continuer', on: { click: continuer } }, K_.continuer),
      h('button.btn', { 'data-nom': 'voir-objectif', on: { click: voir } }, K_.voirObjectif)
    )
  );
}

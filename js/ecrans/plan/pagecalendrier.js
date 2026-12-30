// Le calendrier du plan (D16, 1.6 : W14 à W16 ; dans Ma journée depuis la 1.12) : aujourd'hui et les semaines dans une seule carte ;
// le jour ou la semaine touchés s'ouvrent dessous. Appui long sur un jour prévu : le déplacer, avec les jours conseillés en pointillés.

import { debutMois, grilleMois, lundi, minuit, moisMontre, plusJours, semainePlus } from '../../noyau/dates.js';
import * as coffre from '../../stockage/coffre.js';
import { P } from '../commun/activite.js';
import { h } from '../commun/dom.js';
import { carteDuJour, carteJourEtSemaines, pageAujourdhui } from './aujourdhui.js';
import { calendrier, enDeplacement } from './calendrier.js';
import { etat } from './etatplan.js';
import { pageJour } from './jour.js';
import { pageSemaine } from './semaineplan.js';

/** @typedef {import('./etatplan.js').Nav} Nav */

/**
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @returns {Array<HTMLElement|false|null>}
 */
export function pageCalendrier(racine, nav) {
  const auj = minuit(Date.now());
  const mois = etat.ouvert ? moisMontre(etat.decalage) : 0,
    grille = mois ? grilleMois(mois) : null,
    l0 = grille?.de ?? semainePlus(auj, etat.decalage),
    n = grille?.n ?? 1,
    fin = plusJours(l0, 7 * n);
  // une autre année se déchiffre à la demande (Q246)
  const fermees = [...new Set([new Date(l0).getFullYear(), new Date(fin).getFullYear()])].filter(a => !coffre.anneeOuverte(a));
  if (fermees.length) {
    const attente = h('p.aide', { role: 'status' }, P.unInstant);
    // 1.7.2 (AC23) : seulement si on est resté ici ; sinon l'app ne change pas d'écran toute seule
    Promise.all(fermees.map(a => coffre.ouvrirAnnee(a)))
      .then(() => {
        if (attente.isConnected) nav.revenir();
      })
      .catch(() => {});
    return [attente];
  }
  if (etat.semaineChoisie && (etat.semaineChoisie < l0 || etat.semaineChoisie >= fin)) etat.semaineChoisie = 0;
  if (!etat.jour || etat.jour < l0 || etat.jour >= fin) etat.jour = auj >= l0 && auj < fin && (!mois || debutMois(auj) === mois) ? auj : mois || l0;
  const p = etat.deplacer ? coffre.trouver(etat.deplacer) : undefined;
  if (!p) etat.deplacer = '';
  const semaines = calendrier(nav, l0, n, p);
  return [
    p ? semaines : carteJourEtSemaines(racine, nav, semaines),
    ...(p
      ? enDeplacement(nav, p)
      : etat.semaineChoisie
        ? [...pageSemaine(racine, nav), etat.semaineChoisie === lundi(auj) && carteDuJour(racine, nav)] // la séance du jour reste visible dans sa semaine
        : etat.jour === auj
          ? pageAujourdhui(racine, nav)
          : pageJour(racine, nav))
  ];
}

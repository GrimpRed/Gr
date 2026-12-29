// Carnet › Ma journée (1.12), l'accueil de l'app : qui je suis, aujourd'hui et mes semaines, la séance du jour, puis ce qui est écrit
// le jour qu'on regarde. Le calendrier et la journée viennent de Plan ; le reste, du Journal.

import { date, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { majObjectifs } from '../cap/capcommun.js';
import { h } from '../commun/dom.js';
import { touteLaCarriere } from '../commun/mesdonnees.js';
import { cleDuJour, jourDe, signesDuJour } from '../corps/jourcommun.js';
import { bandeauMoi } from '../data/carteathlete.js';
import { panneauRappels } from '../plan/aujourdhui.js';
import { carteBrouillon } from '../plan/brouillon.js';
import { etat, revenirAujourdhui } from '../plan/etatplan.js';
import { pageCalendrier } from '../plan/pagecalendrier.js';
import { rappels } from '../plan/rappels.js';
import { panneauJour } from './calendriercarnet.js';
import { aDesEntrees, ecritEntre, lignesDuJour } from './lignesjour.js';

/** @typedef {import('../plan/etatplan.js').Nav & {moi: () => void}} Nav */

const C = T.carnet;

/** Rouvrir l'app un autre jour ramène à aujourd'hui. */
function suivreLeJour() {
  const auj = minuit(Date.now());
  if (etat.vuLe !== auj) {
    if (etat.vuLe) revenirAujourdhui();
    etat.vuLe = auj;
  }
}

/** Regarde-t-on un autre jour, ou une semaine entière ? */
export const ailleurs = () => Boolean(!etat.deplacer && (etat.semaineChoisie || (etat.jour && etat.jour !== minuit(Date.now()))));

/**
 * Ce qui est écrit un jour, sans ses séances : la page du jour les montre déjà.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {number} d0 minuit
 * @returns {{ecrit: boolean, el: HTMLElement|null}} ecrit : autre chose que « noter »
 */
function ecritCeJour(racine, nav, d0) {
  const passe = d0 < minuit(Date.now()),
    { douleurs, garder } = ecritEntre(d0, plusJours(d0, 1)).jour(d0),
    j = { ...garder('tout'), ss: [] },
    cle = cleDuJour(d0),
    monJour = jourDe(cle),
    note = Boolean(monJour && (Number(lire(monJour, 'nuit', 0)) > 0 || Number(lire(monJour, 'forme', 0)) > 0)),
    signes = passe ? signesDuJour(cle, douleurs) : null,
    ecrit = aDesEntrees(j) || j.ds.length > 0;
  if (!passe && !ecrit) return { ecrit: false, el: null };
  return {
    ecrit: ecrit || (passe && note) || Boolean(signes),
    el: h(
      'section.jour-fil',
      { 'data-jour': cle, 'data-nom': 'ecrit-du-jour' },
      passe &&
        h(
          'button.tete-jour',
          { 'aria-label': C.monJourDe(date(d0, { weekday: 'long', day: 'numeric' })), on: { click: () => panneauJour(cle, nav.revenir) } },
          h('b', T.jour.titre),
          signes ?? h('span.petit', C.noter)
        ),
      ...lignesDuJour(racine, nav).autres(j)
    )
  };
}

/**
 * La page, sous le bandeau.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 */
export function pageJournee(racine, nav) {
  majObjectifs().catch(() => {});
  suivreLeJour();
  etat.retour = null;
  const page = pageCalendrier(racine, nav),
    d = etat.jour,
    lisible = !etat.semaineChoisie && !etat.deplacer && d && d <= minuit(Date.now()) && coffre.anneeOuverte(new Date(d).getFullYear()),
    { ecrit, el } = lisible ? ecritCeJour(racine, nav, d) : { ecrit: false, el: null };
  // Q246 : les moments forts d'un jour passé demandent toute la carrière ; l'ouverture de l'app, non
  if (lisible && d < minuit(Date.now())) touteLaCarriere('.ecran[data-onglet="carnet"]', nav.revenir);
  // « Rien ce jour-là » ne se dit pas quand quelque chose est écrit juste dessous
  if (ecrit) for (const e of page) if (e instanceof HTMLElement && e.dataset.nom === 'jour') e.querySelector(':scope > p.petit')?.remove();
  const attente = rappels(racine, nav);
  return [
    !etat.deplacer && bandeauMoi(nav.moi, attente.length, () => panneauRappels(attente)),
    !etat.deplacer && carteBrouillon(racine, nav),
    ...page,
    el
  ];
}

// Organisation de Gᴿ (D16, toile page 19) : barre flottante Cap · Plan · ▶ · Carnet · Moi.
// L'app s'ouvre sur Plan, avec « Mon jour » en tête (Q249). ▶ est la seule entrée pour
// commencer une séance ; pendant une séance, il montre le chrono et y ramène.
// 0.3 : Cap (objectifs, saisons). 1.1 : Moi (état, capacités, santé, exercices ; Outils dans son ⋯).

import { h, afficher, picto, PICTOS, changerOnglet, fixerBarre } from './dom.js';
import { T } from '../textes.js';
import { demarrerSeance, ecranSeance } from './seance.js';
import { ecranBilan } from './bilan.js';
import { seanceEnCours } from '../session.js';
import { duree, hm } from '../noyau/calculs.js';
import { garderEveille } from '../adaptateurs/eveil.js';
import { ongletPlan } from './plan.js';
import { ongletCarnet } from './carnet.js';
import { ongletMoi } from './moi.js';
import { ongletCap } from './cap.js';

/** @typedef {'cap'|'plan'|'carnet'|'moi'} Onglet */

/** Minuterie du chrono du bouton ▶ (une seule à la fois). */
let minuterie = 0;

/**
 * @param {HTMLElement} racine
 * @param {Onglet} [onglet]
 * @param {{verrouiller: () => void, effacer: () => Promise<void>}} [actions]
 */
export function afficherPrincipal(racine, onglet = 'plan', actions) {
  const aller = (/** @type {Onglet} */ o) => afficherPrincipal(racine, o, actions);
  const effacer = actions?.effacer ?? (async () => {});
  const nav = { retour: () => aller(onglet), bilan: (/** @type {string} */ id) => ecranBilan(racine, id, () => aller('carnet')) };
  const ouvrirSeance = (/** @type {string} */ id) => ecranSeance(racine, id, nav);

  /** @type {Record<Onglet, () => HTMLElement[]>} */
  const vues = {
    cap: () => ongletCap(racine, { revenir: () => aller('cap') }),
    plan: () => ongletPlan(racine, { revenir: () => aller('plan'), carnet: () => { changerOnglet(true); aller('carnet'); }, moi: () => { changerOnglet(true); aller('moi'); }, ouvrirSeance, bilan: (id) => ecranBilan(racine, id, () => aller('plan')), effacer }),
    carnet: () => ongletCarnet(racine, { revenir: () => aller('carnet'), ouvrirSeance }),
    moi: () => ongletMoi(racine, { revenir: () => aller('moi'), effacer, ouvrirSeance })
  };

  /** 1.5.3 (R35) : la même barre sous les fiches ; un toucher y ramène à l'onglet, là où on l'avait laissé. @param {boolean} [fiche] */
  const barre = (fiche = false) => {
  /** @param {Onglet} o @param {string} lib @param {string} ico */
  const bouton = (o, lib, ico) => h('button', { 'aria-current': o === onglet ? 'page' : undefined, 'data-onglet': o, on: { click: () => { changerOnglet(!fiche && o === onglet); aller(o); } } },
    h('span.pastille', picto(ico, { taille: 22 })), lib);

  const enCours = seanceEnCours();
  if (!enCours) garderEveille(false);   // Q148 : l'écran allumé, seulement pendant une séance
  clearInterval(minuterie);
  const chrono = enCours ? h('span.chrono-mini', hm(duree(enCours))) : null;
  if (enCours && chrono) minuterie = window.setInterval(() => {
    if (!chrono.isConnected) { clearInterval(minuterie); return; }
    chrono.textContent = hm(duree(enCours));
  }, 15000);
  const centre = h('button.bouton-grimper', {
    'aria-label': enCours ? T.onglets.reprendre(hm(duree(enCours))) : T.onglets.commencer,
    class: enCours ? 'en-cours' : '',
    on: { click: () => { if (enCours) { ouvrirSeance(enCours.id); return; } demarrerSeance(s => ouvrirSeance(s.id)); } }
  }, enCours ? chrono : picto(PICTOS.lancer, { taille: 28, plein: true, trait: 1.5 }));

  return h('nav.onglets', { 'aria-label': T.onglets.titre },
    bouton('cap', T.onglets.cap, PICTOS.cap),
    bouton('plan', T.onglets.plan, PICTOS.plan),
    h('span.place-centre', centre),
    bouton('carnet', T.onglets.carnet, PICTOS.carnet),
    bouton('moi', T.onglets.moi, PICTOS.moi));
  };

  fixerBarre(() => barre(true));
  afficher(racine, h('section.ecran', { 'data-onglet': onglet }, ...vues[onglet](), barre()));
}

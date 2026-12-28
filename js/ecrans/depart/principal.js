// Organisation de Gᴿ (D16 modifiée, 1.7, toile page 33) : barre flottante Plan · Carnet · ▶ · Data · Outils.
// L'app s'ouvre sur Plan, avec « Mon jour » en tête (Q249). ▶ est la seule entrée pour
// commencer une séance ; pendant une séance, il montre le chrono et y ramène.
// Cap est une page de Data ; Outils, avant derrière ⋯, est un onglet.

import { garderEveille } from '../../adaptateurs/eveil.js';
import { duree, hm } from '../../noyau/calculs.js';
import { seanceEnCours } from '../../session.js';
import { T } from '../../textes.js';
import { ongletCarnet } from '../carnet/carnet.js';
import { afficher, changerOnglet, fixerBarre, h, picto, PICTOS } from '../commun/dom.js';
import { ongletData, pageData } from '../data/data.js';
import { ongletOutils } from '../outils/outils.js';
import { ongletPlan } from '../plan/plan.js';
import { ecrans } from '../registre.js';

/** @typedef {'plan'|'carnet'|'data'|'outils'} Onglet */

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
  const nav = { retour: () => aller(onglet), bilan: (/** @type {string} */ id) => ecrans.ecranBilan(racine, id, () => aller('carnet')) };
  const ouvrirSeance = (/** @type {string} */ id) => ecrans.ecranSeance(racine, id, nav);

  /** @type {Record<Onglet, () => HTMLElement[]>} */
  const vues = {
    plan: () =>
      ongletPlan(racine, {
        revenir: () => aller('plan'),
        carnet: () => {
          changerOnglet(true);
          aller('carnet');
        },
        corps: () => {
          changerOnglet(true);
          pageData('corps');
          aller('data');
        },
        ouvrirSeance,
        bilan: id => ecrans.ecranBilan(racine, id, () => aller('plan')),
        effacer
      }),
    carnet: () => ongletCarnet(racine, { revenir: () => aller('carnet'), ouvrirSeance }),
    data: () => ongletData(racine, { revenir: () => aller('data'), effacer, ouvrirSeance }),
    outils: () => ongletOutils(racine, { revenir: () => aller('outils'), effacer })
  };

  /** 1.5.3 (R35) : la même barre sous les fiches ; un toucher y ramène à l'onglet, là où on l'avait laissé. @param {boolean} [fiche] */
  const barre = (fiche = false) => {
    /** @param {Onglet} o @param {string} lib @param {string} ico */
    const bouton = (o, lib, ico) =>
      h(
        'button',
        {
          'aria-current': o === onglet ? 'page' : undefined,
          'data-onglet': o,
          on: {
            click: () => {
              changerOnglet(!fiche && o === onglet);
              aller(o);
            }
          }
        },
        h('span.pastille', picto(ico, { taille: 20, trait: 2.2 })),
        lib
      );

    const enCours = seanceEnCours();
    if (!enCours) garderEveille(false); // Q148 : l'écran allumé, seulement pendant une séance
    clearInterval(minuterie);
    const chrono = enCours ? h('span.chrono-mini', hm(duree(enCours))) : null;
    if (enCours && chrono)
      minuterie = window.setInterval(() => {
        if (!chrono.isConnected) {
          clearInterval(minuterie);
          return;
        }
        chrono.textContent = hm(duree(enCours));
      }, 15000);
    const centre = h(
      'button.bouton-grimper',
      {
        'aria-label': enCours ? T.onglets.reprendre(hm(duree(enCours))) : T.onglets.commencer,
        class: enCours ? 'en-cours' : '',
        on: {
          click: () => {
            if (enCours) {
              ouvrirSeance(enCours.id);
              return;
            }
            ecrans.demarrerSeance(s => ouvrirSeance(s.id));
          }
        }
      },
      enCours ? chrono : picto(PICTOS.lancer, { taille: 26, plein: true, trait: 1.5 })
    );

    return h(
      'nav.onglets',
      { 'aria-label': T.onglets.titre },
      bouton('plan', T.onglets.plan, PICTOS.plan),
      bouton('carnet', T.onglets.carnet, PICTOS.carnet),
      h('span.place-centre', centre),
      bouton('data', T.onglets.data, PICTOS.moi),
      bouton('outils', T.onglets.outils, PICTOS.outils)
    );
  };

  fixerBarre(() => barre(true));
  afficher(racine, h('section.ecran', { 'data-onglet': onglet }, ...vues[onglet](), barre()));
}

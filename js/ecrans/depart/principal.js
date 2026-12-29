// Organisation de Gᴿ (1.12, D18) : barre flottante Carnet · Plan · ▶ · Progrès · Profil. L'app s'ouvre sur Carnet, Ma journée. ▶ est la
// seule entrée pour commencer une séance ; pendant une séance, il montre le chrono (ou le repos qui reste) et y ramène.

import { garderEveille } from '../../adaptateurs/eveil.js';
import { duree, hm } from '../../noyau/calculs.js';
import { seanceEnCours } from '../../session.js';
import { T } from '../../textes.js';
import { ongletCarnet } from '../carnet/carnet.js';
import { vue as vueCarnet } from '../carnet/etatcarnet.js';
import { afficher, changerOnglet, fixerBarre, h, picto, PICTOS } from '../commun/dom.js';
import { monInitiale } from '../data/carteathlete.js';
import { ongletData, pageData } from '../data/data.js';
import { ongletOutils, vue as vueProfil } from '../outils/outils.js';
import { ongletPlan } from '../plan/plan.js';
import { ecrans } from '../registre.js';
import { reposQuiReste } from '../seance/reposfond.js';

/** @typedef {'carnet'|'plan'|'data'|'outils'} Onglet */

/** Minuterie du chrono du bouton ▶ (une seule à la fois). */
let minuterie = 0;

/**
 * @param {HTMLElement} racine
 * @param {Onglet} [onglet]
 * @param {{verrouiller: () => void, effacer: () => Promise<void>}} [actions]
 */
export function afficherPrincipal(racine, onglet = 'carnet', actions) {
  const aller = (/** @type {Onglet} */ o) => afficherPrincipal(racine, o, actions);
  const effacer = actions?.effacer ?? (async () => {});
  const bilan = (/** @type {string} */ id) => ecrans.ecranBilan(racine, id, () => aller('carnet'));
  const ouvrirSeance = (/** @type {string} */ id) => ecrans.ecranSeance(racine, id, { retour: () => aller(onglet), bilan });
  /** Vers un autre onglet, page comprise ; la page s'ouvre en haut. @param {Onglet} o @param {() => void} [page] */
  const vers =
    (o, page = () => {}) =>
    () => {
      changerOnglet(true);
      page();
      aller(o);
    };
  const versJour = vers('carnet', () => {
    vueProfil.retour = false;
    vueCarnet.page = 'jour';
  });

  /** @type {Record<Onglet, () => HTMLElement[]>} */
  const vues = {
    carnet: () =>
      ongletCarnet(racine, {
        revenir: () => aller('carnet'),
        ouvrirSeance,
        bilan,
        moi: vers('outils', () => Object.assign(vueProfil, { page: 'general', retour: false })),
        corps: vers('outils', () => Object.assign(vueProfil, { page: 'corps', retour: true })),
        conseils: () => {
          vers('data', () => pageData('evolution'))();
          requestAnimationFrame(() =>
            document.querySelector('[data-nom="conseils"], [data-nom="travailler"]')?.scrollIntoView({ block: 'center' })
          );
        },
        programme: vers('plan'),
        bilans: vers('data', () => pageData('bilans'))
      }),
    plan: () => ongletPlan(racine, { revenir: () => aller('plan'), jour: versJour, ouvrirSeance }),
    data: () =>
      ongletData(racine, {
        revenir: () => aller('data'),
        ouvrirSeance,
        versMois: m =>
          vers('carnet', () =>
            Object.assign(vueCarnet, { page: 'journal', ouvert: false, jour: 0, retour: true, periode: 'mois', ref: m })
          )()
      }),
    outils: () => ongletOutils(racine, { revenir: () => aller('outils'), ouvrirSeance, effacer, jour: versJour })
  };

  /** 1.5.3 (R35) : la même barre sous les fiches ; un toucher y ramène à l'onglet, là où on l'avait laissé. @param {boolean} [fiche] */
  const barre = (fiche = false) => {
    /** @param {Onglet} o @param {string} lib @param {string} ico @param {Node|null} [signe] à la place du dessin */
    const bouton = (o, lib, ico, signe) =>
      h(
        'button',
        {
          'aria-current': o === onglet ? 'page' : undefined,
          'data-onglet': o,
          on: {
            click: () => {
              changerOnglet(!fiche && o === onglet);
              vueProfil.retour = false;
              aller(o);
            }
          }
        },
        h('span.pastille', signe ?? picto(ico, { taille: 20, trait: 2.2 })),
        lib
      );

    const enCours = seanceEnCours();
    if (!enCours) garderEveille(false); // Q148 : l'écran allumé, seulement pendant une séance
    clearInterval(minuterie);
    const chrono = h('span.chrono-mini');
    // 1.12 (CV7) : pendant un repos, ce qui reste ; sinon la durée de la séance
    const direChrono = (/** @type {import('../../noyau/modele.js').Element} */ s) => {
      const r = reposQuiReste(s.id);
      chrono.classList.toggle('repos-mini', Boolean(r));
      chrono.replaceChildren(...(r === 'fini' ? [T.seance.aToi] : r ? [r, h('small', T.seance.reposRond)] : [hm(duree(s))]));
    };
    if (enCours) {
      direChrono(enCours);
      minuterie = window.setInterval(() => (chrono.isConnected ? direChrono(enCours) : clearInterval(minuterie)), 1000);
    }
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
      bouton('carnet', T.onglets.carnet, PICTOS.carnet),
      bouton('plan', T.onglets.plan, PICTOS.plan),
      h('span.place-centre', centre),
      bouton('data', T.onglets.data, PICTOS.progres),
      // 1.12 : Profil porte mon initiale sur ma couleur, jamais ma photo
      bouton('outils', T.onglets.outils, PICTOS.moi, monInitiale())
    );
  };

  fixerBarre(() => barre(true));
  afficher(racine, h('section.ecran', { 'data-onglet': onglet }, ...vues[onglet](), barre()));
}

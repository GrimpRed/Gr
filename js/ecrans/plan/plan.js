// Plan (D16, Q249 à Q251 ; 1.6 : Q471, Q472, toile page 32, W14 à W17) : l'app s'ouvre ici. Deux pages, Calendrier · Cycles.
// Calendrier : la semaine en haut ; « Voir 5 semaines » la déplie sans rien bouger au-dessus ; le jour touché s'ouvre dessous.
// Aujourd'hui : Mon jour, la séance du jour, ce qui attend, puis la suite. Appui long sur un jour prévu : le déplacer, avec les
// jours conseillés en pointillés. Cycles : la saison en haut, le cycle choisi, ses semaines, ses feux verts. « + » : ajouter.

import { choisirFichier } from '../../adaptateurs/fichiers.js';
import { lundi, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { majObjectifs } from '../cap/capcommun.js';
import { C, nomCycle, P } from '../commun/activite.js';
import { h, message, panneau } from '../commun/dom.js';
import { affiche } from '../commun/mesdonnees.js';
import { barrePages } from '../commun/tuiles.js';
import { panneauCompetition } from '../competition/creer.js';
import { recevoirProgramme } from '../cycle/modeles.js';
import { prevoirTests } from '../data/journeetests.js';
import { ecrans } from '../registre.js';
import { pageAujourdhui } from './aujourdhui.js';
import { calendrier, enDeplacement } from './calendrier.js';
import { pageCycles } from './cycles.js';
import { etat, N_SEMAINES, revenirAuCalendrier } from './etatplan.js';
import { pageJour } from './jour.js';
import { envoyerSemaines, recevoirSemaines } from './semainecoach.js';
import { pageSemaine } from './semaineplan.js';

/**
 * @typedef {{revenir: () => void, carnet: () => void, corps: () => void, ouvrirSeance: (id: string) => void, bilan: (id: string) => void, effacer: () => Promise<void>}} Nav
 */

/**
 * L'onglet Plan.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {HTMLElement[]}
 */
export function ongletPlan(racine, nav) {
  majObjectifs().catch(() => {}); // 0.3 : objectifs atteints (feux verts reliés à Cap)
  // un nouveau jour : Plan repart d'aujourd'hui, même si l'app est restée ouverte
  const auj = minuit(Date.now());
  if (etat.vuLe !== auj) {
    if (etat.vuLe) Object.assign(etat, { vue: 'calendrier', decalage: 0, ouvert: false, jour: 0, deplacer: '', semaineChoisie: 0, retour: null });
    etat.vuLe = auj;
  }
  const pages = /** @type {Array<[string, string]>} */ ([
    ['calendrier', P.calendrier],
    ['cycles', P.cycles]
  ]);
  return [
    h(
      'header.entete.avec-barre',
      // 1.11 (RS32) : venu du calendrier, on y retourne à la même date
      etat.vue === 'cycles' &&
        etat.retour &&
        h(
          'button.icone',
          {
            'aria-label': P.revenirCalendrier,
            'data-nom': 'revenir-calendrier',
            on: {
              click: () => {
                revenirAuCalendrier();
                nav.revenir();
              }
            }
          },
          '‹'
        ),
      h('div.titres', h('h1.grand', P.titre)),
      h('button.icone', { 'aria-label': P.ajouter, 'data-nom': 'ajouter', on: { click: () => panneauAjouter(racine, nav) } }, '+'),
      barrePages(P.vues, 'vues', pages, etat.vue, k => {
        // le calendrier garde sa date ; le toucher quand on y est déjà ramène à aujourd'hui
        if (k === 'calendrier' && etat.vue === k) Object.assign(etat, { decalage: 0, ouvert: false, jour: 0, semaineChoisie: 0 });
        etat.vue = /** @type {'cycles'} */ (k);
        etat.deplacer = '';
        etat.retour = null;
        nav.revenir();
      })
    ),
    h(
      'div.contenu',
      { 'data-page': etat.vue },
      etat.deplacer ? null : carteBrouillon(racine, nav),
      ...(etat.vue === 'cycles' ? pageCycles(racine, nav) : pageCalendrier(racine, nav))
    )
  ];
}

/**
 * 1.5.3 (R37) : un cycle commencé et pas enregistré ne se perd plus.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 */
function carteBrouillon(racine, nav) {
  const [id, x] = Object.entries(coffre.lesBrouillons()).sort((a, b) => b[1].date - a[1].date)[0] ?? [];
  if (id === undefined) return null;
  const cycle = id ? coffre.trouver(id) : undefined;
  if (id && (!cycle || lire(cycle, 'supprime', false))) {
    void coffre.garderBrouillon(id, null);
    return null;
  }
  return h(
    'section.carte.carte-brouillon',
    { 'data-nom': 'brouillon' },
    h('h2', cycle ? P.brouillonModifie : P.brouillon),
    h('span.petit', P.brouillonAide(String(x.b.nom || (cycle ? nomCycle(cycle) : C.sansNom)), x.etape + 1, C.etapes[x.etape])),
    h(
      'div.rangee',
      h(
        'button.btn',
        {
          'data-nom': 'jeter',
          on: {
            click: async () => {
              await coffre.garderBrouillon(id, null);
              nav.revenir();
              message(P.brouillonJete, {
                annuler: async () => {
                  await coffre.garderBrouillon(id, x);
                  nav.revenir();
                }
              });
            }
          }
        },
        P.jeter
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'reprendre-brouillon',
          on: { click: () => ecrans.assistant(racine, nav.revenir, { ...(cycle ? { cycle } : {}), reprendre: true }) }
        },
        C.reprendre
      )
    )
  );
}

/**
 * Ajouter au plan (P4).
 * @param {HTMLElement} racine @param {Nav} nav
 */
function panneauAjouter(racine, nav) {
  const A = T.ajouterPlan;
  const ligne = (/** @type {string} */ ico, /** @type {string} */ lib, /** @type {string} */ sous, /** @type {(() => void)|null} */ f) =>
    h(
      f ? 'button.ligne' : 'div.ligne',
      { class: f ? '' : 'inactive', on: f ? { click: f } : undefined },
      h('span.ico-ajout', { 'aria-hidden': 'true' }, ico),
      h('span.lib', lib, h('span.petit', sous)),
      f && h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  panneau(A.titre, fermer => [
    h(
      'div.lignes',
      ligne('▦', A.cycle, A.cycleAide, () => {
        fermer();
        ecrans.assistant(racine, nav.revenir);
      }),
      affiche('coachs') &&
        ligne('C', A.coach, A.coachAide, () => {
          fermer();
          ecrans.assistant(racine, nav.revenir, { depart: 'coach' });
        }),
      ligne('⇣', A.fichier, A.fichierAide, async () => {
        fermer();
        const f = await choisirFichier();
        if (!f) return;
        const m = PL.lireProgramme(f.texte);
        if (!m) {
          message(A.pasProgramme);
          return;
        }
        const n = await recevoirProgramme(m);
        if (n < 0) return;
        message(A.recu(String(m.nom)) + T.activites.recues(n));
        ecrans.ecranModeles(racine, nav.revenir);
      }),
      ligne('⇄', T.semaineCoach.titre, T.semaineCoach.titreAide, () => {
        fermer();
        panneau(T.semaineCoach.titre, f2 => [
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                'data-nom': 'semaine-envoyer',
                on: {
                  click: () => {
                    f2();
                    envoyerSemaines();
                  }
                }
              },
              h('span.lib', T.semaineCoach.envoyer, h('span.petit', T.semaineCoach.envoyerSous)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
            h(
              'button.ligne',
              {
                'data-nom': 'semaine-recevoir',
                on: {
                  click: () => {
                    f2();
                    void recevoirSemaines(racine, nav.revenir);
                  }
                }
              },
              h('span.lib', T.semaineCoach.recevoir, h('span.petit', T.semaineCoach.recevoirSous)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
        ]);
      }),
      ligne('◫', A.modele, A.modeleAide, () => {
        fermer();
        ecrans.ecranModeles(racine, nav.revenir);
      }),
      ligne('+', A.seule, A.seuleAide, () => {
        fermer();
        ecrans.editeurPrevue(racine, nav.revenir);
      }),
      ligne('T', A.tests, A.testsAide, () => {
        fermer();
        prevoirTests(nav.revenir);
      }),
      affiche('competition') &&
        ligne('◆', T.competition.titre, T.competition.prevoirAide, () => {
          fermer();
          panneauCompetition('prevoir', {}, nav.revenir);
        })
    )
  ]);
}

/**
 * La page Calendrier (W14 à W16). @param {HTMLElement} racine @param {Nav} nav
 * @returns {Array<HTMLElement|false|null>}
 */
function pageCalendrier(racine, nav) {
  const auj = minuit(Date.now());
  const l0 = plusJours(lundi(auj), 7 * etat.decalage),
    n = etat.ouvert ? N_SEMAINES : 1,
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
  if (!etat.jour || etat.jour < l0 || etat.jour >= fin) etat.jour = auj >= l0 && auj < fin ? auj : l0;
  const p = etat.deplacer ? coffre.trouver(etat.deplacer) : undefined;
  if (!p) etat.deplacer = '';
  return [
    calendrier(nav, l0, n, p),
    ...(p
      ? enDeplacement(nav, p)
      : etat.semaineChoisie
        ? pageSemaine(racine, nav)
        : etat.jour === auj
          ? pageAujourdhui(racine, nav)
          : pageJour(racine, nav))
  ];
}

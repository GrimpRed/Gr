// Carnet (D16, 1.12) : ce qui se passe et ce qui s'est passé. Deux pages. Ma journée (journee.js), où l'app s'ouvre : aujourd'hui, les
// semaines, la séance du jour. Journal (pagejournal.js) : tout ce qui est fait et vécu. Les bilans sont dans Progrès.

import { minuit } from '../../noyau/dates.js';
import { SORTES_ENTREE } from '../../noyau/memoire.js';
import { T } from '../../textes.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { boutonAuj, logo } from '../commun/entete.js';
import { affiche } from '../commun/mesdonnees.js';
import { barrePages } from '../commun/tuiles.js';
import { panneauCompetition } from '../competition/creer.js';
import { etat as etatPlan, revenirAujourdhui } from '../plan/etatplan.js';
import { ecrans } from '../registre.js';
import { choisirJour } from './calendriercarnet.js';
import { vue } from './etatcarnet.js';
import { ailleurs, pageJournee } from './journee.js';
import { pageJournal } from './pagejournal.js';
import { auPresent, estAuPresent } from './periode.js';

/** @typedef {import('./journee.js').Nav & {bilans: () => void}} Nav */

const C = T.carnet;

/** Le jour passé choisi dans la page, à reprendre dans ce qu'on ajoute (1.14, B40) ; 0 : aujourd'hui, l'avenir ou aucun. */
function jourChoisi() {
  const j = vue.page === 'jour' ? (etatPlan.semaineChoisie ? 0 : etatPlan.jour) : vue.jour;
  return j && j < minuit(Date.now()) ? j : 0;
}

/**
 * « + » du Carnet.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 */
function panneauAjouter(racine, nav) {
  const X = T.memoire,
    passe = jourChoisi(),
    o = passe ? { jour: passe } : {};
  panneau(C.ajouter, fermer => {
    const ligneAjout = (
      /** @type {Node} */ ico,
      /** @type {string} */ lib,
      /** @type {string} */ sous,
      /** @type {() => void} */ f,
      /** @type {string} */ nom
    ) =>
      h(
        'button.ligne',
        {
          'data-nom': nom,
          on: {
            click: () => {
              fermer();
              f();
            }
          }
        },
        ico,
        h('span.lib', lib, h('span.petit', sous)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      );
    // 1.17 (N40) : ce qui sert le plus d'abord ; les quatre façons d'écrire ensemble, à la fin
    return [
      h(
        'div.lignes',
        ligneAjout(
          h('span.lettre-act.vie', { 'aria-hidden': 'true' }, '✓'),
          C.seancePassee,
          C.seancePasseeAide,
          () => ecrans.nouvelleSeancePassee(racine, nav.revenir, o),
          'ajout-seance'
        ),
        vue.page === 'jour' &&
          ligneAjout(
            h('span.ico-ajout', '+'),
            T.ajouterPlan.seule,
            C.prevoirAide,
            () => ecrans.editeurPrevue(racine, nav.revenir, { jour: etatPlan.jour }),
            'ajout-prevue'
          ),
        ligneAjout(
          h('span.lettre-act.jour', picto(PICTOS.lune, { taille: 15, trait: 2.2 })),
          C.unJour,
          C.unJourAide,
          () => choisirJour(nav.revenir, passe),
          'ajout-jour'
        ),
        affiche('competition') &&
          ligneAjout(
            h('span.lettre-act.competition', '◆'),
            T.competition.titre,
            T.competition.apresCoupAide,
            () =>
              panneauCompetition('apres', o, s => ecrans.ecranTours(racine, s.id, () => ecrans.seancePassee(racine, s.id, nav.revenir))),
            'ajout-competition'
          ),
        ligneAjout(
          h('span.lettre-act.douleur', '+'),
          T.sante.ouvrirEpisode,
          C.episodeAide,
          () => ecrans.editeurEpisode(racine, nav.revenir, o),
          'ajout-episode'
        )
      ),
      affiche('journal') &&
        h(
          'div.groupe',
          h('span.titre', C.ecrireNote),
          h(
            'div.boites',
            { style: 'grid-template-columns:1fr 1fr' },
            ...SORTES_ENTREE.map(s =>
              h(
                'button.boite',
                {
                  'data-nom': `ajout-${s}`,
                  on: {
                    click: () => {
                      fermer();
                      ecrans.editeurEntree(racine, s, nav.revenir, o);
                    }
                  }
                },
                X.sortes[s]
              )
            )
          )
        )
    ];
  });
}

/**
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @returns {HTMLElement[]}
 */
export function ongletCarnet(racine, nav) {
  const ajouter = () => panneauAjouter(racine, nav),
    jour = vue.page === 'jour',
    // la page d'abord : elle ramène à aujourd'hui quand l'app se rouvre un autre jour
    page = jour ? pageJournee(racine, nav) : pageJournal(racine, nav, ajouter);
  const auj = jour
    ? ailleurs() &&
      boutonAuj(() => {
        revenirAujourdhui();
        nav.revenir();
      })
    : !estAuPresent() && boutonAuj(() => auPresent(nav.revenir));
  const retour = h(
    'button.icone',
    {
      'aria-label': C.revenirBilans,
      'data-nom': 'revenir-bilans',
      on: {
        click: () => {
          Object.assign(vue, { page: 'jour', retour: false, decalage: 0, jour: 0, periode: 'recent' });
          nav.bilans();
        }
      }
    },
    '‹'
  );
  return [
    h(
      'header.entete.avec-barre',
      // 1.11 (RS32) : venu d'un bilan, on y retourne
      vue.retour && !jour ? retour : logo(),
      h('div.titres', h('h1.grand', C.titre)),
      auj,
      h(
        'button.icone',
        { 'aria-label': T.memoire.chercher, 'data-nom': 'chercher', on: { click: () => ecrans.ecranChercher(racine, nav.revenir) } },
        picto(PICTOS.loupe, { taille: 20, trait: 2.4 })
      ),
      h('button.icone', { 'aria-label': C.ajouter, 'data-nom': 'ajouter-carnet', on: { click: ajouter } }, '+'),
      barrePages(C.pagesTitre, 'vues-carnet', Object.entries(C.pages), vue.page, k => {
        if (k === 'jour') revenirAujourdhui();
        etatPlan.deplacer = '';
        Object.assign(vue, { page: k, retour: false });
        nav.revenir();
      })
    ),
    h('div.contenu', { 'data-page': vue.page }, ...page)
  ];
}

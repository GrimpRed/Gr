// Ajouter au plan (P4) et construire (1.12). « + » : une séance, des tests, une compétition, la semaine d'un coach. « Construire » :
// un cycle, le programme d'un coach, mon programme, un modèle, un fichier reçu.

import { choisirFichier } from '../../adaptateurs/fichiers.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { P } from '../commun/activite.js';
import { h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { affiche } from '../commun/mesdonnees.js';
import { panneauCompetition } from '../competition/creer.js';
import { recevoirProgramme } from '../cycle/modeles.js';
import { prevoirTests } from '../data/journeetests.js';
import { ecrans } from '../registre.js';
import { envoyerSemaines, recevoirSemaines } from './semainecoach.js';

const A = T.ajouterPlan;
const S = T.semaineCoach;

/** Une ligne de panneau : signe ou dessin (ou rien), titre, une phrase, ce qu'elle ouvre. @typedef {[string|Node, string, string, () => void, string?]} Choix */

/** 1.15 (RS58) : un dessin de l'app, jamais un signe de l'iPhone. @param {string} d */
const dessin = d => picto(d, { taille: 18 });

/** Un panneau de choix : toucher une ligne le ferme, puis l'ouvre. @param {string} titre @param {Array<Choix|false>} choix */
const panneauChoix = (titre, choix) =>
  panneau(titre, fermer => [
    h(
      'div.lignes',
      ...choix
        .filter(x => x !== false)
        .map(([signe, lib, sous, f, nom]) =>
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
            signe && h('span.ico-ajout', { 'aria-hidden': 'true' }, signe),
            h('span.lib', lib, h('span.petit', sous)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
    )
  ]);

/** @param {HTMLElement} racine @param {() => void} revenir */
async function ouvrirProgramme(racine, revenir) {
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
  ecrans.ecranModeles(racine, revenir);
}

/** « + » de Plan. @param {HTMLElement} racine @param {() => void} revenir */
export function panneauAjouter(racine, revenir) {
  panneauChoix(A.titre, [
    ['+', A.seule, A.seuleAide, () => ecrans.editeurPrevue(racine, revenir)],
    ['T', A.tests, A.testsAide, () => prevoirTests(revenir)],
    affiche('competition') && ['◆', T.competition.titre, T.competition.prevoirAide, () => panneauCompetition('prevoir', {}, revenir)],
    [
      dessin(PICTOS.semaines),
      S.titre,
      S.titreAide,
      () =>
        panneauChoix(S.titre, [
          ['', S.envoyer, S.envoyerSous, () => void envoyerSemaines(), 'semaine-envoyer'],
          ['', S.recevoir, S.recevoirSous, () => void recevoirSemaines(racine, revenir), 'semaine-recevoir']
        ])
    ]
  ]);
}

/** « Construire », dans Plan › Cycles. @param {HTMLElement} racine @param {() => void} revenir */
export function panneauConstruire(racine, revenir) {
  panneauChoix(A.construire, [
    [dessin(PICTOS.plan), A.cycle, A.cycleAide, () => ecrans.assistant(racine, revenir)],
    affiche('coachs') && [dessin(PICTOS.moi), A.coach, A.coachAide, () => ecrans.assistant(racine, revenir, { depart: 'coach' })],
    [dessin(PICTOS.cap), P.monProgramme, P.monProgrammeAide, () => ecrans.ecranProgramme(racine, revenir)],
    [dessin(PICTOS.modele), A.modele, A.modeleAide, () => ecrans.ecranModeles(racine, revenir)],
    [dessin(PICTOS.recevoir), A.fichier, A.fichierAide, () => void ouvrirProgramme(racine, revenir)]
  ]);
}

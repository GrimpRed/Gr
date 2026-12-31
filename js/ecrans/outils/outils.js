// Profil (1.12 ; R42 et R49 avant) : qui je suis et ce que l'app sait faire pour moi. Deux pages. Général : ma carte, mon prochain but,
// de quoi m'entraîner, mes données, les réglages. Corps : douleurs, blessures, état.

import { majIncomplete } from '../../adaptateurs/miseajour.js';
import { JOUR } from '../../noyau/dates.js';
import { T } from '../../textes.js';
import { VERSION } from '../../version.js';
import { h, ligneSigne, picto, PICTOS } from '../commun/dom.js';
import { logo } from '../commun/entete.js';
import { affiche, mesActivites, mesExercices, mesTests, touteLaCarriere } from '../commun/mesdonnees.js';
import { barrePages, ICO } from '../commun/tuiles.js';
import { carteAthlete, carteMonBut } from '../data/carteathlete.js';
import { lesPeriodes } from '../data/coachcommun.js';
import { pageCorps } from '../data/pagecorps.js';
import { mesLieux } from '../lieux/meslieux.js';
import { ecrans } from '../registre.js';
import { derniereErreur } from './aide.js';
import { ouvrirUnFichier } from './ouvrirfichier.js';
import { etat as etatSauv, rappelDu, sauvegarder } from './sauvegarde.js';

/** `jour` ramène à Ma journée. @typedef {{revenir: () => void, effacer: () => Promise<void>, jour: () => void}} Nav */

const O = T.outils;

const SIGNE = {
  halteres: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  oeil: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  fiche: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7'
};

/** La page de Profil, et si on vient de Ma journée ; gardées tant que l'app tourne. */
export const vue = { page: /** @type {'general'|'corps'} */ ('general'), retour: false };

/** Dans l'ordre d'importance ; les modèles sont dans Plan, les minuteurs dans Réglages. @param {HTMLElement} racine @param {() => void} ici */
function carteMEntrainer(racine, ici) {
  const fiches = mesExercices(),
    { salles, sites } = mesLieux(),
    coachs = new Set(lesPeriodes().flatMap(p => p.coach || []));
  const tuile = (
    /** @type {string} */ nom,
    /** @type {string} */ ico,
    /** @type {string} */ lib,
    /** @type {string} */ sous,
    /** @type {(racine: HTMLElement, ici: () => void) => void} */ f
  ) =>
    h(
      'button.tuile-outil',
      { class: nom, 'data-nom': nom, on: { click: () => f(racine, ici) } },
      h('span.grand-rond', { 'aria-hidden': 'true' }, picto(ico, { taille: 22, trait: 2.2 })),
      h('b', lib),
      h('span.petit', sous)
    );
  return h(
    'section.carte',
    { 'data-nom': 'm-entrainer' },
    h('h2', O.mEntrainer),
    h(
      'div.tuiles-outils',
      tuile('lieux', PICTOS.salles, O.lieux, O.nLieux(salles.length + sites.length), ecrans.ecranMesLieux),
      tuile('activites', PICTOS.hausse, T.activites.titre, O.nActivites(mesActivites().filter(a => a.amoi).length), ecrans.ecranActivites),
      tuile(
        'exercices',
        SIGNE.halteres,
        O.exercices,
        O.essayes(fiches.filter(f => f.etat !== 'decouvrir').length, fiches.length),
        ecrans.ecranBibliotheque
      ),
      tuile('tests', PICTOS.progres, O.mesTests, O.choisis(mesTests().filter(t => t.actif).length), ecrans.ecranBatterie),
      affiche('coachs') && tuile('coachs', PICTOS.moi, T.coachs.titre, O.nCoachs(coachs.size), ecrans.ecranCoachs)
    )
  );
}

/**
 * « Mes données » : une carte comme les autres quand tout va bien ; elle ne se remarque que si une copie est à faire.
 * @param {HTMLElement} racine
 * @param {() => void} ici
 * @param {{retour: () => void, effacer: () => Promise<void>}} o
 */
function carteDonnees(racine, ici, o) {
  const jours = etatSauv.derniere ? Math.floor((Date.now() - etatSauv.derniere) / JOUR) : -1,
    due = jours < 0 || !etatSauv.cle || rappelDu();
  return h(
    'section.carte',
    { 'data-nom': 'sauvegarde' },
    h('h2', O.mesDonnees),
    h(
      'button.ligne-copie',
      {
        class: due ? 'due' : '',
        'data-nom': 'regler-sauvegarde',
        on: { click: () => ecrans.afficherReglages(racine, o, 'sauvegarde') }
      },
      due ? picto(PICTOS.alerte, { taille: 19, trait: 2.2 }) : h('span.signe-fait', { 'aria-hidden': 'true' }, '✓'),
      h(
        'span.lib',
        h('b', jours < 0 ? O.aucuneSauvegarde : O.derniereSauvegarde(jours)),
        due && h('span.petit', etatSauv.cle ? O.telephonePerdu : O.cleAFaire)
      ),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    ),
    h(
      'div.rangee',
      h('button.btn', { class: due ? 'principal' : '', 'data-nom': 'sauver', on: { click: () => sauvegarder(racine, ici) } }, O.sauver),
      h('button.btn', { 'data-nom': 'ouvrir', on: { click: () => ouvrirUnFichier(racine, ici) } }, O.ouvrirPoints)
    ),
    ligneSigne(SIGNE.fiche, O.mesDonneesEnClair, O.toutEffacerSous, () => ecrans.afficherReglages(racine, o, 'donnees'), { nom: 'effacer' })
  );
}

/** @param {HTMLElement} racine @param {Nav} nav */
function pageGeneral(racine, nav) {
  const ici = nav.revenir,
    o = { retour: ici, effacer: nav.effacer };
  return [
    carteAthlete(racine, nav),
    carteMonBut(racine, nav),
    carteMEntrainer(racine, ici),
    carteDonnees(racine, ici, o),
    h(
      'section.carte',
      { 'data-nom': 'reglages' },
      h('h2', O.reglages),
      ligneSigne(SIGNE.oeil, T.affiche.titre, '', () => ecrans.ecranAffiche(racine, ici), { nom: 'affiche' }),
      ligneSigne(PICTOS.minuteur, O.minuteurs, O.minuteursAide, () => ecrans.ecranMinuteur(racine, ici), { nom: 'minuteurs' }),
      ligneSigne(PICTOS.lune, O.reglagesApp, '', () => ecrans.afficherReglages(racine, o, 'reglages'), { nom: 'reglages-app' }),
      ligneSigne(ICO.aide, O.aide, '', () => ecrans.ecranAide(racine, ici), { nom: 'aide' })
    ),
    majIncomplete() &&
      h('p.petit.version', { 'data-nom': 'maj-incomplete' }, T.majManque(majIncomplete()?.version ?? '', majIncomplete()?.fichiers ?? [])),
    h('p.petit.version', { 'data-nom': 'version' }, `${O.version(VERSION)} · ${derniereErreur() ? O.uneErreur : O.aucuneErreur}`)
  ];
}

/** @param {HTMLElement} racine @param {Nav & {ouvrirSeance: (id: string) => void}} nav @returns {HTMLElement[]} */
export function ongletOutils(racine, nav) {
  touteLaCarriere('.ecran[data-onglet="outils"]', nav.revenir);
  const corps = vue.page === 'corps';
  return [
    h(
      'header.entete.avec-barre',
      vue.retour ? h('button.icone', { 'aria-label': O.revenirJournee, 'data-nom': 'revenir-jour', on: { click: nav.jour } }, '‹') : logo(),
      h('div.titres', h('h1.grand', O.titre)),
      barrePages(O.vuesTitre, 'vues-profil', Object.entries(O.vues), vue.page, k => {
        Object.assign(vue, { page: k, retour: false });
        nav.revenir();
      })
    ),
    h('div.contenu', { 'data-page': vue.page }, ...(corps ? pageCorps(racine, nav) : pageGeneral(racine, nav)))
  ];
}

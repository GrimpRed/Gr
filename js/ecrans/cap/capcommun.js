// Ce que les écrans de Cap partagent : les critères en mots, l'état et la barre d'un objectif, les noms des groupes et des
// saisons.

import * as K from '../../noyau/cap.js';
import { INCLINAISONS } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { dureesCap, groupeDe, mesMesures, mesObjectifs, mesReussites, mesSeances, moisSaison, nomAct } from '../commun/mesdonnees.js';
import { nomCompetition } from '../competition/compcommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/cap.js').Critere} Critere */

const CR = T.cap.c;
const K_ = T.cap;

/** Ce que les critères regardent (le carnet affiché). @returns {import('../../noyau/cap.js').Contexte} */
export function contexte() {
  return { passages: mesReussites(), seances: mesSeances(), mesures: mesMesures(), trouver: coffre.trouver };
}

/**
 * À l'ouverture de Cap (et de Plan) : déchiffre les années dont les objectifs ont besoin.
 * 1.0 (Q307) : plus rien n'est marqué atteint ici ; un objectif dont tous les critères sont remplis
 * est « à confirmer », et c'est l'athlète qui le confirme.
 * Renvoie vrai s'il a fallu ouvrir une année (l'écran se redessine alors).
 */
export async function majObjectifs() {
  const objs = mesObjectifs();
  if (!objs.length) return false;
  let change = false;
  const an = new Date().getFullYear();
  const debut = Math.min(...objs.map(o => Number(lire(o, 'debut', 0)) || Date.now()));
  for (let a = new Date(debut).getFullYear(); a < an; a++)
    if (!coffre.anneeOuverte(a)) {
      await coffre.ouvrirAnnee(a);
      change = true;
    }
  return change;
}

/** Le texte d'un critère. @param {Critere} c */
export function phraseCritere(c) {
  if (c.type === 'cote')
    return (
      CR.phraseCote(
        c.n,
        c.cote,
        c.discipline,
        c.inclinaison ? (INCLINAISONS[/** @type {'dalle'} */ (c.inclinaison)]?.nom.toLowerCase() ?? '') : '',
        K.semainesCote(c),
        c.lieu === 'falaise',
        c.assurage === 'tete'
      ) + T.auTaux(c.taux ?? 0)
    );
  if (c.type === 'coche') return c.texte;
  if (c.type === 'test') return CR.phraseTest(c.test, String(c.cible).replace('.', ','), c.unite ?? '', c.sens === 'bas');
  if (c.type === 'regularite')
    return CR.phraseRegularite(c.n, c.activite ? nomAct(c.activite).toLowerCase() : '', c.semaines ?? K.SEMAINES_REGULARITE);
  if (c.type === 'classement') {
    const e = c.competition ? coffre.trouver(c.competition) : undefined;
    return CR.phraseClassement(c.n, c.competition ? (e ? nomCompetition(e) : T.competition.sansNom) : '');
  }
  if (c.type === 'auto') return CR.phraseAuto(c.cible);
  return CR.phraseAcquis;
}

/** Pastille d'état. @param {K.EtatObjectif} e */
export const pastilleEtat = e => h('span.etat-obj', { class: e }, K_.etats[e]);

/** Barre d'avancement. @param {number} part @param {string} [classe] */
export const barre = (part, classe = '') =>
  h(
    'span.barre-obj',
    { class: classe, 'aria-hidden': 'true' },
    h('span', { style: `width:${Math.round(Math.max(0, Math.min(1, part)) * 100)}%` })
  );

/** Titre d'un objectif. @param {Element} o */
export const titreDe = o => String(lire(o, 'titre', '')) || K_.nouvelTitre;

/** @param {Element} o */
export const servis = o =>
  /** @type {string[]} */ (lire(o, 'sert', []))
    .map(i => coffre.trouver(i))
    .filter(x => x && !lire(x, 'supprime', false))
    .map(x => /** @type {Element} */ (x));

/** Le nom d'un groupe, avec ses années. @param {K.Horizon} g */
export const nomGroupe = g => (g === 'annees' ? K_.annees(dureesCap().de, dureesCap().a) : K_.horizons[g]);

/** L'athlète confirme : l'objectif est atteint, une fois pour toutes (Rouvrir dans le ⋯). @param {Element} o */
export async function confirmerAtteint(o) {
  await changer(coffre.trouver(o.id) ?? o, { atteintLe: Date.now() });
}

// ---- La fiche d'une saison (W19) ----
/** « 26-27 » (1.13, R58), ou « 2027 » quand elle suit l'année civile. @param {number} nom */
export const nomSaison = nom => (moisSaison() === 1 ? String(nom) : `${String(nom - 1).slice(-2)}-${String(nom).slice(-2)}`);

/** Les objectifs datés d'une saison, dans l'ordre. @param {{debut: number, fin: number}} s */
export const objectifsDeSaison = s =>
  mesObjectifs()
    .filter(o => {
      const e = Number(lire(o, 'echeance', 0));
      return e >= s.debut && e < s.fin && !lire(o, 'abandonne', false);
    })
    .sort((a, b) => Number(lire(a, 'echeance', 0)) - Number(lire(b, 'echeance', 0)));

/**
 * Le but d'une saison : son dernier objectif daté rangé dans « Cette saison » (ou le dernier daté).
 * @param {{debut: number, fin: number}} s
 */
export const butDeSaison = s => {
  const l = objectifsDeSaison(s);
  return l.filter(o => groupeDe(o) === 'saison').at(-1) ?? l.at(-1);
};

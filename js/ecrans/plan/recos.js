// Les recommandations à l'écran (Gᴿ 1.5, Q425 à Q427, toile page 29, Rec1 à Rec4) : « À surveiller » dans Moi avec deux
// propositions au plus, « Appliquer… » qui ouvre la séance déjà remplie, le journal, et le point du lundi dans Plan.
// Rien ne change dans le plan avant « Enregistrer ».

import { plusJours, prochainLundi } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
import { boussole } from '../commun/conseil.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesCycles, mesRecos, signaux } from '../commun/mesdonnees.js';
import { ligneSignal, raisons } from '../corps/signal.js';
import { ecrans } from '../registre.js';
import { filRougeDe, noter, phrases, propositions } from './recoscommun.js';

/** @typedef {import('../../noyau/surveiller.js').Signal} Signal */
/** @typedef {import('../../noyau/recos.js').Reco} Reco */

const X = T.recos;

/**
 * Ouvrir l'écran déjà rempli ; « appliquée » s'écrit seulement quand on enregistre.
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {Reco} r
 */
export function appliquer(racine, retour, r) {
  const t = phrases(r),
    apres = async () => {
      await noter(r, t, 'appliquee');
    };
  if (r.code === 'retard' && r.objectif) {
    ecrans.editeurObjectif(racine, retour, r.objectif, { echeance: plusJours(Date.now(), 42), apres });
    return;
  }
  if (r.code === 'temps' && r.cycle) {
    ecrans.assistant(racine, retour, { cycle: r.cycle, etape: 2, apres, regler: b => alleger(b, r.n ?? 1) });
    return;
  }
  // sans cycle à venir, le nouveau commence quand le dernier finit
  const apresLeDernier = (/** @type {import('../../noyau/plan.js').Brouillon} */ b) => {
    if (!r.cycle)
      b.debut = Math.max(
        prochainLundi(),
        ...mesCycles()
          .filter(c => PL.genreCycle(c) !== 'passe')
          .map(PL.finCycle)
      );
  };
  if (r.code === 'filrouge') {
    ecrans.assistant(racine, retour, {
      cycle: r.cycle,
      etape: 1,
      apres,
      regler: b => {
        apresLeDernier(b);
        b.filRouge = [b.filRouge.trim(), filRougeDe(r)].filter(Boolean).join(' · ');
      }
    });
    return;
  }
  if (r.code === 'negligee' && r.discipline) {
    const d = r.discipline;
    ecrans.assistant(racine, retour, {
      cycle: r.cycle,
      etape: 2,
      apres,
      regler: b => {
        apresLeDernier(b);
        const j = [0, 2, 4, 1, 3, 5, 6].find(k => !(b.jours[String(k)] ?? []).length);
        if (j !== undefined) b.jours[String(j)] = [d];
        if (r.objectif && !b.objectifs.includes(r.objectif.id)) b.objectifs.push(r.objectif.id);
      }
    });
    return;
  }
  ecrans.ecranAppliquer(racine, retour, r);
}

/**
 * Garder n séances par semaine : on retire d'abord là où il y en a deux le même jour, puis la fin de la semaine.
 * @param {import('../../noyau/plan.js').Brouillon} b
 * @param {number} n
 */
function alleger(b, n) {
  while (PL.seancesParSemaine(b.jours) > n) {
    const j = [6, 5, 4, 3, 2, 1, 0]
      .map(String)
      .filter(k => (b.jours[k] ?? []).length)
      .sort((x, y) => (b.jours[y] ?? []).length - (b.jours[x] ?? []).length)[0];
    if (j === undefined) return;
    b.jours[j] = b.jours[j].slice(0, -1);
  }
}

/** La seconde proposition, si on l'a dépliée ; gardé tant que l'app tourne. */
let depliee = '';

/** Pourquoi : le constat, la règle, et ce que l'app n'est pas. @param {Reco} r */
const pourquoi = r =>
  panneau(X.pourquoi, () => [
    h('p', { style: 'margin:0;font-weight:700;line-height:1.45' }, phrases(r).fait),
    ...(r.signal ? raisons(r.signal).map(x => h('p', { style: 'margin:0;line-height:1.5' }, x)) : []),
    h('p', { style: 'margin:0;line-height:1.5' }, X.regles[r.code]),
    h('p.petit', { style: 'margin:0' }, X.conventions)
  ]);

/**
 * Ce qui parle du corps se lit dans Profil › Corps ; ce qui parle de l'entraînement, dans Progrès, « À travailler » (1.12).
 * @typedef {'corps'|'entrainement'} Cote
 */

/** @type {{signal: (s: Signal) => boolean, reco: (r: Reco) => boolean}} */
const DU_CORPS = {
  signal: s => ['douleur', 'etat', 'charge'].includes(s.sujet) || s.code === 'reprise',
  reco: r => ['alleger', 'reprise'].includes(r.code)
};

/** D'un côté : les douleurs, les propositions, puis les constats qui n'ont pas de proposition. @param {Cote} cote */
function choses(cote) {
  const l = signaux().filter(s => DU_CORPS.signal(s) === (cote === 'corps')),
    { l: toutes, reste } = propositions(),
    props = toutes.filter(r => DU_CORPS.reco(r) === (cote === 'corps')),
    dits = props.some(r => r.code === 'alleger'),
    reprise = props.some(r => r.code === 'reprise');
  return {
    douleurs: l.filter(s => s.sujet === 'douleur'),
    props,
    constats: l.filter(
      s => s.sujet !== 'douleur' && !(dits && (s.sujet === 'etat' || s.code === 'hausse')) && !(reprise && s.code === 'reprise')
    ),
    reste
  };
}

/** Combien de choses, d'un côté : une par douleur, proposition ou constat. @param {Cote} cote */
export function combienDe(cote) {
  const c = choses(cote);
  return c.douleurs.length + c.props.length + c.constats.length;
}

/** De quoi elles parlent, en mots simples, deux au plus ; jamais la partie du corps. @param {Cote} cote */
export function sujetsDe(cote) {
  const c = choses(cote),
    mots = /** @type {Record<string, string>} */ (X.sujets),
    uns = [
      ...new Set([
        ...c.douleurs.map(() => mots.douleur),
        ...c.props.map(r => mots[r.code] ?? mots.autre),
        ...c.constats.map(s => mots[s.sujet] ?? mots.autre)
      ])
    ];
  return uns.slice(0, 2).join(', ') + (uns.length > 2 ? '…' : '');
}

/**
 * Une proposition ; la première est ouverte, la seconde tient en une ligne à toucher (1.5.1, N5).
 * @param {HTMLElement} racine
 * @param {() => void} revenir
 * @param {Reco} r
 * @param {number} i
 */
function uneProposition(racine, revenir, r, i) {
  const t = phrases(r),
    mot = r.signal
      ? pastilleMot(r.signal.niveau)
      : h(
          'span.titre-conseil',
          boussole(),
          h('b', DU_CORPS.reco(r) ? X.conseilDe(/** @type {Record<string, string>} */ (X.sujets)[r.code] ?? X.sujets.autre) : X.proposition)
        );
  if (i > 0 && depliee !== r.cle)
    return h(
      `button.reco-fermee${r.signal ? '' : '.conseil'}`,
      {
        'data-reco': r.code,
        on: {
          click: () => {
            depliee = r.cle;
            revenir();
          }
        }
      },
      mot,
      h('b', t.titre),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  const repousser = async () => {
    await noter(r, t, 'repoussee');
    message(X.repousseeOk);
    revenir();
  };
  return h(
    `div.une-reco${r.signal ? '' : '.conseil'}`,
    { 'data-reco': r.code },
    h('span.tete-reco', mot, h('button.btn.petit-btn.pourquoi-reco', { on: { click: () => pourquoi(r) } }, `${X.pourquoi} ⓘ`)),
    h('span', t.fait),
    h('div.bloc-reco', h('b', t.titre), h('span.petit', t.sous)),
    h(
      'div.rangee.deux',
      h('button.btn', { on: { click: repousser } }, X.pasMaintenant),
      h('button.btn.principal', { on: { click: () => appliquer(racine, revenir, r) } }, X.appliquer)
    )
  );
}

/**
 * « À surveiller », en tête de Profil › Corps (Rec1) : les douleurs d'abord, avec un message seulement ; puis les propositions, chacune
 * avec son constat ; puis les constats qui n'ont pas de proposition.
 * @param {HTMLElement} racine @param {() => void} revenir @param {(s: Signal) => void} ouvrir
 */
export function carteSurveiller(racine, revenir, ouvrir) {
  const c = choses('corps'),
    S = T.surveiller;
  if (!combienDe('corps')) return h('section.carte.rien-a-surveiller', { 'data-nom': 'surveiller' }, h('span', '✓ ', S.rien));
  return h(
    'section.carte',
    { 'data-nom': 'surveiller', style: 'gap:2px' },
    h('h2', S.titre),
    ...c.douleurs.map(s => ligneSignal(s, ouvrir)),
    ...c.props.map((r, i) => uneProposition(racine, revenir, r, i)),
    ...c.constats.map(s => ligneSignal(s, ouvrir))
  );
}

/**
 * Les conseils d'entraînement et le journal des recommandations, à la suite de « À travailler » (1.12) ; null : rien à dire.
 * @param {HTMLElement} racine @param {() => void} revenir
 */
export function conseilsEntrainement(racine, revenir) {
  const c = choses('entrainement'),
    journal = mesRecos().filter(e => ['appliquee', 'repoussee'].includes(String(lire(e, 'choix', '')))),
    n = (/** @type {string} */ k) => journal.filter(e => String(lire(e, 'choix', '')) === k).length;
  if (!c.props.length && !c.constats.length && !c.reste && !journal.length) return null;
  return h(
    'div.conseils-travailler',
    { 'data-nom': 'conseils' },
    ...c.props.map((r, i) => uneProposition(racine, revenir, r, i)),
    ...c.constats.map(s => ligneSignal(s, () => {})),
    c.reste > 0 && h('div.ligne-reste', h('b', X.autres(c.reste)), h('span.petit', c.reste > 1 ? X.autresAide : X.autreAide)),
    (c.reste > 0 || journal.length > 0) &&
      h(
        'button.ligne-signe',
        { 'data-nom': 'journal-recos', on: { click: () => ecrans.ecranJournal(racine, revenir) } },
        h('span.lib', h('b', X.journal), h('span.petit', X.compte(n('appliquee'), n('repoussee')))),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
  );
}

// Les recommandations à l'écran (Gᴿ 1.5, Q425 à Q427, toile page 29, Rec1 à Rec4) : « À surveiller » dans Moi avec deux
// propositions au plus, « Appliquer… » qui ouvre la séance déjà remplie, le journal, et le point du lundi dans Plan.
// Rien ne change dans le plan avant « Enregistrer ».

import { plusJours, prochainLundi } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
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

/** Combien de choses sont à surveiller : une par douleur, proposition ou constat. */
export function nASurveiller() {
  const l = signaux(),
    { l: props } = propositions(),
    dits = props.some(r => r.code === 'alleger'),
    reprise = props.some(r => r.code === 'reprise');
  return (
    l.filter(s => s.sujet === 'douleur').length +
    props.length +
    l.filter(s => s.sujet !== 'douleur' && !(dits && (s.sujet === 'etat' || s.code === 'hausse')) && !(reprise && s.code === 'reprise'))
      .length
  );
}

/**
 * « À surveiller », en tête de Data › Corps (Rec1) : les douleurs d'abord, avec un message seulement ; puis deux propositions au
 * plus, chacune avec son constat ; puis les constats qui n'ont pas de proposition.
 * @param {HTMLElement} racine @param {() => void} revenir @param {(s: Signal) => void} ouvrir
 * @returns {Array<HTMLElement|false>}
 */
export function carteSurveiller(racine, revenir, ouvrir) {
  const l = signaux(),
    { l: props, reste } = propositions(),
    S = T.surveiller;
  const dits = props.some(r => r.code === 'alleger'),
    reprise = props.some(r => r.code === 'reprise');
  const autres = l.filter(
    s => s.sujet !== 'douleur' && !(dits && (s.sujet === 'etat' || s.code === 'hausse')) && !(reprise && s.code === 'reprise')
  );
  const journal = mesRecos().filter(e => ['appliquee', 'repoussee'].includes(String(lire(e, 'choix', ''))));
  const n = (/** @type {string} */ c) => journal.filter(e => String(lire(e, 'choix', '')) === c).length;
  const repousser = async (/** @type {Reco} */ r) => {
    await noter(r, phrases(r), 'repoussee');
    message(X.repousseeOk);
    revenir();
  };
  const corps =
    !l.length && !props.length
      ? h('section.carte.rien-a-surveiller', { 'data-nom': 'surveiller' }, h('span', '✓ ', S.rien))
      : h(
          'section.carte',
          { 'data-nom': 'surveiller', style: 'gap:2px' },
          h('h2', S.titre),
          ...l.filter(s => s.sujet === 'douleur').map(s => ligneSignal(s, ouvrir)),
          // 1.5.1 (N5) : la première proposition ouverte, la seconde en une ligne à toucher
          ...props.map((r, i) => {
            const t = phrases(r);
            if (i > 0 && depliee !== r.cle)
              return h(
                'button.reco-fermee',
                {
                  'data-reco': r.code,
                  on: {
                    click: () => {
                      depliee = r.cle;
                      revenir();
                    }
                  }
                },
                r.signal ? pastilleMot(r.signal.niveau) : h('span.mot.prop', X.proposition),
                h('b', t.titre),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              );
            return h(
              'div.une-reco',
              { 'data-reco': r.code },
              h(
                'span.tete-reco',
                r.signal ? pastilleMot(r.signal.niveau) : h('span.mot.prop', X.proposition),
                h('button.btn.petit-btn.pourquoi-reco', { on: { click: () => pourquoi(r) } }, `${X.pourquoi} ⓘ`)
              ),
              h('span', t.fait),
              h('div.bloc-reco', h('b', t.titre), h('span.petit', t.sous)),
              h(
                'div.rangee.deux',
                h('button.btn', { on: { click: () => repousser(r) } }, X.pasMaintenant),
                h('button.btn.principal', { on: { click: () => appliquer(racine, revenir, r) } }, X.appliquer)
              )
            );
          }),
          ...autres.map(s => ligneSignal(s, ouvrir))
        );
  // 1.11 (RS25) : ce qui attend et le journal sont dans la même carte
  corps.append(
    ...[
      reste > 0 && h('div.ligne-reste', h('b', X.autres(reste)), h('span.petit', reste > 1 ? X.autresAide : X.autreAide)),
      (reste > 0 || journal.length > 0) &&
        h(
          'button.ligne-signe',
          { 'data-nom': 'journal-recos', on: { click: () => ecrans.ecranJournal(racine, revenir) } },
          h('span.lib', h('b', X.journal), h('span.petit', X.compte(n('appliquee'), n('repoussee')))),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
    ].filter(x => x instanceof Node)
  );
  return [corps];
}

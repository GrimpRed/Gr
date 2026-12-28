// Une alerte en mots : ce qui se passe, pourquoi, et la ligne qui la montre. Les règles sont dans noyau/surveiller.js.

import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { affiche } from '../commun/mesdonnees.js';
import { zoneCote } from './jourcommun.js';

/** @typedef {import('../../noyau/surveiller.js').Signal} Signal */

const V = T.surveiller;

/** Zone et côté d'un élément (douleur ou épisode). */
export const lieu = zoneCote;

/** Le conseil qui suit un constat : seulement si les recommandations sont allumées (1.5, Q432.5). */
export const conseilDe = () => (affiche('recos') ? ` ${V.alleger}` : '');

/** La phrase d'un signal. @param {Signal} s @param {boolean} [conseil] avec le conseil */
export function phraseSignal(s, conseil = true) {
  const suite = conseil ? conseilDe() : '';
  if (s.sujet === 'douleur' && s.douleur)
    return `${V.douleur(lieu(s.douleur), `${V.codesDouleur[/** @type {'forte'} */ (s.code)]}, ${s.n}/10, ${V.depuisJours(s.jours ?? 0)}`)}${s.niveau === 'important' ? ` ${V.examiner}` : ''}`;
  if (s.sujet === 'etat') {
    const p = s.codes.map(c => V.codesEtat[/** @type {'forme'} */ (c)]).join(', ');
    return `${p[0].toUpperCase()}${p.slice(1)}.${suite}`;
  }
  return s.code === 'reprise' ? V.reprise(s.jours ?? 0) : `${V.hausse(s.pct ?? 0)}.${s.croise ? suite : ''}`;
}

/** Un signal en deux mots (ligne « n à régler »). @param {Signal} s */
export const titreSignal = s => (s.sujet === 'douleur' && s.douleur ? lieu(s.douleur) : s.sujet === 'etat' ? V.fatigue : V.charge);

/** @param {Signal} s */
export const raisons = s =>
  s.sujet === 'douleur'
    ? s.codes.map(c => V.raisonsDouleur[/** @type {'forte'} */ (c)])
    : s.sujet === 'etat'
      ? [V.raisonEtat]
      : [s.code === 'reprise' ? V.raisonReprise : V.raisonHausse];

/**
 * Un constat de « À surveiller » : son mot, sa phrase, et pourquoi.
 * @param {Signal} s
 * @param {(s: Signal) => void} ouvrir
 */
export const ligneSignal = (s, ouvrir) =>
  h(
    'div.ligne-signal',
    h('button.corps-signal', { on: { click: () => ouvrir(s) } }, pastilleMot(s.niveau), h('span', phraseSignal(s))),
    h(
      'button.info',
      {
        'aria-label': V.pourquoi,
        on: {
          click: () =>
            panneau(V.pourquoi, () => [
              h('p', { style: 'margin:0;font-weight:700;line-height:1.45' }, phraseSignal(s)),
              ...raisons(s).map(r => h('p', { style: 'margin:0;line-height:1.5' }, r)),
              h('p.petit', { style: 'margin:0' }, V.conventions)
            ])
        }
      },
      'ⓘ'
    )
  );

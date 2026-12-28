// Les conseils sur la semaine (Gᴿ 1.9, PR4) : une seule ligne discrète par semaine, comparée à l'habitude de l'athlète, à part de
// « à régler », qui garde ce qui attend une action. Les règles sont dans noyau/habitude.js.

import { date, jourMois, lundi, minuit, plusJours } from '../../noyau/dates.js';
import * as H from '../../noyau/habitude.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { affiche, mesPrevues, mesSeances, signaux } from '../commun/mesdonnees.js';
import { mesReglages, panneauReglages } from '../commun/reglerici.js';
import { changerAffiche } from '../corps/doigtscommun.js';
import { conseilDoigts, detail } from '../corps/doigtsdurs.js';
import { analyse } from '../data/analyse.js';
import { ligneAvantDate } from './rendezvous.js';

const X = T.conseils;

/** Les limites d'aujourd'hui : l'habitude, ou les limites fixes si elle n'est pas connue ou si quelque chose fait mal ou fatigue. */
export const limitesDuMoment = () =>
  H.limites(
    analyse().faits,
    mesReglages(),
    signaux().some(s => s.sujet === 'douleur' || s.sujet === 'etat')
  );

/**
 * Les séances d'une période : prévues encore à faire ou faites, et celles faites sans être prévues.
 * @param {number} de
 * @param {number} a
 */
function seancesEntre(de, a) {
  const seances = mesSeances(),
    dedans = PL.prevuesEntre(mesPrevues(), de, a).filter(p => !['sautee', 'passee', 'faite', 'en-cours'].includes(PL.statut(p, seances)));
  return [
    ...dedans.map(p => ({ jour: Number(lire(p, 'jour', 0)), activite: String(lire(p, 'activite', '')) })),
    ...seances
      .filter(s => {
        const t = Number(lire(s, 'debut', 0));
        return t >= de && t < a;
      })
      .map(s => ({ jour: minuit(Number(lire(s, 'debut', 0))), activite: String(lire(s, 'activite', '')) }))
  ];
}

/**
 * Un conseil en une phrase.
 * @param {ReturnType<typeof H.conseilsSemaines>[number]} c
 * @param {H.Limites} lim
 */
export function phraseConseil(c, lim) {
  const h_ = lim.habitude;
  if (c.code === 'semaine') return X.semaine(c.n, h_ ? h_.seances : 0, lim.semaine);
  if (c.code === 'jour') return X.jour(c.n, date(c.jours[0], { weekday: 'long' }));
  return X.suite(c.n, date(c.jours[0], { weekday: 'long' }), date(c.jours[1], { weekday: 'long' }), h_ ? h_.suite : 0);
}

/**
 * Les lignes de Plan : cette semaine et la suivante.
 * @param {() => void} apres
 * @returns {HTMLElement[]}
 */
export function lignesConseils(apres) {
  if (!affiche('conseils')) return [];
  const l0 = lundi(Date.now()),
    l1 = plusJours(l0, 7),
    lim = limitesDuMoment();
  // une semaine d'avance dans les données, pour voir une suite de jours qui a commencé plus tôt
  const l = H.conseilsSemaines(seancesEntre(plusJours(l0, -14), plusJours(l0, 14)), lim, [l0, l1]);
  // 1.9 (PR11) : une ligne par semaine, jamais deux ; les doigts parlent si rien d'autre n'est à dire
  const dg = l.some(c => c.lundi === l0) ? null : conseilDoigts();
  const av = ligneAvantDate(apres);
  return [
    ...(av ? [av] : []),
    ...(dg
      ? [
          h(
            'button.ligne-conseil',
            { 'data-nom': 'conseil', 'data-conseil': 'doigts', on: { click: () => detail(apres) } },
            h('span.lib', h('b', X.cetteSemaine), ' ', dg.texte),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        ]
      : []),
    ...l.map(c =>
      h(
        'button.ligne-conseil',
        { 'data-nom': 'conseil', 'data-conseil': c.code, on: { click: () => expliquer(c, lim, apres) } },
        h('span.lib', h('b', c.lundi === l0 ? X.cetteSemaine : X.semaineDu(jourMois(c.lundi))), ' ', phraseConseil(c, lim)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    )
  ];
}

/**
 * @param {ReturnType<typeof H.conseilsSemaines>[number]} c
 * @param {H.Limites} lim
 * @param {() => void} apres
 */
function expliquer(c, lim, apres) {
  const r = mesReglages();
  panneau(X.titre, fermer => [
    h('p', { style: 'margin:0;line-height:1.5' }, h('b', phraseConseil(c, lim))),
    h('p', { style: 'margin:0;line-height:1.5' }, lim.habitude ? X.habitude(r.habSemaines, lim.habitude) : X.fixe(r.habSemaines)),
    h('p.petit', { style: 'margin:0;line-height:1.45' }, X.aide),
    h(
      'button.btn',
      {
        'data-nom': 'regler-conseils',
        on: {
          click: () => {
            fermer();
            reglerConseils(apres);
          }
        }
      },
      X.regler
    ),
    h(
      'button.btn',
      {
        'data-nom': 'eteindre-conseils',
        on: {
          click: async () => {
            fermer();
            await changerAffiche({ conseils: false });
            apres();
            message(X.eteint);
          }
        }
      },
      X.eteindre
    )
  ]);
}

/** @param {() => void} apres */
export const reglerConseils = apres =>
  panneauReglages(X.regler, X.reglerAide, ['habSemaines', 'habPct', 'habPlus', 'habSuite', 'fixeSemaine', 'fixeSuite'], apres);

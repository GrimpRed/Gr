// Le point de la semaine, du lundi au mercredi.

import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { majuscule, nomPhase, sourceDe, titrePrevue } from '../commun/activite.js';
import { h, message, panneau } from '../commun/dom.js';
import { affiche, nomAct } from '../commun/mesdonnees.js';
import { phraseSignal } from '../corps/signal.js';
import { un } from '../data/analyse.js';
import { jourDe, lundiDuMoment, nomJour } from './recoscommun.js';

const X = T.recos;

/**
 * Le point du lundi, en tête de Plan › Semaine (Rec4).
 * @param {HTMLElement} _racine
 * @param {() => void} revenir
 * @returns {HTMLElement|null}
 */
export function carteLundi(_racine, revenir) {
  const x = lundiDuMoment(),
    L = X.lundi;
  if (!x) return null;
  const a = affiche('recos') ? x.alleger : null,
    titre = a ? L.alleger(a.n - 1, a.n) : L.titre,
    raison = a ? phraseSignal(a.signal, false) : '';
  const repondre = async (/** @type {'appliquee'|'repoussee'|'vue'} */ choix) => {
    await ajouter('reco', { date: Date.now(), code: 'lundi', cle: x.cle, titre, raison, choix, gravite: a?.gravite ?? 0, rouverte: false });
  };
  const choisir = () =>
    a &&
    panneau(L.laquelle, fermer => [
      h('p.petit', { style: 'margin:0' }, L.laquelleAide),
      h(
        'div.lignes',
        ...a.reste.map(p => {
          const s = sourceDe(p);
          return h(
            'button.ligne',
            {
              on: {
                click: async () => {
                  await changer(coffre.trouver(p.id) ?? p, { sautee: true, raisonSaut: PL.ALLEGE });
                  await repondre('appliquee');
                  fermer();
                  message(L.retiree);
                  revenir();
                }
              }
            },
            h(
              'span.lib',
              `${majuscule(nomJour(jourDe(p)))} · ${titrePrevue(p)}`,
              h('span.petit', [nomAct(String(lire(p, 'activite', ''))), s.coach ? X.parlezEn(s.nom) : ''].filter(Boolean).join(' · '))
            ),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          );
        })
      )
    ]);
  const boite = (/** @type {string} */ t, /** @type {string} */ v) => h('span', h('span.petit', t), h('b', v));
  const plus = x.faites - x.faitesPrevues;
  const corps = (/** @type {() => void} */ fermer) => [
    h(
      'div.ligne-titre-carte',
      h('b', a ? L.titre : ''),
      x.semaines > 0 && x.semaine > 0 && h('span.mot.prop', L.badge(x.semaine, x.semaine + 1, x.semaines))
    ),
    h('span.petit', L.passee(x.phase ? nomPhase(x.phase) : '')),
    h(
      'div.trois-faits',
      boite(L.seances, x.sur ? L.sur(x.faitesPrevues, x.sur) : String(x.faites)),
      boite(L.effort, x.effort ? un(x.effort) : '—'),
      boite(L.forme, x.forme ? T.jour.formes[/** @type {'1'} */ (String(x.forme))].toLowerCase() : '—')
    ),
    h(
      'span',
      [L.douleurs(x.douleurs), x.sautees.length ? L.sautees(x.sautees) : '', x.sur && plus > 0 ? L.enPlus(plus) : '']
        .filter(Boolean)
        .join(' ')
    ),
    a && h('div.bloc-reco', h('b', titre), h('span.petit', `${raison} ${L.rattrape}`)),
    a
      ? h(
          'div.rangee.deux',
          h(
            'button.btn',
            {
              on: {
                click: async () => {
                  await repondre('repoussee');
                  revenir();
                }
              }
            },
            L.garder
          ),
          h('button.btn.contour', { on: { click: choisir } }, L.choisir)
        )
      : h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                fermer();
                await repondre('vue');
                revenir();
              }
            }
          },
          L.vu
        )
  ];
  if (a) return h('section.carte', { 'data-nom': 'lundi', style: 'gap:8px' }, ...corps(() => {}));
  // 1.5.1 (N4) : rien à proposer, une ligne suffit ; un toucher ouvre le détail
  const bien = x.sur > 0 && x.faitesPrevues / x.sur >= 2 / 3;
  return h(
    'button.carte-lien.ligne-point',
    { 'data-nom': 'lundi', on: { click: () => panneau(L.titre, corps) } },
    h(
      'span.corps',
      h('b', L.titre),
      h(
        'span.petit',
        [
          x.sur ? L.seancesSur(x.faitesPrevues, x.sur) : L.nSeances(x.faites),
          x.effort ? L.effortDe(un(x.effort)) : '',
          x.forme ? T.jour.formes[/** @type {'1'} */ (String(x.forme))].toLowerCase() : ''
        ]
          .filter(Boolean)
          .join(' · ')
      )
    ),
    x.sur > 0 && h('span.mot', { class: bien ? 'hausse' : 'gris' }, bien ? L.bienSuivi : L.enPartie),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
}

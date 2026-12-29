// Outils › Réglages › « Ce que j'affiche » (Gᴿ 1.5, Q428, toile page 29, Aff1) : éteindre ce dont on ne se sert pas.
// Rien n'est effacé : les données restent, et tout revient en rallumant.

import { DEPART, toutRallumer } from '../../noyau/affichage.js';
import { T } from '../../textes.js';
import { afficher, h, message } from '../commun/dom.js';
import { ceQueJaffiche, mesActivites, mesTests } from '../commun/mesdonnees.js';
import { allumerDoigts, changerAffiche } from '../corps/doigtscommun.js';
import { OPTIONS, optionsJour, panneauOptions } from '../corps/optionsjour.js';
import { ecrans } from '../registre.js';

const A = T.affiche;

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranAffiche(racine, retour) {
  const ici = () => ecranAffiche(racine, retour),
    v = ceQueJaffiche(),
    acts = mesActivites(),
    tests = mesTests(),
    opts = optionsJour();
  /** @param {import('../../noyau/affichage.js').Partie} k */
  const inter = k =>
    h(
      'button.ligne',
      {
        role: 'switch',
        'aria-checked': String(v[k]),
        'data-partie': k,
        disabled: k === 'grandesVoies' && !v.falaise,
        on: {
          click: async () => {
            if (k === 'doigts' && !v.doigts) {
              allumerDoigts(ici);
              return;
            }
            await changerAffiche({ [k]: !v[k], ...(k === 'falaise' && !v.falaise ? { grandesVoies: true } : {}) });
            ici();
          }
        }
      },
      h('span.lib', A.parties[k][0], h('span.petit', A.parties[k][1])),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    );
  const lien = (/** @type {string} */ lib, /** @type {string} */ sous, /** @type {() => void} */ f) =>
    h('button.ligne', { on: { click: f } }, h('span.lib', lib, h('span.petit', sous)), h('span.fleche', { 'aria-hidden': 'true' }, '›'));
  const groupe = (/** @type {string} */ t, /** @type {any[]} */ ...l) =>
    h('section.carte.carte-reglages', h('h2', t), h('div.lignes.lignes-plates', ...l));
  const J = T.jour.opts,
    noms = OPTIONS.filter(k => opts.includes(k))
      .map(k => J[k][0].toLowerCase())
      .join(', ');
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'affiche' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', A.titre))),
      h(
        'div.contenu',
        groupe(
          A.groupes.pratique,
          inter('falaise'),
          inter('grandesVoies'),
          inter('competition'),
          lien(T.activites.titre, A.activites(acts.filter(a => !a.masquee).length, acts.filter(a => a.masquee).length), () =>
            ecrans.ecranActivites(racine, ici)
          )
        ),
        groupe(
          A.groupes.note,
          inter('journal'),
          lien(A.testsLigne, A.tests(tests.filter(t => t.actif).length, tests.length), () => ecrans.ecranBatterie(racine, ici)),
          lien(A.monJour, noms || T.outils.monJourSous, () => panneauOptions(ici)),
          inter('doigts'),
          inter('sante')
        ),
        groupe(A.groupes.explique, inter('conseils'), inter('recos'), inter('lundi'), inter('stats'), inter('coachs')),
        h('section.carte.creuse', { style: 'gap:4px' }, h('h2', A.toujours), h('span.petit', A.toujoursAide)),
        /** @type {Array<keyof typeof DEPART>} */ (Object.keys(DEPART)).some(k => k !== 'doigts' && !v[k]) &&
          h(
            'button.btn.contour',
            {
              'data-nom': 'tout-rallumer',
              on: {
                click: async () => {
                  await changerAffiche(toutRallumer(v));
                  message(A.rallume);
                  ici();
                }
              }
            },
            A.toutRallumer
          )
      )
    )
  );
}

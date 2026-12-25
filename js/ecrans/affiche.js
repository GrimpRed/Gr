// Outils › Réglages › « Ce que j'affiche » (Gᴿ 1.5, Q428, toile page 29, Aff1) : éteindre ce dont on ne se sert pas.
// Rien n'est effacé : les données restent, et tout revient en rallumant.

import { h, afficher, message } from './dom.js';
import { T } from '../textes.js';
import { DEPART, toutRallumer } from '../noyau/affichage.js';
import { ceQueJaffiche, mesActivites, mesTests } from './plancommun.js';
import { allumerDoigts, changerAffiche } from './doigts.js';
import { ecranActivites } from './activites.js';
import { ecranBatterie } from './capacites.js';
import { OPTIONS, optionsJour, panneauOptions } from './monjour.js';

const A = T.affiche;
/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranAffiche(racine, retour) {
  const ici = () => ecranAffiche(racine, retour), v = ceQueJaffiche(), acts = mesActivites(), tests = mesTests(), opts = optionsJour();
  /** @param {import('../noyau/affichage.js').Partie} k */
  const inter = (k) => h('button.ligne', { role: 'switch', 'aria-checked': String(v[k]), 'data-partie': k, disabled: k === 'grandesVoies' && !v.falaise, on: { click: async () => { if (k === 'doigts' && !v.doigts) { allumerDoigts(ici); return; } await changerAffiche({ [k]: !v[k], ...(k === 'falaise' && !v.falaise ? { grandesVoies: true } : {}) }); ici(); } } },
    h('span.lib', A.parties[k][0], h('span.petit', A.parties[k][1])), h('span.interrupteur', { 'aria-hidden': 'true' }));
  const lien = (/** @type {string} */ lib, /** @type {string} */ sous, /** @type {() => void} */ f) => h('button.ligne', { on: { click: f } }, h('span.lib', lib, h('span.petit', sous)), h('span.val', '›'));
  const groupe = (/** @type {string} */ t, /** @type {any[]} */ ...l) => h('div.groupe', h('span.titre', t), h('div.lignes', ...l));
  const J = T.jour.opts, noms = OPTIONS.filter(k => opts.includes(k)).map(k => J[k][0].toLowerCase()).join(', ');
  afficher(racine, h('section.ecran', { 'data-ecran': 'affiche' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', A.titre), h('span.sous-titre', A.sousTitre))),
    h('div.contenu', h('p', { style: 'margin:0;line-height:1.45' }, A.aide),
      groupe(A.groupes.pratique, inter('falaise'), inter('grandesVoies'), inter('competition'), lien(T.activites.titre, A.activites(acts.filter(a => !a.masquee).length, acts.filter(a => a.masquee).length), () => ecranActivites(racine, ici))),
      groupe(A.groupes.note, inter('journal'), lien(A.testsLigne, A.tests(tests.filter(t => t.actif).length, tests.length), () => ecranBatterie(racine, ici)), lien(A.monJour, noms || T.outils.monJourSous, () => panneauOptions(ici)), inter('doigts'), inter('sante')),
      groupe(A.groupes.explique, inter('recos'), inter('lundi'), inter('stats'), inter('coachs')),
      h('section.carte.creuse', { style: 'gap:4px' }, h('h2', A.toujours), h('span.petit', A.toujoursAide)),
      (/** @type {Array<keyof typeof DEPART>} */ (Object.keys(DEPART))).some(k => k !== 'doigts' && !v[k]) && h('button.btn.contour', { 'data-nom': 'tout-rallumer', on: { click: async () => { await changerAffiche(toutRallumer(v)); message(A.rallume); ici(); } } }, A.toutRallumer))));
}

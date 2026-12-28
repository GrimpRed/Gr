// Le journal des recommandations : appliquées, repoussées.

import { date, dateCourte } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as R from '../../noyau/recos.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { majuscule } from '../commun/activite.js';
import { afficher, h, message } from '../commun/dom.js';
import { affiche, mesRecos } from '../commun/mesdonnees.js';
import { donnees } from './recoscommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const X = T.recos;

/** Le filtre du journal, gardé tant que l'app tourne. */
let filtre = /** @type {'toutes'|'appliquee'|'repoussee'} */ ('toutes');

/** Le journal des recommandations (Rec3). @param {HTMLElement} racine @param {() => void} retour */
export function ecranJournal(racine, retour) {
  const ici = () => ecranJournal(racine, retour);
  const tout = mesRecos().filter(e => ['appliquee', 'repoussee'].includes(String(lire(e, 'choix', '')))),
    n = (/** @type {string} */ c) => tout.filter(e => String(lire(e, 'choix', '')) === c).length;
  const l = tout.filter(e => filtre === 'toutes' || String(lire(e, 'choix', '')) === filtre),
    rouvrables = affiche('recos') ? R.rouvrables(donnees(), mesRecos()) : new Set();
  /** @type {Map<string, Element[]>} */
  const mois = new Map();
  for (const e of l) {
    const m = majuscule(date(Number(lire(e, 'date', 0)), { month: 'long', year: 'numeric' }));
    mois.set(m, [...(mois.get(m) ?? []), e]);
  }
  const rouvrir = async (/** @type {Element} */ e) => {
    await changer(coffre.trouver(e.id) ?? e, { rouverte: true });
    message(X.rouverte);
    retour();
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'journal-recos' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', X.titre))),
      h(
        'div.contenu',
        h(
          'div.segments',
          { role: 'group', 'aria-label': X.journal },
          .../** @type {const} */ ([
            ['toutes', X.toutes(tout.length)],
            ['appliquee', X.appliquees(n('appliquee'))],
            ['repoussee', X.repoussees(n('repoussee'))]
          ]).map(([k, t]) =>
            h(
              'button',
              {
                'aria-pressed': String(filtre === k),
                on: {
                  click: () => {
                    filtre = k;
                    ici();
                  }
                }
              },
              t
            )
          )
        ),
        !l.length && h('p.aide', X.journalVide),
        ...[...mois].map(([m, es]) =>
          h(
            'section.carte',
            { style: 'gap:2px' },
            h('h2', m),
            ...es.map(e => {
              const oui = String(lire(e, 'choix', '')) === 'appliquee';
              return h(
                'div.entree-reco',
                h(
                  'span.tete-reco',
                  h('span.petit', dateCourte(Number(lire(e, 'date', 0)))),
                  h('span.mot', { class: oui ? 'hausse' : 'repoussee' }, oui ? X.appliquee : X.repoussee)
                ),
                h('b', String(lire(e, 'titre', ''))),
                h('span.petit', String(lire(e, 'raison', ''))),
                rouvrables.has(e.id) && h('button.btn.contour.moyen', { on: { click: () => rouvrir(e) } }, X.rouvrir)
              );
            })
          )
        ),
        h('p.petit', { style: 'margin:0' }, X.journalAide)
      )
    )
  );
}

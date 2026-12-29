// Le suivi des doigts (Gᴿ 1.5, Q430, Q432.7, toile page 29, Doi1 et Doi2) : noter ses suspensions, et voir les secondes
// par semaine, à part de la charge. Éteint au départ ; un avertissement s'affiche avant de l'allumer.

import { date, dateCourte, JOUR } from '../../noyau/dates.js';
import * as N from '../../noyau/doigts.js';
import { lire } from '../../noyau/modele.js';
import { suites } from '../../noyau/surveiller.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesDouleurs, mesSuspensions, touteLaCarriere } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { changerAffiche, phraseSuspension } from './doigtscommun.js';

const D = T.doigts;

/** Les secondes par semaine (Doi2). @param {HTMLElement} racine @param {() => void} retour */
export function ecranDoigts(racine, retour) {
  const ici = () => ecranDoigts(racine, retour);
  touteLaCarriere('[data-ecran="doigts"]', ici);
  const l = mesSuspensions(),
    e = N.etatDoigts(l),
    sem = N.semaines(l),
    max = Math.max(1, ...sem.map(x => x.s)),
    jours = N.parJour(l).slice(0, 12);
  const maux = suites(mesDouleurs())
    .filter(s => s.zone === 'doigts')
    .flatMap(s => s.notes)
    .filter(d => Number(lire(d, 'heure', 0)) > Date.now() - 56 * JOUR && Number(lire(d, 'intensite', 0)) > 0).length;
  const ouvrir = (/** @type {ReturnType<typeof N.parJour>[number]} */ j) =>
    panneau(date(j.jour, { weekday: 'long', day: 'numeric', month: 'long' }), fermer => [
      h(
        'div.lignes',
        ...j.notes.map(x =>
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  ecrans.ecranNoterDoigts(racine, ici, { existante: x, seance: coffre.trouver(String(lire(x, 'seance', ''))) });
                }
              }
            },
            h('span.lib', phraseSuspension(x)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'doigts' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', D.titre)),
        h(
          'button.icone',
          { 'aria-label': D.noter, 'data-nom': 'noter-doigts', on: { click: () => ecrans.ecranNoterDoigts(racine, ici) } },
          '+'
        )
      ),
      h(
        'div.contenu',
        h(
          'section.carte',
          { 'data-nom': 'doigts-semaine', style: 'gap:4px' },
          h('div.ligne-titre-carte', h('b', D.cetteSemaine), pastilleMot(e.mot)),
          h('b.grand-chiffre', D.s(e.s)),
          h('span', `${e.jours ? D.enSeances(e.jours) : D.rien}${e.pct !== null && e.s ? D.compare(e.pct) : ''}`),
          h('span.petit', e.enCours ? D.enCours : e.pct === null ? D.tropTot : D.seuil)
        ),
        l.length > 0 &&
          h(
            'section.carte',
            { style: 'gap:8px' },
            h('h2', D.parSemaine),
            h(
              'div.barres-doigts',
              { role: 'img', 'aria-label': D.aria(sem.map(x => `${D.semaineN(x.num)} : ${x.s}`).join(', ')) },
              ...sem.map((x, i) =>
                h(
                  'span',
                  { class: i === sem.length - 1 ? 'cette' : '' },
                  h('b', String(x.s)),
                  h('i', { style: `height:${Math.max(2, Math.round((x.s / max) * 84))}px` }),
                  h('span.petit', D.semaineN(x.num))
                )
              )
            ),
            h('span.petit', D.legende)
          ),
        h(
          'div.lignes',
          ...jours.map(j =>
            h(
              'button.ligne',
              { on: { click: () => ouvrir(j) } },
              h('span.lib', dateCourte(j.jour), h('span.petit', j.notes.map(phraseSuspension).join(D.puis))),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          ),
          !jours.length && h('div.ligne', h('span.lib', D.vide)),
          h(
            'button.ligne',
            { on: { click: () => ecrans.ecranSante(racine, ici) } },
            h('span.lib', D.douleurs, h('span.petit', maux ? D.nDouleurs(maux) : D.aucuneDouleur)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        ),
        h('section.carte.creuse', h('span.petit', D.aPart)),
        h(
          'button.btn',
          {
            'data-nom': 'eteindre-doigts',
            on: {
              click: async () => {
                await changerAffiche({ doigts: false });
                message(D.eteint);
                retour();
              }
            }
          },
          D.eteindre
        )
      )
    )
  );
}

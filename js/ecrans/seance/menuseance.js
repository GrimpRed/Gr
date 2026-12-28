// Le menu ⋯ d'une séance et la façon de ranger les blocs.

import { lire } from '../../noyau/modele.js';
import { avecSeance } from '../../noyau/retirer.js';
import { changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { classeSalle, disciplinesDe } from '../lieux/sallecommun.js';
import { arreterTic } from './bande.js';

/** @typedef {import('../../noyau/rangement.js').Rangement} Rangement */
/** @typedef {import('./seance.js').SeanceOuverte} SeanceOuverte */

const X = T.seance;

// Q71 : ✎ du panneau d'un bloc = le passage (repos après un sec, assurage de ce passage)
export const plus = (/** @type {SeanceOuverte} */ O) => {
  const dernier = O.ps[O.ps.length - 1];
  panneau(X.passageTitre, fermer => [
    dernier &&
      lire(dernier, 'resultat') === 'sec' &&
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px' },
        h('span.etiquette', X.nbRepos),
        h(
          'div.boites',
          { style: 'grid-template-columns:repeat(3,1fr)' },
          ...['1', '2', '3+'].map(n =>
            h(
              'button.boite',
              {
                'aria-pressed': String(lire(dernier, 'repos', '') === n),
                on: {
                  click: async () => {
                    await changer(dernier, { repos: n });
                    fermer();
                  }
                }
              },
              n
            )
          )
        )
      ),
    O.act === 'voie' &&
      dernier &&
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px' },
        h('span.etiquette', X.assuragePassage),
        h(
          'div.boites',
          { style: 'grid-template-columns:repeat(3,1fr)' },
          ...Object.entries(X.assurages).map(([k, lib]) =>
            h(
              'button.boite',
              {
                'aria-pressed': String(lire(dernier, 'assurage', '') === k),
                on: {
                  click: async () => {
                    await changer(dernier, { assurage: k });
                    fermer();
                  }
                }
              },
              lib
            )
          )
        )
      ),
    !dernier && h('p.aide', X.rienAPreciser)
  ]);
};

// Q71 : ⋯ du haut = la séance (assurage, salle, abandonner)
export const menuSeance = (/** @type {SeanceOuverte} */ O) =>
  panneau(X.laSeance, fermer => [
    h(
      'div.lignes',
      O.act === 'voie' &&
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneau(X.assurageSeance, f2 => [
                  h(
                    'div.boites',
                    { style: 'grid-template-columns:repeat(3,1fr)' },
                    ...Object.entries(X.assurages).map(([k, lib]) =>
                      h(
                        'button.boite',
                        {
                          'aria-pressed': String(lire(O.seance, 'assurage', '') === k),
                          on: {
                            click: async () => {
                              await changer(O.seance, { assurage: k });
                              f2();
                              O.ici({});
                            }
                          }
                        },
                        lib
                      )
                    )
                  )
                ]);
              }
            }
          },
          h('span.lib', X.changerAssurage),
          h('span.val', '›')
        ),
      O.grimpe &&
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                const salles = coffre.liste('salle').filter(x => disciplinesDe(x).includes(/** @type {any} */ (O.act)));
                panneau(X.salle, f2 => [
                  h(
                    'div.mini-salles.grille-salles',
                    ...salles.map(x =>
                      h(
                        'button.mini-salle',
                        {
                          class: classeSalle(x),
                          'aria-pressed': String(x.id === O.salle?.id),
                          on: {
                            click: async () => {
                              await changer(O.seance, { salle: x.id });
                              f2();
                              O.ici({});
                            }
                          }
                        },
                        h('b', String(lire(x, 'nom', '')))
                      )
                    )
                  )
                ]);
              }
            }
          },
          h('span.lib', X.changerDeSalle),
          h('span.val', '›')
        ),
      h(
        'button.ligne',
        {
          on: {
            click: () => {
              fermer();
              panneau(X.abandonner, f2 => [
                h('p', { style: 'margin:0;line-height:1.45' }, X.abandonnerAide),
                h(
                  'button.btn.danger',
                  {
                    on: {
                      click: async () => {
                        arreterTic();
                        await ensemble(async () => {
                          for (const e of avecSeance(O.seance, O.ps, coffre.liste('douleur'), [], coffre.liste('suspension')))
                            await changer(e, { supprime: true });
                        });
                        O.b.arreter();
                        f2();
                        O.nav.retour();
                      }
                    }
                  },
                  X.abandonnerOui
                )
              ]);
            }
          }
        },
        h('span.lib', { style: 'color:var(--echec-texte)' }, X.abandonner)
      )
    )
  ]);

/** N2 : le rangement n'est plus sur l'écran ; il se choisit dans un panneau et il est retenu. @param {SeanceOuverte} O */
export const ranger = O =>
  panneau(X.ranger, fermer => [
    h(
      'div.boites.choix-rangement',
      { role: 'group', 'aria-label': X.ranger },
      .../** @type {Rangement[]} */ (['secteur', 'ligne', 'couleur', 'niveau']).map(r =>
        h(
          'button.boite.boite-fin',
          {
            'aria-pressed': String(O.rangement === r),
            on: {
              click: () => {
                localStorage.setItem('gr-rangement', r);
                fermer();
                O.ici({});
              }
            }
          },
          h('b', X.rangements[r]),
          h('span.petit', X.rangementsAide[r])
        )
      )
    ),
    h('p.petit', { style: 'margin:0' }, X.rangerAide)
  ]);

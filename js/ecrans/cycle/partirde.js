// Partir d'une séance déjà écrite : une autre du cycle, une séance faite, un modèle.

import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { lettreAct, nomCycle } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { mesCycles, mesModeles, nomAct } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/plan.js').Gabarit} Gabarit */
/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */
/** @typedef {import('../../noyau/parties.js').Partie} Partie */

const X = T.parties;

/**
 * Un texte en parties : ses étapes deviennent des lignes de texte, rien n'est deviné.
 * @param {string[]} etapes
 * @returns {Partie[]}
 */
export const texteEnParties = etapes =>
  etapes.length
    ? [{ sorte: 'grimpe', minutes: 0, lignes: etapes.map(e => ({ type: 'texte', texte: e.slice(0, 200), unite: '', n: [] })) }]
    : [];

/**
 * Partir d'une séance qui existe (W20) : une copie.
 * @param {string} act
 * @param {Brouillon|undefined} b
 * @param {(() => Gabarit)|undefined} proposee
 * @param {(g: Gabarit) => void} fini
 */
export function partirDe(act, b, proposee, fini) {
  /** @typedef {{nom: string, sous: string, act: string, g: Gabarit}} Source */
  const deSeances = (/** @type {Record<string, Gabarit>} */ s, /** @type {string} */ sous) =>
    Object.entries(s).map(([k, g]) => ({
      nom: g.titre || nomAct(k.split('|')[2]),
      sous: [
        sous,
        g.parties?.length ? X.nParties(g.parties.length) : X.ecrite,
        k.startsWith(PL.TOUTES) ? '' : (T.cycle.phases[/** @type {'base'} */ (k.split('|')[0])] ?? '')
      ]
        .filter(Boolean)
        .join(' · '),
      act: k.split('|')[2],
      g
    }));
  const listes = /** @type {Record<string, Source[]>} */ ({
    cycle: b ? deSeances(b.seances, '') : [],
    passe: mesCycles()
      .slice()
      .reverse()
      .flatMap(c => deSeances(/** @type {Record<string, Gabarit>} */ (lire(c, 'seances', {})), nomCycle(c))),
    modele: mesModeles().flatMap(m =>
      deSeances(/** @type {Record<string, Gabarit>} */ (lire(m, 'seances', {})), String(lire(m, 'nom', '')))
    )
  });
  const choisir = (/** @type {string} */ titre, /** @type {Source[]} */ l) =>
    panneau(titre, fermer => [
      h(
        'div.lignes',
        ...[...l]
          .sort((x, y) => Number(y.act === act) - Number(x.act === act))
          .slice(0, 60)
          .map(s =>
            h(
              'button.ligne',
              {
                on: {
                  click: () => {
                    fermer();
                    fini(s.g);
                  }
                }
              },
              lettreAct(s.act),
              h('span.lib', s.nom, s.sous && h('span.petit', s.sous)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
      )
    ]);
  panneau(X.partirTitre, fermer => [
    h(
      'div.lignes',
      .../** @type {const} */ (['cycle', 'passe', 'modele'])
        .filter(k => listes[k].length)
        .map(k =>
          h(
            'button.ligne',
            {
              'data-source': k,
              on: {
                click: () => {
                  fermer();
                  choisir(X.sources[k][0], listes[k]);
                }
              }
            },
            h('span.lib', X.sources[k][0], h('span.petit', [...new Set(listes[k].map(s => s.nom))].slice(0, 3).join(', '))),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        ),
      proposee &&
        h(
          'button.ligne',
          {
            'data-source': 'app',
            on: {
              click: () => {
                fermer();
                fini(proposee());
              }
            }
          },
          h('span.lib', X.sources.app[0]),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
      h(
        'button.ligne',
        {
          'data-source': 'vide',
          on: {
            click: () => {
              fermer();
              fini({ titre: '', etapes: [], parties: [] });
            }
          }
        },
        h('span.lib', X.sources.vide[0]),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    ),
    h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.partirCopie))
  ]);
}

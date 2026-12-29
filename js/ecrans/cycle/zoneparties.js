// Écrire une séance en parties (1.6, Q467) : échauffement, grimpe, renforcement, souplesse, et leurs lignes dosées semaine par
// semaine. Les parties données sont changées sur place ; l'écran qui les donne enregistre, ou pas.

import * as PA from '../../noyau/parties.js';
import { T } from '../../textes.js';
import { P } from '../commun/activite.js';
import { h, panneau, picto } from '../commun/dom.js';
import { nombres, roue } from '../commun/roue.js';
import { panneauAjouterLigne, panneauLigne, suite } from './lignepartie.js';

/** @typedef {import('../../noyau/parties.js').Partie} Partie */
/** @typedef {import('./lignepartie.js').Cadre} Cadre */

const X = T.parties;

const SIGNES = {
  echauffement: 'M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-2 1-4 3-6 0 2 1 3 2 3 1-2 0-5 1-8z',
  grimpe: 'M4 19l3-9 5-4 6 3 2 10z',
  renfo: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  souplesse: 'M12 21c0-8 0-10 7-15-1 9-3 12-7 12M12 21c0-5-1-8-6-10 0 6 2 9 6 9'
};

/**
 * Les parties, à toucher. @param {Partie[]} parties @param {Cadre} c @param {() => void} change après chaque changement
 */
export function zoneParties(parties, c, change) {
  const zone = h('div.zone-parties', { 'data-nom': 'parties' });
  const maj = () => {
    change();
    dessiner();
  };
  const optionsPartie = (/** @type {number} */ i) => {
    const p = parties[i],
      nom = X.sortes[p.sorte];
    panneau(nom, fermer => {
      const faire = (/** @type {() => void} */ f) => () => {
        fermer();
        f();
        maj();
      };
      return [
        h(
          'div.lignes',
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  roue(
                    X.minutes,
                    [{ valeurs: [{ v: 0, t: X.sansDuree }, ...nombres(5, 180, 5, n => P.environ(n))], choix: p.minutes }],
                    ([v]) => {
                      p.minutes = Number(v);
                      maj();
                    }
                  );
                }
              }
            },
            h('span.lib', X.minutes),
            h('span.val', p.minutes ? P.environ(p.minutes) : X.sansDuree),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          i > 0 &&
            h(
              'button.ligne',
              {
                on: {
                  click: faire(() => {
                    parties.splice(i - 1, 0, ...parties.splice(i, 1));
                  })
                }
              },
              h('span.lib', X.monter)
            ),
          i < parties.length - 1 &&
            h(
              'button.ligne',
              {
                on: {
                  click: faire(() => {
                    parties.splice(i + 1, 0, ...parties.splice(i, 1));
                  })
                }
              },
              h('span.lib', X.descendre)
            ),
          h(
            'button.ligne',
            {
              'data-nom': 'retirer-partie',
              on: {
                click: faire(() => {
                  parties.splice(i, 1);
                })
              }
            },
            h('span.lib', { style: 'color:var(--echec-texte)' }, X.retirerPartie)
          )
        )
      ];
    });
  };
  const plusPartie = () =>
    panneau(X.quellePartie, fermer => [
      h(
        'div.lignes',
        ...PA.SORTES.map(s =>
          h(
            'button.ligne',
            {
              'data-sorte': s,
              on: {
                click: () => {
                  fermer();
                  const p = { sorte: s, minutes: 0, lignes: [] };
                  const i = parties.findIndex(q => PA.SORTES.indexOf(q.sorte) > PA.SORTES.indexOf(s));
                  parties.splice(i < 0 ? parties.length : i, 0, p);
                  maj();
                  ajouter(p);
                }
              }
            },
            picto(SIGNES[s], { taille: 20 }),
            h('span.lib', X.sortes[s]),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      )
    ]);
  /** @param {Partie} p */
  const ajouter = p =>
    panneauAjouterLigne(p, c, l => {
      p.lignes.push(l);
      maj();
    });
  const dessiner = () =>
    zone.replaceChildren(
      ...parties.map((p, i) =>
        h(
          'section.partie',
          { class: p.sorte, 'data-sorte': p.sorte },
          h(
            'div.tete-partie',
            picto(SIGNES[p.sorte], { taille: 19, trait: 2.4 }),
            h('b', X.sortes[p.sorte]),
            h('span.petit', p.minutes ? P.environ(p.minutes) : ''),
            h('button.options-partie', { 'aria-label': X.optionsPartie(X.sortes[p.sorte]), on: { click: () => optionsPartie(i) } }, '⋯')
          ),
          h(
            'div.lignes-partie',
            ...p.lignes.map((l, k) => {
              const s = suite(l, c.semaines),
                jamais = l.n.length > 0 && !PA.etendre(l.n, c.semaines).some(Boolean);
              return h(
                'button.ligne-partie',
                {
                  'data-type': l.type,
                  class: jamais ? 'jamais' : '',
                  on: {
                    click: () =>
                      panneauLigne(l, c, n => {
                        if (n) p.lignes[k] = n;
                        else p.lignes.splice(k, 1);
                        maj();
                      })
                  }
                },
                h(
                  'span.lib',
                  h('b', PA.titreLigne(l, s ? undefined : 0)),
                  l.type === 'grimper' && l.note && h('span.petit', l.note),
                  s && h('b.suite', s)
                ),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              );
            }),
            h(
              'button.plus-ligne',
              { 'data-nom': 'plus-ligne', on: { click: () => ajouter(p) } },
              p.sorte === 'grimpe' ? X.plusGrimpe : X.plusAutre
            )
          )
        )
      ),
      parties.length ? '' : h('p.aide', X.vide),
      h('button.btn.ajout', { 'data-nom': 'plus-partie', on: { click: plusPartie } }, X.plusPartie)
    );
  dessiner();
  return zone;
}

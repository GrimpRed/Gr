// L'assistant et la grille (1.12, GRILLE-2) : deux fois la même activité un même jour, et matin, après-midi ou soir si on veut.

import { cleLibre, momentDuCycle, MOMENTS, rangCle, seul } from '../../noyau/memejour.js';
import { rolesDe } from '../../noyau/programme.js';
import { T } from '../../textes.js';
import { C, lettreAct } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { listeUn } from '../commun/filtres.js';
import { nomAct } from '../commun/mesdonnees.js';
import { JOURS } from './jours.js';

/** @typedef {import('./assistant.js').Atelier} Atelier */

/** Au plus quatre séances par jour. */
const MAX = 4;

/**
 * « matin », ou « 2e séance » quand une activité revient le même jour sans moment dit.
 * @param {{moments?: Record<string, string>}} b
 * @param {number} j
 * @param {string} cle
 */
export function momentEcrit(b, j, cle) {
  const m = /** @type {'matin'} */ (momentDuCycle(b, j, cle));
  return m ? T.prevue.moments[m].toLowerCase() : rangCle(cle) > 1 ? C.nieme(rangCle(cle)) : '';
}

/** Ajouter une deuxième séance d'une activité, un jour déjà choisi. @param {Atelier} A */
export const panneauDeuxFois = A =>
  panneau(C.deuxFoisTitre, fermer => [
    h('p.petit', { style: 'margin:0' }, C.deuxFoisQ),
    h(
      'div.lignes',
      ...JOURS.flatMap((nom, j) => {
        const l = A.b.jours[String(j)] ?? [];
        return [...new Set(l.map(seul))].map(a =>
          h(
            'button.ligne',
            {
              'data-double': `${j}|${a}`,
              disabled: l.length >= MAX,
              on: {
                click: () => {
                  l.push(cleLibre(l, a));
                  A.b.roles = rolesDe(A.b.jours, A.b.roles);
                  A.marquer();
                  fermer();
                  A.ici();
                }
              }
            },
            lettreAct(a),
            h('span.lib', `${nom} · ${nomAct(a)}`),
            h('span.val', '+')
          )
        );
      })
    )
  ]);

/** Les jours qui ont deux séances ou plus : quand, si on veut. @param {Atelier} A */
export const cartesJoursPleins = A =>
  JOURS.flatMap((nom, j) => {
    const l = A.b.jours[String(j)] ?? [];
    if (l.length < 2) return [];
    return h(
      'section.carte',
      { style: 'gap:8px', 'data-nom': 'jour-plein' },
      h('h2', C.seancesDuJour(nom, l.length), h('span.petit', C.quandFacultatif)),
      ...l.map(cle =>
        h(
          'div.moment-seance',
          lettreAct(cle),
          h('span.lib', rangCle(cle) > 1 ? C.niemeCourt(nomAct(cle), rangCle(cle)) : nomAct(cle)),
          listeUn({
            nom: `moment-${j}-${cle}`,
            aria: C.quandAria(nom, nomAct(cle)),
            choix: [{ k: '', lib: C.pasDit }, ...MOMENTS.map(k => ({ k, lib: T.prevue.moments[k] }))],
            choisi: momentDuCycle(A.b, j, cle),
            choisir: k => {
              const { [`${j}|${cle}`]: avant, ...reste } = A.b.moments ?? {};
              void avant;
              A.b.moments = k ? { ...reste, [`${j}|${cle}`]: k } : reste;
              A.marquer();
              A.ici();
            }
          })
        )
      )
    );
  });

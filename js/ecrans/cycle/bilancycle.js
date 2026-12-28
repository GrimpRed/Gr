// Écrire le bilan d'un cycle : ce que j'en garde, et le ressenti avec le coach.

import { ressentiDe, RESSENTIS } from '../../noyau/coachs.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { C, nomCycle, sourceDe } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { mesSeances, prevuesDu } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

/**
 * Bilan de fin de cycle (Q304, 0.3) : un texte, ce qui a marché et ce qui change pour la suite. 1.4 (Q407) : si le
 * cycle vient d'un coach, on peut aussi noter trois points de 1 à 5 ; toucher la note choisie l'efface.
 * @param {Element} c @param {() => void} apres @param {'bilan'|'ressenti'} [partie] 1.5 : une seule des deux parties
 */
export function ecrireBilanCycle(c, apres, partie) {
  panneau(partie === 'ressenti' ? T.coachs.ressenti : C.bilanCycle, fermer => {
    const t = /** @type {HTMLTextAreaElement} */ (
      h('textarea.texte', { rows: 6, maxlength: 3000, placeholder: C.bilanAide, 'aria-label': C.bilanCycle })
    );
    t.value = String(lire(c, 'bilan', ''));
    const src = sourceDe(c),
      K = T.coachs,
      r = ressentiDe(c) ?? { clarte: 0, ecoute: 0, confiance: 0 };
    const zone = h('div.carte-ressenti', { 'data-nom': 'ressenti' });
    const noter = () =>
      zone.replaceChildren(
        h('b', K.ressentiCycle(src.nom)),
        ...RESSENTIS.flatMap(k => [
          h('span.point-ressenti', h('b', K.points[k][0]), ` ${K.points[k][1]}`),
          h(
            'div.notes-ressenti',
            { role: 'group', 'aria-label': K.points[k][0] },
            ...[1, 2, 3, 4, 5].map(n =>
              h(
                'button',
                {
                  'aria-pressed': String(r[k] === n),
                  class: n <= r[k] ? 'plein' : '',
                  on: {
                    click: () => {
                      r[k] = r[k] === n ? 0 : n;
                      noter();
                    }
                  }
                },
                String(n)
              )
            )
          )
        ]),
        h('span.petit', K.resteIci)
      );
    if (src.coach) noter();
    const ps = prevuesDu(c),
      e = PL.etatCycle(c, ps, mesSeances());
    return [
      e.total > 0 && h('span.petit', [nomCycle(c), src.long, T.coachs.seancesSur(e.faites, e.total)].join(' · ')),
      partie !== 'ressenti' && h('p.petit', { style: 'margin:0' }, C.bilanQuestions),
      partie !== 'ressenti' && t,
      src.coach && partie !== 'bilan' && zone,
      h(
        'div.rangee',
        h(
          'button.btn',
          {
            on: {
              click: () => {
                fermer();
                apres();
              }
            }
          },
          C.plusTard
        ),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                await changer(coffre.trouver(c.id) ?? c, { bilan: t.value.trim(), ...(src.coach ? { ressenti: { ...r } } : {}) });
                fermer();
                apres();
              }
            }
          },
          T.enregistrer
        )
      )
    ];
  });
}

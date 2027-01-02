// « Bloc, cote par cote » (Gᴿ 1.16, R81) : autour du niveau tenu, les blocs en place réussis, ce qu'il manque, et la réussite : en gras
// sur les blocs déjà réussis, dessous sur tous les essais.

import * as N from '../../noyau/stats.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { maRegle } from './analyse.js';
import { panneauRegle } from './regleniveau.js';

const S = T.stats;

/** Au-delà, une barre se lit mieux que des carrés. */
const CARRES = 14;

/**
 * @param {ReturnType<typeof import('./analyse.js').analyse>} x
 * @param {import('./niveau.js').Serie} k
 * @param {() => void} ici
 */
export function cartePaliers(x, k, ici) {
  if (k.lieu === 'falaise') return null; // dehors, on ne compte pas ce qui est en place
  const g = maRegle(k.d, k.lieu),
    { lignes } = N.parCote(x.chrono(k.d, k.lieu), x.notes, x.murs),
    voie = k.d === 'voie';
  if (!lignes.length) return null;
  const quand = g.mode === 'debut' ? S.regle.debut : g.mode === 'date' && g.date ? S.regle.date : S.semaines(g.semaines);
  return h(
    'section.carte',
    { 'data-nom': 'par-cote' },
    h(
      'div.ligne-titre-carte',
      h('b', S.titreCotes(k.lib)),
      h('button.btn.petit-btn', { 'data-nom': 'regle-cotes', on: { click: () => panneauRegle(x, Date.now(), ici) } }, `${quand} ›`)
    ),
    h(
      'div',
      ...lignes.map(l => {
        const reste = Math.max(1, g.n - l.differents, l.enPlace ? Math.ceil((l.enPlace * (g.part ?? 0)) / 100) - l.faits : 0);
        return h(
          'div.ligne-cote',
          { 'data-cote': l.cote },
          h('b.cote', l.cote),
          h(
            'span.lib',
            l.enPlace > CARRES
              ? h(
                  'span.barre-obj',
                  { 'aria-hidden': 'true' },
                  h('span', { class: k.d, style: `width:${Math.round((l.faits / l.enPlace) * 100)}%` })
                )
              : l.enPlace > 0 &&
                  h(
                    'span.carres',
                    { 'aria-hidden': 'true' },
                    ...Array.from({ length: l.enPlace }, (_, i) => h('i', { class: i < l.faits ? k.d : '' }))
                  ),
            h(
              'span.petit',
              l.enPlace ? S.mur(l.faits, l.enPlace) : S.sansMur(l.differents, voie),
              ' · ',
              l.tenu ? h('b.tenu', S.estTenu) : S.encoreN(reste)
            )
          ),
          h(
            'span.part',
            h('b', l.reussite === null ? '—' : `${l.reussite} %`),
            h('span.petit', l.reussite === null ? S.essaisN(l.essais) : S.tousEssais(l.tous ?? 0))
          )
        );
      })
    ),
    h('span.petit', S.cotesAide(voie))
  );
}

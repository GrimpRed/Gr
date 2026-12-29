// Progrès › « À travailler » : l'inclinaison qui réussit le moins, la cause la plus fréquente et deux exercices pour elle (1.12), puis
// les conseils d'entraînement.

import { aDesConseils } from '../../noyau/conseilscauses.js';
import { INCLINAISONS } from '../../noyau/echelles.js';
import * as N from '../../noyau/stats.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { conseilsEntrainement } from '../plan/recos.js';
import { exercicesConseilles } from './conseilscauses.js';
import { principale } from './niveau.js';

const D = T.data;
const S = T.stats;

/**
 * « À travailler » : l'inclinaison qui réussit le moins, sur 3 mois.
 * @param {HTMLElement} racine
 * @param {ReturnType<typeof import('./analyse.js').analyse>} x
 * @param {ReturnType<typeof import('./niveau.js').series>} connus
 * @param {() => void} revenir
 */
export function carteTravailler(racine, x, connus, revenir) {
  const conseils = conseilsEntrainement(racine, revenir);
  if (!connus.length) return conseils && h('section.carte', { 'data-nom': 'travailler' }, h('h2', D.travailler), conseils);
  const { de, a } = N.periodeDe('3m', x.faits[0]?.t ?? 0),
    d = principale(x, de, a),
    c = x.chrono(d, 'salle'),
    tous = N.essaisDe(x.notes, d, 'salle'),
    l = N.entre(tous, de, a);
  const i = N.inclinaisons(l, N.connuA(c, a)),
    p = N.avant(x.faits, de, a),
    nomI = (/** @type {string} */ k) => INCLINAISONS[/** @type {'dalle'} */ (k)]?.nom ?? k;
  const faible = i.lignes.find(y => y.k === i.faible),
    av = faible && p ? (N.inclinaisons(N.entre(tous, p.de, p.a), N.connuA(c, p.a)).lignes.find(y => y.k === i.faible)?.part ?? null) : null;
  // les six causes d'abord, dès qu'il y en a 5 ; sinon les anciennes, sans exercice
  const ici = faible ? l.filter(n => n.incl === i.faible) : l,
    neuves = N.causes(ici.map(n => (aDesConseils(n.cause) || n.cause === 'autre' ? n : { ...n, cause: '' }))),
    causes = neuves.assez ? neuves : N.causes(ici),
    pc = (/** @type {number} */ v) => `${Math.round(v * 100)}\u00A0%`;
  const suite = [
    faible && av !== null && Math.round(av * 100) !== Math.round(Number(faible.part) * 100)
      ? (Number(faible.part) > av ? D.monte : D.descend)(pc(av))
      : '',
    causes.assez && causes.lignes[0]
      ? D.enCause(String(T.bilan.causes[/** @type {'bras'} */ (causes.lignes[0][0])] ?? causes.lignes[0][0]).toLowerCase())
      : ''
  ]
    .filter(Boolean)
    .join(' ');
  return h(
    'section.carte',
    { 'data-nom': 'travailler' },
    h('h2', D.travailler, h('span.petit', D.sur3mois(d === 'voie' ? S.voie : S.bloc))),
    ...i.lignes
      .filter(y => y.part !== null)
      .map(y =>
        h(
          'div.ligne-incl',
          { class: y.k === i.faible ? 'faible' : '' },
          h('b', nomI(y.k)),
          h('span.barre-obj', { 'aria-hidden': 'true' }, h('span', { class: d, style: `width:${Math.round(Number(y.part) * 100)}%` })),
          h('b.val', pc(Number(y.part)))
        )
      ),
    h('b.phrase-forte', !i.assez ? D.pasAssezIncl : faible ? D.faible(nomI(faible.k).toLowerCase()) : D.equilibre),
    suite && h('span', suite),
    neuves.assez && exercicesConseilles(racine, { cause: neuves.lignes[0][0], d, incl: i.faible }, revenir),
    conseils
  );
}

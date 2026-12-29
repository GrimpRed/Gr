// Une séance prévue, sur une ligne.

import { date } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { statut } from '../../noyau/plan.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, P, rondSource, sourceDe, titrePrevue } from '../commun/activite.js';
import { h } from '../commun/dom.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const V = T.prevue;

/**
 * Une ligne « séance prévue » (Semaine, Mois) : lettre, titre, jour · salle · durée, source, état.
 * @param {Element} p
 * @param {Element[]} seances
 * @param {() => void} f
 */
export function lignePrevue(p, seances, f) {
  const act = String(lire(p, 'activite', 'bloc'));
  const st = statut(p, seances);
  const salle = coffre.trouver(String(lire(p, 'salle', '')));
  const duree = Number(lire(p, 'duree', 0));
  const infos = [
    [
      date(Number(lire(p, 'jour', 0)), { weekday: 'short', day: 'numeric' }),
      V.moments[/** @type {'matin'} */ (String(lire(p, 'moment', '')))]?.toLowerCase() ?? ''
    ]
      .filter(Boolean)
      .join(' '),
    salle ? String(lire(salle, 'nom', '')) : String(lire(p, 'lieu', '')),
    duree ? P.environ(duree) : '',
    lire(p, 'planB', '') ? T.cycle.planBCourt : ''
  ].filter(Boolean);
  const lib = { aujourdhui: P.aujourdhuiCourt, avenir: '', sautee: P.sautee, passee: P.passee, 'en-cours': P.enCours, faite: P.fait }[st];
  return h(
    'button.ligne-fil.prevue',
    { class: st, on: { click: f } },
    lettreAct(act),
    h(
      'span.corps-fil',
      h('b', titrePrevue(p)),
      h(
        'span.petit',
        h('b.quand-prevue', infos[0]),
        infos
          .slice(1)
          .map(x => ` · ${x}`)
          .join('')
      )
    ),
    // 1.11 (RS44) : seulement ce qui apprend quelque chose : le coach, ou un autre état que « prévu »
    sourceDe(p).coach && rondSource(p),
    lib && h('span.etat-fil', { class: st }, lib),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
}

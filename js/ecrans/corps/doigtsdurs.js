// Les jours durs pour les doigts (Gᴿ 1.9, PR11) : une carte dans Profil › Corps, son détail semaine par semaine, et une phrase dans
// Plan quand c'est nettement plus que d'habitude. Rien à saisir. Le suivi des suspensions reste à part (ecrans/doigts.js).

import { date, jourMois, lundi, plusJours } from '../../noyau/dates.js';
import * as DD from '../../noyau/doigtsdurs.js';
import { semainesNotees } from '../../noyau/habitude.js';
import { rangTenu } from '../../noyau/stats.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { mesSuspensions } from '../commun/mesdonnees.js';
import { mesReglages, panneauReglages } from '../commun/reglerici.js';
import { analyse } from '../data/analyse.js';

const X = T.doigtsDurs;

let garde = { rev: -1, semaine: 0, x: /** @type {any} */ (null) };

/** @returns {ReturnType<typeof DD.semaineDoigts> & {jours: DD.JourDur[]}} */
export function doigtsDurs() {
  const semaine = lundi(Date.now()); // 1.9.1 : lundi matin, « cette semaine » repart de zéro
  if (garde.rev === coffre.revision() && garde.semaine === semaine && garde.x) return garde.x;
  const { notes, faits, chrono } = analyse(),
    r = mesReglages();
  const jours = DD.joursDurs(
    notes,
    mesSuspensions(),
    (d, falaise, t) => rangTenu(chrono(d, falaise ? 'falaise' : 'salle'), t),
    r.essaisDoigts
  );
  garde = {
    rev: coffre.revision(),
    semaine,
    x: {
      ...DD.semaineDoigts(jours, semainesNotees(faits, r.habSemaines, Date.now()), r.habSemaines, { pct: r.habPct, plus: r.habPlus }),
      jours
    }
  };
  return garde.x;
}

/** La carte de Corps ; rien tant qu'il n'y a aucun jour dur. @param {() => void} ici */
export function carteDoigtsDurs(ici) {
  const x = doigtsDurs();
  if (!x.jours.length) return null;
  const l0 = lundi(Date.now());
  return h(
    'button.carte.carte-sujet',
    { 'data-nom': 'doigts-durs', on: { click: () => detail(ici) } },
    h(
      'span.ligne-titre-carte',
      h('b', X.semaine),
      x.beaucoup && pastilleMot('surveiller'),
      h('span.petit-lien', h('span.fleche', { 'aria-hidden': 'true' }, '›'))
    ),
    h(
      'span.sept-jours',
      ...Array.from({ length: 7 }, (_, i) => {
        const t = plusJours(l0, i),
          dur = x.jours.some(y => y.jour === t);
        return h('span', date(t, { weekday: 'short' }), h('i', { class: dur ? 'dur' : '' }, dur ? X.dur : t <= Date.now() ? '✓' : ''));
      })
    ),
    h('span', `${X.cette(x.cette)}, ${X.habitude(x.habitude)}. ${X.calme}`)
  );
}

/** @param {() => void} ici */
export function detail(ici) {
  const x = doigtsDurs(),
    r = mesReglages(),
    max = Math.max(1, ...x.semaines.map(s => s.n)),
    recents = x.jours.filter(j => j.jour >= x.semaines[0].lundi).slice(0, 10);
  panneau(X.titre, fermer => [
    h('p', { style: 'margin:0;line-height:1.5' }, h('b', X.cette(x.cette)), `, ${X.habitude(x.habitude)}. ${x.beaucoup ? X.beaucoup : ''}`),
    h(
      'div.barres-doigts',
      { role: 'img', 'aria-label': X.aria(x.semaines.map(s => `${jourMois(s.lundi)} : ${s.n}`).join(', ')) },
      ...x.semaines.map((s, i) =>
        h(
          'span',
          { class: i === x.semaines.length - 1 ? 'cette' : '' },
          h('b', String(s.n)),
          h('i', { style: `height:${Math.max(2, Math.round((s.n / max) * 84))}px` }),
          h('span.petit', date(s.lundi, { day: 'numeric', month: 'numeric' }))
        )
      )
    ),
    recents.length
      ? h(
          'div',
          ...recents.map(j =>
            h(
              'div.ligne-resultat',
              h('span', date(j.jour, { weekday: 'short', day: 'numeric', month: 'short' })),
              h('span', X.jour(j.essais, j.suspensions))
            )
          )
        )
      : h('p.petit', { style: 'margin:0' }, X.aucun),
    h('p.petit', { style: 'margin:0;line-height:1.45' }, X.aide(r.essaisDoigts)),
    h('p.petit', { style: 'margin:0;line-height:1.45' }, X.repere),
    h(
      'button.btn',
      {
        'data-nom': 'regler-doigts-durs',
        on: {
          click: () => {
            fermer();
            panneauReglages(X.regler, X.aide(r.essaisDoigts), ['essaisDoigts', 'habSemaines', 'habPct', 'habPlus'], ici);
          }
        }
      },
      X.regler
    )
  ]);
}

/** La phrase de Plan pour cette semaine, ou null. */
export function conseilDoigts() {
  const x = doigtsDurs();
  return x.beaucoup ? { lundi: lundi(Date.now()), texte: X.conseil(x.cette, x.habitude ?? 0) } : null;
}

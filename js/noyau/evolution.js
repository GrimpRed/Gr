// Progrès, « En ce moment » (Gᴿ 1.7, R46, toile page 33, Y1) : ce qui a changé, ma régularité, à travailler. Aucun DOM ; l'écran écrit
// les phrases. Tout vient de noyau/stats.js : on ne compare que deux périodes de même durée, et seulement si le carnet couvre
// la première.

import { lundi, plusJours } from './dates.js';
import { COMMUNE } from './echelles.js';
import * as N from './stats.js';

/** @typedef {import('./stats.js').Note} Note */
/** @typedef {import('./stats.js').Fait} Fait */

/**
 * Un changement entre deux périodes. `sens` : 1 mieux, -1 moins bien, 0 ni bien ni mal (une quantité qui baisse n'est pas un recul).
 * @typedef {{code: 'niveau'|'seances'|'inclinaison'|'test'|'reussites', quoi: string, avant: number, apres: number, sens: 1|0|-1, unite?: string}} Changement
 */

/**
 * Le niveau : du dernier connu au début à celui de la fin. Rien s'il n'a pas bougé.
 * @param {import('./stats.js').Chrono} c
 * @param {number} de
 * @param {number} a
 * @returns {Changement|null}
 */
export function changeNiveau(c, de, a) {
  const g = N.crans(c, de, a),
    fin = N.connuA(c, a);
  return g ? { code: 'niveau', quoi: c.d, avant: fin - g, apres: fin, sens: g > 0 ? 1 : -1 } : null;
}

/**
 * Les séances par semaine, la réussite par inclinaison (la plus changée) et les blocs ou voies différents réussis par mois.
 * @param {Fait[]} faits
 * @param {Note[]} essais ceux de la discipline regardée, sans compétition
 * @param {import('./stats.js').Chrono} c
 * @param {number} de
 * @param {number} a
 * @returns {Changement[]}
 */
export function changePratique(faits, essais, c, de, a) {
  const p = N.avant(faits, de, a);
  if (!p) return [];
  /** @type {Changement[]} */
  const out = [];
  const x = N.chiffres(faits, essais, de, a),
    y = N.chiffres(faits, essais, p.de, p.a),
    dix = (/** @type {number} */ v) => Math.round(v * 10) / 10;
  if (dix(x.parSemaine) !== dix(y.parSemaine))
    out.push({ code: 'seances', quoi: '', avant: dix(y.parSemaine), apres: dix(x.parSemaine), sens: x.parSemaine > y.parSemaine ? 1 : 0 });
  const ix = N.inclinaisons(N.entre(essais, de, a), N.connuA(c, a)),
    iy = N.inclinaisons(N.entre(essais, p.de, p.a), N.connuA(c, p.a));
  const ecarts = ix.lignes
    .map(l => ({ k: l.k, apres: l.part, avant: iy.lignes.find(z => z.k === l.k)?.part ?? null }))
    .filter(l => l.apres !== null && l.avant !== null)
    .map(l => ({ k: l.k, apres: Math.round(Number(l.apres) * 100), avant: Math.round(Number(l.avant) * 100) }))
    .sort((m, n) => Math.abs(n.apres - n.avant) - Math.abs(m.apres - m.avant));
  // moins de 5 points d'écart : du hasard
  if (ecarts[0] && Math.abs(ecarts[0].apres - ecarts[0].avant) >= 5)
    out.push({
      code: 'inclinaison',
      quoi: ecarts[0].k,
      avant: ecarts[0].avant,
      apres: ecarts[0].apres,
      sens: ecarts[0].apres > ecarts[0].avant ? 1 : -1
    });
  return out;
}

/**
 * Blocs ou voies différents réussis par mois.
 * @param {Note[]} essais
 * @param {Fait[]} faits
 * @param {number} de
 * @param {number} a
 * @param {'bloc'|'voie'} d
 * @returns {Changement|null}
 */
export function changeReussites(essais, faits, de, a, d) {
  const p = N.avant(faits, de, a),
    mois = Math.max(1, (a - de) / (30.44 * 86_400_000));
  if (!p) return null;
  const n = (/** @type {number} */ x, /** @type {number} */ y) =>
    Math.round(
      new Set(
        N.entre(essais, x, y)
          .filter(e => e.ok && e.compte && e.bloc)
          .map(e => e.bloc)
      ).size / mois
    );
  const apres = n(de, a),
    avant = n(p.de, p.a);
  return apres === avant || !avant ? null : { code: 'reussites', quoi: d, avant, apres, sens: apres > avant ? 1 : 0 };
}

/**
 * Les tests refaits pendant la période, contre la valeur d'avant.
 * @param {Array<{nom: string, unite: string, sens: 'haut'|'bas', vs: Array<{v: number, date: number}>}>} tests
 * @param {number} de
 * @param {number} a
 * @returns {Array<Changement & {t: number}>}
 */
export function changeTests(tests, de, a) {
  return tests
    .flatMap(x => {
      const dedans = x.vs.filter(v => v.date >= de && v.date <= a),
        f = dedans.at(-1),
        av = x.vs.filter(v => v.date < de).at(-1) ?? (dedans.length > 1 ? dedans[0] : undefined);
      if (!f || !av || f.v === av.v) return [];
      return [
        {
          code: /** @type {const} */ ('test'),
          quoi: x.nom,
          unite: x.unite,
          avant: av.v,
          apres: f.v,
          sens: /** @type {1|-1} */ ((x.sens === 'bas' ? f.v < av.v : f.v > av.v) ? 1 : -1),
          t: f.date
        }
      ];
    })
    .sort((m, n) => n.t - m.t);
}

/**
 * Les n dernières semaines : les séances de chacune, dans l'ordre.
 * @param {Fait[]} faits
 * @param {number} n
 * @param {number} maintenant
 */
export function semainesDeSeances(faits, n, maintenant) {
  const l = lundi(maintenant),
    premier = faits.length ? lundi(faits[0].t) : l;
  const out = [];
  for (let k = n - 1; k >= 0; k--) {
    const de = plusJours(l, -7 * k);
    if (de < premier) continue;
    out.push({ de, actes: N.entre(faits, de, plusJours(de, 7)).map(f => f.act) });
  }
  return out;
}

/**
 * La plus longue suite de semaines avec au moins `mini` séances ; celle en cours ne casse rien.
 * @param {Array<{actes: string[]}>} s
 * @param {number} [mini]
 */
export function plusLongueSuite(s, mini = 2) {
  let max = 0,
    n = 0;
  s.forEach((x, i) => {
    if (x.actes.length >= mini) {
      n++;
      max = Math.max(max, n);
    } else if (i < s.length - 1) n = 0;
  });
  return max;
}

/**
 * Les étapes d'un niveau : la première fois que chaque cote a été tenue, de la plus récente à la plus ancienne.
 * @param {import('./stats.js').Chrono} c
 */
export function etapes(c) {
  /** @type {Array<{t: number, r: number, cote: string, d: 'bloc'|'voie', depuis: number, avant: number}>} */
  const out = [];
  let max = -1,
    debut = 0;
  for (const p of c.pas)
    if (p.r > max) {
      out.push({ t: p.t, r: p.r, cote: COMMUNE[c.d][p.r], d: c.d, depuis: debut, avant: max });
      max = p.r;
      debut = p.t;
    }
  return out.reverse();
}

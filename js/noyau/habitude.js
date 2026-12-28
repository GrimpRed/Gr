// L'habitude de l'athlète (Gᴿ 1.9, PR4 et PR11) : sa semaine du milieu, et les limites qui en découlent. Avant assez de semaines
// notées, ou quand une douleur ou une fatigue est en cours, les limites fixes de l'app. Aucun DOM ; rien n'est écrit ici.

import { JOUR, lundi, minuit, plusJours, semainesEntre } from './dates.js';

/** @typedef {import('./stats.js').Fait} Fait */
/** @typedef {Record<import('./reglages.js').CleReglage, number>} Reglages */
/**
 * @typedef {{seances: number, jours: number, suite: number, dures: number}} Habitude  par semaine : séances, jours de grimpe, plus longue suite de jours de grimpe, plus longue suite de jours durs
 */

/**
 * Ce qu'on peut faire sans que l'app le dise.
 * @typedef {{habitude: Habitude|null, semaine: number, suite: number, dures: number, jours: number, parJour: number}} Limites
 */

/** Semaines sans rien noter au bout desquelles l'habitude est à refaire. */
const OUBLI = 5;

const GRIMPE = ['bloc', 'voie', 'competition'];

const DUR = 7;

/** Le milieu d'une liste (le plus petit des deux au milieu : l'habitude ne se surestime pas). @param {number[]} l */
export const milieu = l => {
  const s = [...l].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};

/**
 * Les plus longues suites de jours qui finissent dans une semaine.
 * @param {Set<number>} jours minuits
 * @param {number} l lundi
 */
function suiteDans(jours, l) {
  let max = 0;
  for (let i = 0; i < 7; i++) {
    let j = plusJours(l, i),
      n = 0;
    while (jours.has(j) && n < 60) {
      n++;
      j = plusJours(j, -1);
    }
    max = Math.max(max, n);
  }
  return max;
}

/**
 * Les semaines finies avec au moins une séance, de la plus récente à la plus ancienne.
 * @param {Fait[]} faits
 * @param {number} n
 * @param {number} t
 * @returns {number[]} lundis
 */
export function semainesNotees(faits, n, t) {
  const l0 = lundi(t),
    s = [...new Set(faits.filter(f => f.t < l0).map(f => lundi(f.t)))].sort((a, b) => b - a);
  return s.slice(0, n);
}

/**
 * La semaine habituelle ; null tant qu'il n'y a pas assez de semaines notées.
 * @param {Fait[]} faits
 * @param {number} semaines
 * @param {number} [t]
 * @returns {Habitude|null}
 */
export function habitude(faits, semaines, t = Date.now()) {
  const ls = semainesNotees(faits, semaines, t);
  // après une longue pause, l'ancienne habitude ne dit plus rien
  if (ls.length < semaines || semainesEntre(ls[0], lundi(t)) > OUBLI) return null;
  const grimpe = new Set(faits.filter(f => GRIMPE.includes(f.act)).map(f => minuit(f.t))),
    durs = new Set(faits.filter(f => f.effort >= DUR).map(f => minuit(f.t)));
  const dans = (/** @type {number} */ l) => faits.filter(f => f.t >= l && f.t < plusJours(l, 7));
  return {
    seances: milieu(ls.map(l => dans(l).length)),
    jours: milieu(
      ls.map(
        l =>
          new Set(
            dans(l)
              .filter(f => GRIMPE.includes(f.act))
              .map(f => minuit(f.t))
          ).size
      )
    ),
    suite: milieu(ls.map(l => suiteDans(grimpe, l))),
    dures: milieu(ls.map(l => suiteDans(durs, l)))
  };
}

/**
 * À partir de combien c'est nettement plus que d'habitude.
 * @param {number} h
 * @param {number} pct
 * @param {number} plus
 */
export const seuil = (h, pct, plus) => Math.max(Math.ceil(h * (1 + pct / 100) - 1e-9), h + plus);

/**
 * Les limites du moment.
 * @param {Fait[]} faits
 * @param {Reglages} r
 * @param {boolean} prudence une douleur ou une fatigue est en cours
 * @param {number} [t]
 * @returns {Limites}
 */
export function limites(faits, r, prudence, t = Date.now()) {
  const h = prudence ? null : habitude(faits, r.habSemaines, t);
  if (!h) return { habitude: null, semaine: r.fixeSemaine, suite: r.fixeSuite, dures: 1, jours: 4, parJour: 2 };
  return {
    habitude: h,
    semaine: seuil(h.seances, r.habPct, r.habPlus) - 1,
    suite: h.suite + r.habSuite - 1,
    dures: h.dures + r.habSuite - 1,
    jours: Math.min(7, seuil(h.jours, r.habPct, r.habPlus) - 1),
    parJour: Infinity
  };
}

/**
 * Un conseil par semaine, au plus : trop de séances d'abord, puis trop de jours de grimpe de suite, puis trop le même jour.
 * @param {Array<{jour: number, activite: string}>} seances prévues ou faites, tous plans ensemble
 * @param {Limites} lim
 * @param {number[]} lundis les semaines regardées
 * @returns {Array<{code: 'semaine'|'suite'|'jour', lundi: number, n: number, jours: number[]}>}
 */
export function conseilsSemaines(seances, lim, lundis) {
  const grimpe = new Set(seances.filter(s => GRIMPE.includes(s.activite)).map(s => minuit(s.jour)));
  /** @type {Array<{code: 'semaine'|'suite'|'jour', lundi: number, n: number, jours: number[]}>} */
  const out = [];
  for (const l of lundis) {
    const s = seances.filter(x => x.jour >= l && x.jour < plusJours(l, 7));
    if (s.length > lim.semaine) {
      out.push({ code: 'semaine', lundi: l, n: s.length, jours: [] });
      continue;
    }
    const n = suiteDans(grimpe, l);
    if (n > lim.suite) {
      let fin = l;
      for (let i = 0; i < 7; i++) {
        let j = plusJours(l, i),
          k = 0;
        while (grimpe.has(j) && k < 60) {
          k++;
          j = plusJours(j, -1);
        }
        if (k === n) fin = plusJours(l, i);
      }
      out.push({ code: 'suite', lundi: l, n, jours: [plusJours(fin, 1 - n), fin] });
      continue;
    }
    const par = new Map();
    for (const x of s) par.set(minuit(x.jour), (par.get(minuit(x.jour)) ?? 0) + 1);
    const trop = [...par].find(([, k]) => k > lim.parJour);
    if (trop) out.push({ code: 'jour', lundi: l, n: trop[1], jours: [trop[0]] });
  }
  return out;
}

/**
 * Les suites de jours, de la plus ancienne à la plus récente.
 * @param {number[]} jours minuits
 * @returns {number[][]}
 */
export function suitesDe(jours) {
  /** @type {number[][]} */
  const out = [];
  for (const j of [...new Set(jours)].sort((a, b) => a - b)) {
    const d = out.at(-1);
    if (d && Math.round((j - /** @type {number} */ (d.at(-1))) / JOUR) === 1) d.push(j);
    else out.push([j]);
  }
  return out;
}

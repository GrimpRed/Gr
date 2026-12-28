// Les coachs successifs (Gᴿ 1.4, Q242, Q270, Q271, Q406 à Q409). Aucun DOM.
//
// - coach   : {nom, depuis (heure où il a été ajouté), noteCoach (« Ma note », privée)}
// - periode : {coach (id), cadre (club · prive · stage · autre), debut (minuit), fin (dernier jour, minuit, ou 0 = en
//             cours), objectifs (id)} ; un coach peut en avoir plusieurs, et deux périodes peuvent se chevaucher.
// - le ressenti est un champ du cycle : {clarte, ecoute, confiance} de 1 à 5 (0 = pas noté).
//
// La comparaison donne des faits, jamais un verdict ni un classement.

import { valeurs } from './capacites.js';
import { JOUR, minuit, plusJours } from './dates.js';
import { estSupprime, lire } from './modele.js';
import { finCycle } from './plan.js';
import { crans, entre, respect } from './stats.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./stats.js').Chrono} Chrono */
/** @typedef {import('./stats.js').Fait} Fait */
/**
 * @typedef {{id: string, coach: string, cadre: string, de: number, a: number, enCours: boolean}} Periode  a : fin exclue ; coach vide = sans coach
 */

export const CADRES = /** @type {const} */ (['club', 'prive', 'stage', 'autre']);

export const RESSENTIS = /** @type {const} */ (['clarte', 'ecoute', 'confiance']);

/** Un trou de moins de 2 semaines entre deux périodes n'est pas une période « sans coach ». */
export const TROU_MIN = 14 * JOUR;

/** Sous 3 mois, un gain « par mois » ne veut pas dire grand-chose (Q408). */
export const COURTE = 91 * JOUR;

const MOIS = (365.25 / 12) * JOUR;

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

const num = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;

/** @param {Element} p @param {number} [maintenant] @returns {Periode} */
export function periodeDe(p, maintenant = Date.now()) {
  const fin = num(p, 'fin'),
    demain = plusJours(maintenant, 1);
  const a = fin ? plusJours(fin, 1) : demain;
  return {
    id: p.id,
    coach: String(lire(p, 'coach', '')),
    cadre: String(lire(p, 'cadre', 'autre')),
    de: num(p, 'debut'),
    a,
    enCours: a >= demain && num(p, 'debut') < demain
  };
}

/**
 * Toutes les périodes, les trous « sans coach » compris (Q271.1), de la plus ancienne à la plus récente.
 * @param {Element[]} periodes @param {number} premier premier jour noté dans l'app (0 si aucun) @param {number} [maintenant]
 * @returns {Periode[]}
 */
export function toutes(periodes, premier, maintenant = Date.now()) {
  const l = vivants(periodes)
    .map(p => periodeDe(p, maintenant))
    .filter(p => p.de && p.a > p.de)
    .sort((x, y) => x.de - y.de || x.a - y.a);
  if (!l.length) return [];
  const demain = plusJours(maintenant, 1);
  /** @type {Periode[]} */
  const trous = [];
  const trou = (/** @type {number} */ de, /** @type {number} */ a) => {
    if (a - de >= TROU_MIN) trous.push({ id: `sans-${de}`, coach: '', cadre: '', de, a, enCours: a >= demain });
  };
  let couvert = premier ? Math.min(minuit(premier), l[0].de) : l[0].de;
  for (const p of l) {
    if (p.de > couvert) trou(couvert, Math.min(p.de, demain));
    couvert = Math.max(couvert, p.a);
  }
  if (couvert < demain) trou(couvert, demain);
  return [...l, ...trous].sort((x, y) => x.de - y.de || x.a - y.a);
}

/**
 * Les périodes qui en chevauchent une autre.
 * @param {{de: number, a: number, id?: string}} p
 * @param {Periode[]} l
 */
export const chevauchent = (p, l) => l.filter(x => x.coach && x.id !== p.id && x.de < p.a && x.a > p.de);

/** Celles montrées d'office : les 3 plus récentes, les très courtes (moins de 4 semaines) en dernier recours. @param {Periode[]} l */
export function parDefaut(l) {
  const recentes = [...l].filter(p => p.de < Date.now()).sort((x, y) => y.a - x.a || y.de - x.de);
  const longues = recentes.filter(p => p.a - p.de >= 28 * JOUR);
  return [...longues, ...recentes.filter(p => !longues.includes(p))].slice(0, 3).map(p => p.id);
}

/**
 * Rangées de la frise : une période va dans la première rangée libre.
 * @param {Periode[]} l
 * @returns {Periode[][]}
 */
export function rangees(l) {
  /** @type {Periode[][]} */
  const r = [];
  for (const p of l) {
    const libre = r.find(x => x[x.length - 1].a <= p.de);
    if (libre) libre.push(p);
    else r.push([p]);
  }
  return r;
}

/**
 * Le ressenti d'un cycle, ou null s'il n'est pas noté.
 * @param {Element} c
 * @returns {Record<'clarte'|'ecoute'|'confiance', number>|null}
 */
export function ressentiDe(c) {
  const x = lire(c, 'ressenti', /** @type {any} */ (null));
  const n = (/** @type {unknown} */ v) => Math.max(0, Math.min(5, Math.round(Number(v) || 0)));
  const r = { clarte: n(x?.clarte), ecoute: n(x?.ecoute), confiance: n(x?.confiance) };
  return r.clarte || r.ecoute || r.confiance ? r : null;
}

/** Moyennes du ressenti sur des cycles : par point, et en tout. @param {Element[]} cycles */
export function moyenneRessenti(cycles) {
  const l = cycles.map(ressentiDe).filter(x => x !== null);
  const moy = (/** @type {number[]} */ v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
  const par = /** @type {Record<'clarte'|'ecoute'|'confiance', number>} */ (
    Object.fromEntries(RESSENTIS.map(k => [k, moy(l.map(x => x[k]).filter(Boolean))]))
  );
  return { n: l.length, par, tout: moy(l.flatMap(x => RESSENTIS.map(k => x[k]).filter(Boolean))) };
}

/**
 * Les programmes (cycles) d'un coach, du plus récent au plus ancien.
 * @param {Element[]} cycles
 * @param {string} coach
 */
export const programmesDe = (cycles, coach) =>
  vivants(cycles)
    .filter(c => String(lire(c, 'source', '')) === 'coach' && String(lire(c, 'coach', '')) === coach)
    .sort((a, b) => num(b, 'debut') - num(a, 'debut'));

/**
 * @typedef {{bloc: Chrono, voie: Chrono, faits: Fait[], prevues: Element[], mesures: Element[], episodes: Element[], cycles: Element[],
 *  debutGrimpe: number, test: {nom: string, sens: 'haut'|'bas'}|null, toutes: Periode[], maintenant?: number}} Donnees
 */

/**
 * Progrès d'un test pendant une période : de la dernière valeur d'avant (90 jours au plus) ou la première dedans, à la dernière dedans.
 * @param {{nom: string, sens: 'haut'|'bas'}} test
 * @param {Element[]} mesures
 * @param {number} de
 * @param {number} a
 * @returns {number|null} en % ; positif = mieux
 */
export function progresTest(test, mesures, de, a) {
  const vs = valeurs(test.nom, mesures),
    dedans = vs.filter(v => v.date >= de && v.date < a);
  const depart = vs.filter(v => v.date < de && v.date >= de - 90 * JOUR).at(-1) ?? dedans[0],
    fin = dedans.at(-1);
  if (!depart || !fin || depart.id === fin.id || !depart.v) return null;
  return Math.round(((fin.v - depart.v) / Math.abs(depart.v)) * 100) * (test.sens === 'bas' ? -1 : 1);
}

/**
 * Le test qui a le plus de valeurs dans les périodes montrées (Q409.3).
 * @param {Array<{nom: string, sens: 'haut'|'bas'}>} tests
 * @param {Element[]} mesures
 * @param {Periode[]} l
 */
export function testParDefaut(tests, mesures, l) {
  const n = tests
    .map(t => ({ t, n: valeurs(t.nom, mesures).filter(v => l.some(p => v.date >= p.de && v.date < p.a)).length }))
    .filter(x => x.n > 1)
    .sort((a, b) => b.n - a.n);
  return n[0]?.t ?? null;
}

/**
 * Les faits d'une période (Q270), et ce qui fausse la comparaison (Q409.2).
 * @param {Periode} p @param {Donnees} x
 */
export function faitsPeriode(p, x) {
  const maintenant = x.maintenant ?? Date.now(),
    a = Math.min(p.a, maintenant),
    premier = x.faits[0]?.t ?? 0;
  const jours = Math.round((Math.min(p.a, plusJours(maintenant, 1)) - p.de) / JOUR);
  // on ne compte que ce que l'app a pu voir : jamais avant le premier jour noté
  const de = Math.max(p.de, premier ? minuit(premier) : a),
    vu = premier && a > de;
  const l = vu ? entre(x.faits, de, a) : [],
    n = Math.max(1, (a - de) / (7 * JOUR));
  const plan = vu ? respect(x.prevues, x.faits, de, a, maintenant) : null;
  const mois = (a - p.de) / MOIS;
  const niveau = (/** @type {Chrono} */ c) => {
    const g = vu ? crans(c, p.de, a) : null;
    return g === null ? null : { crans: g, parMois: g / Math.max(1, mois), courte: a - p.de < COURTE };
  };
  const cycles = p.coach ? programmesDe(x.cycles, p.coach).filter(c => num(c, 'debut') < p.a && finCycle(c) > p.de) : [];
  const r = moyenneRessenti(cycles);
  const eps = vivants(x.episodes).filter(e => num(e, 'debut') && num(e, 'debut') < a && (!num(e, 'fin') || num(e, 'fin') > p.de));
  const blesse = eps.reduce((s, e) => s + Math.max(0, Math.min(num(e, 'fin') || a, a) - Math.max(num(e, 'debut'), p.de)), 0);
  /** @type {Array<{code: 'debuts'|'blessure'|'courte'|'encours'|'chevauche'|'avant', n?: number, avec?: Periode}>} */
  const fausse = [];
  if (x.debutGrimpe && p.de < plusJours(x.debutGrimpe, 365)) fausse.push({ code: 'debuts' });
  if (premier && p.de < minuit(premier) - 7 * JOUR) fausse.push({ code: 'avant' });
  if (blesse >= 7 * JOUR) fausse.push({ code: 'blessure', n: Math.round(blesse / (7 * JOUR)) });
  if (p.enCours) fausse.push({ code: 'encours' });
  if (a - p.de < COURTE) fausse.push({ code: 'courte' });
  if (p.coach) for (const q of chevauchent(p, x.toutes)) fausse.push({ code: 'chevauche', avec: q });
  return {
    jours,
    bloc: niveau(x.bloc),
    voie: niveau(x.voie),
    test: x.test ? progresTest(x.test, x.mesures, p.de, a) : null,
    seances: vu ? l.length / n : null,
    temps: vu ? l.reduce((s, y) => s + y.temps, 0) / n : null,
    plan: plan && plan.total >= 3 ? plan.faites / plan.total : null,
    blessures: vu ? eps.filter(e => num(e, 'debut') >= p.de).length : null,
    ressenti: r.n ? r.tout : null,
    fausse
  };
}

// Le suivi des doigts (Gᴿ 1.5, Q430, Q432.7, toile page 29, Doi1 et Doi2). Aucun DOM ; rien n'est écrit ici.
//
// Élément « suspension » : {seance (id, ou ''), heure, prise (mm), duree (s), series, poids (kg, moins = allégé)}. Le total
// est en secondes de suspension, à part de la charge. Une douleur aux doigts est une douleur comme les autres.
// Le seuil est une convention de l'app, à faire relire par un professionnel (N25).

import { JOUR, lundi, minuit, plusJours } from './dates.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {{prise: number, duree: number, series: number, poids: number}} Reglage */

/** Bornes et pas de chaque réglage. */
export const BORNES = /** @type {const} */ ({ prise: [4, 60], duree: [1, 120], series: [1, 40], poids: [-80, 80] });

/** Première fois : une grosse réglette, peu de séries, sans poids. @type {Reglage} */
export const DEPART = { prise: 20, duree: 10, series: 3, poids: 0 };

/** À partir de +30 %, comme la charge (Q432.7). */
export const HAUSSE = 30;

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e) && Number(lire(e, 'heure', 0)) > 0);

const num = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;

/** @param {keyof Reglage} k @param {number} v */
export const borner = (k, v) => Math.max(BORNES[k][0], Math.min(BORNES[k][1], Math.round(v)));

/** @param {Element} e @returns {Reglage} */
export const reglageDe = e => ({ prise: num(e, 'prise'), duree: num(e, 'duree'), series: num(e, 'series'), poids: num(e, 'poids') });

/** Secondes de suspension d'une note. @param {Element} e */
export const secondes = e => num(e, 'duree') * num(e, 'series');

/** La dernière note, pour repartir de là. @param {Element[]} l */
export const derniere = l => vivants(l).sort((a, b) => num(b, 'heure') - num(a, 'heure') || b.id.localeCompare(a.id))[0];

/** Numéro de semaine ISO (lundi). @param {number} l */
export function numeroSemaine(l) {
  const jeudi = new Date(plusJours(l, 3)),
    premier = new Date(jeudi.getFullYear(), 0, 4);
  return 1 + Math.round((lundi(jeudi.getTime()) - lundi(premier.getTime())) / (7 * JOUR));
}

/**
 * Les n dernières semaines, de la plus ancienne à celle en cours.
 * @param {Element[]} l
 * @param {number} [maintenant]
 * @param {number} [n]
 */
export function semaines(l, maintenant = Date.now(), n = 8) {
  const l0 = lundi(maintenant),
    v = vivants(l);
  return Array.from({ length: n }, (_, i) => {
    const de = plusJours(l0, -7 * (n - 1 - i)),
      a = plusJours(de, 7),
      x = v.filter(e => num(e, 'heure') >= de && num(e, 'heure') < a);
    return {
      de,
      num: numeroSemaine(de),
      s: x.reduce((t, e) => t + secondes(e), 0),
      jours: new Set(x.map(e => minuit(num(e, 'heure')))).size
    };
  });
}

/**
 * Cette semaine, comparée à la moyenne des 4 d'avant ; rien n'est dit s'il y a moins de 2 semaines notées parmi elles.
 * @param {Element[]} l @param {number} [maintenant]
 * @returns {{s: number, jours: number, pct: number|null, mot: ''|'surveiller'|'gris', enCours?: boolean}}
 */
export function etatDoigts(l, maintenant = Date.now()) {
  const x = semaines(l, maintenant, 5),
    cette = x[4],
    avant = x.slice(0, 4);
  if (avant.filter(y => y.s > 0).length < 2) return { s: cette.s, jours: cette.jours, pct: null, mot: cette.s ? 'gris' : '' };
  const pct = Math.round((cette.s / (avant.reduce((t, y) => t + y.s, 0) / 4) - 1) * 100);
  // 1.5.1 (AU9) : une semaine qui commence est toujours en dessous ; on ne parle d'une baisse que le dimanche
  const finie = new Date(maintenant).getDay() === 0;
  return {
    s: cette.s,
    jours: cette.jours,
    pct: pct < 0 && !finie ? null : pct,
    mot: pct >= HAUSSE ? 'surveiller' : '',
    ...(pct < 0 && !finie ? { enCours: true } : {})
  };
}

/** Les jours où l'on s'est suspendu, du plus récent au plus ancien. @param {Element[]} l */
export function parJour(l) {
  /** @type {Map<number, Element[]>} */
  const m = new Map();
  for (const e of vivants(l).sort((a, b) => num(a, 'heure') - num(b, 'heure') || a.id.localeCompare(b.id))) {
    const j = minuit(num(e, 'heure'));
    m.set(j, [...(m.get(j) ?? []), e]);
  }
  return [...m].sort((a, b) => b[0] - a[0]).map(([jour, notes]) => ({ jour, notes, s: notes.reduce((t, e) => t + secondes(e), 0) }));
}

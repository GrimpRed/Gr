// Relire « mesures.csv » (Gᴿ 1.9, PR21, petite version) : le tableau que l'app exporte, avec un aperçu avant d'ajouter. Aucun DOM.

import { colonnes, lireJour, lireLignes, lireNombre } from './lirecsv.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {{date: number, test: string, valeur: number, unite: string, cote?: 'g'|'d', corps?: number}} Mesure */

const NOMS = { date: ['date', 'jour'], test: ['test'], valeur: ['valeur'], unite: ['unite'], cote: ['cote'], corps: ['poids ce jour la'] };

const cle = (/** @type {number} */ date, /** @type {string} */ test, /** @type {string} */ cote, /** @type {number} */ v) =>
  `${new Date(date).toDateString()}|${test.trim().toLowerCase()}|${cote}|${v}`;

/**
 * @param {string} texte
 * @param {Element[]} mesures celles du carnet : une valeur déjà là ne s'ajoute pas
 * @param {number} [t]
 * @returns {{neuves: Mesure[], deja: number, incomprises: number[]}|null}
 */
export function lireMesures(texte, mesures, t = Date.now()) {
  const l = lireLignes(texte),
    c = l ? colonnes(l[0], NOMS, ['date', 'test', 'valeur']) : null;
  if (!l || !c) return null;
  const vus = new Set(
    mesures
      .filter(m => !estSupprime(m))
      .map(m => cle(Number(lire(m, 'date', 0)), String(lire(m, 'test', '')), String(lire(m, 'cote', '')), Number(lire(m, 'valeur', 0))))
  );
  /** @type {{neuves: Mesure[], deja: number, incomprises: number[]}} */ const out = { neuves: [], deja: 0, incomprises: [] };
  for (let i = 1; i < l.length; i++) {
    const x = (/** @type {string} */ k) => (k in c ? (l[i][c[k]] ?? '') : ''),
      date = lireJour(x('date')),
      valeur = lireNombre(x('valeur')),
      test = x('test').slice(0, 60),
      co = x('cote').toLowerCase()[0],
      cote = co === 'g' ? 'g' : co === 'd' ? 'd' : '',
      corps = x('corps') ? lireNombre(x('corps')) : null;
    if (date === null || date > t || valeur === null || Math.abs(valeur) >= 100000 || !test) {
      out.incomprises.push(i + 1);
      continue;
    }
    const k = cle(date, test, cote, valeur);
    if (vus.has(k)) {
      out.deja++;
      continue;
    }
    vus.add(k);
    out.neuves.push({
      date,
      test,
      valeur,
      unite: x('unite').slice(0, 12),
      ...(cote ? { cote } : {}),
      ...(corps && corps >= 20 && corps <= 250 ? { corps } : {})
    });
  }
  return out;
}

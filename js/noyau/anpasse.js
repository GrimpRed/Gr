// « À la même période l'an dernier » (Gᴿ 1.9, PR18) : pour un test, et pour un bilan de saison. Aucun DOM.

import { JOUR } from './dates.js';

/**
 * La même date, `n` ans plus tôt (le 29 février devient le 28).
 * @param {number} t
 * @param {number} [n]
 */
export function ansPlusTot(t, n = 1) {
  const d = new Date(t),
    m = d.getMonth();
  d.setFullYear(d.getFullYear() - n);
  if (d.getMonth() !== m) d.setDate(0);
  return d.getTime();
}

/**
 * La valeur d'un test à la même période, une année avant sa dernière valeur : la plus proche, à deux mois près. null s'il n'y en a pas.
 * @template {{date: number, v: number}} V
 * @param {V[]} vs de la plus ancienne à la plus récente
 * @param {number} [ans]
 * @param {number} [marge] jours
 */
export function valeurAnPasse(vs, ans = 1, marge = 61) {
  const der = vs.at(-1);
  if (!der) return null;
  const vise = ansPlusTot(der.date, ans),
    l = vs
      .filter(x => x !== der && Math.abs(x.date - vise) <= marge * JOUR)
      .sort((a, b) => Math.abs(a.date - vise) - Math.abs(b.date - vise));
  return l[0] ?? null;
}

/**
 * Toutes les années où il y a une valeur à la même période, de la plus récente à la plus ancienne.
 * @template {{date: number, v: number}} V
 * @param {V[]} vs
 * @returns {Array<{ans: number, x: V}>}
 */
export function memesPeriodes(vs) {
  const der = vs.at(-1),
    n = der ? new Date(der.date).getFullYear() - new Date(vs[0].date).getFullYear() + 1 : 0;
  return Array.from({ length: n }, (_, i) => i + 1).flatMap(ans => {
    const x = valeurAnPasse(vs, ans);
    return x ? [{ ans, x }] : [];
  });
}

/**
 * La période comparable un an plus tôt : une saison en cours se compare jusqu'au même jour, pas à l'année entière.
 * @param {number} de
 * @param {number} a exclu
 * @param {number} [t]
 */
export const periodeAnPasse = (de, a, t = Date.now()) => ({ de: ansPlusTot(de), a: ansPlusTot(Math.min(a, t)), enCours: t < a });

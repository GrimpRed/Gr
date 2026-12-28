// Lire les valeurs des tests (Gᴿ 1.9, PR3) : côté par côté, et rapportées au poids. Aucun DOM ; rien n'est écrit ici.
//
// Une « mesure » garde ce qui a été noté : la valeur, et, si le test le demande, « cote » ('g' ou 'd') et « corps » (le poids du
// jour, en kg, demandé seulement pour ce test). Tout le reste de l'app lit les mesures d'ici : une par jour et par test, avec le
// côté le plus faible comme valeur, et en % du poids pour un test « rapporté au poids » : (poids + charge) ÷ poids.

import { memeNom } from './capacites.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./capacites.js').Test} Test */

/** @param {number} charge @param {number} corps en % du poids */
export const enPart = (charge, corps) => Math.round(((corps + charge) / corps) * 1000) / 10;

/** Un poids plausible, ou 0. @param {unknown} v */
export const poidsValable = v => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 20 && n <= 250 ? Math.round(n * 10) / 10 : 0;
};

const jourDe = (/** @type {Element} */ m) => new Date(Number(lire(m, 'date', 0))).toDateString();

const nombre = (/** @type {Element} */ m) => {
  const v = Number(lire(m, 'valeur', NaN));
  return Number.isFinite(v) ? v : null;
};

/**
 * Les mesures, prêtes à lire. Champs ajoutés, jamais écrits : g et d (les deux côtés), brut et uniteBrute (ce qui a été noté), ids.
 * Une valeur sans le poids du jour, pour un test rapporté au poids, n'est pas là : voir sansPoids.
 * @param {Element[]} mesures @param {Test[]} tests @returns {Element[]}
 */
export function mesuresLues(mesures, tests) {
  /** @type {Element[]} */ const out = [];
  /** @type {Map<string, {t: Test, l: Element[]}>} */ const jours = new Map();
  const parNom = new Map(tests.map(t => [t.nom.trim().toLowerCase(), t]));
  for (const m of mesures) {
    if (estSupprime(m)) continue;
    const t = parNom.get(
      String(lire(m, 'test', ''))
        .trim()
        .toLowerCase()
    );
    if (!t || (!t.relatif && !lire(m, 'cote', '')) || nombre(m) === null) {
      out.push(m);
      continue;
    }
    const k = `${t.cle}|${jourDe(m)}`,
      x = jours.get(k);
    if (x) x.l.push(m);
    else jours.set(k, { t, l: [m] });
  }
  for (const { t, l } of jours.values()) {
    l.sort((a, b) => Number(lire(a, 'date', 0)) - Number(lire(b, 'date', 0)));
    const corps = poidsValable(
      l
        .map(m => lire(m, 'corps', 0))
        .filter(Boolean)
        .at(-1)
    );
    if (t.relatif && !corps) continue;
    const cote = (/** @type {string} */ c) => l.filter(m => String(lire(m, 'cote', '')) === c).at(-1),
      g = cote('g'),
      d = cote('d'),
      base = g || d ? [g, d].filter(x => x !== undefined) : [/** @type {Element} */ (cote(''))];
    const lu = (/** @type {Element} */ m) => (t.relatif ? enPart(Number(nombre(m)), corps) : Number(nombre(m)));
    const faible = base.reduce((a, b) => ((t.sens === 'bas' ? lu(b) > lu(a) : lu(b) < lu(a)) ? b : a)),
      dernier = l[l.length - 1],
      v = lu(faible);
    const ch = (/** @type {unknown} */ x) => ({ v: x, t: dernier.champs.valeur.t, a: dernier.champs.valeur.a });
    out.push(
      /** @type {Element} */ ({
        ...dernier,
        champs: {
          ...dernier.champs,
          valeur: ch(v),
          unite: ch(t.relatif ? '%' : lire(dernier, 'unite', t.unite)),
          brut: ch(nombre(faible)),
          uniteBrute: ch(t.uniteSaisie),
          ids: ch(l.map(m => m.id)),
          ...(g ? { g: ch(lu(g)) } : {}),
          ...(d ? { d: ch(lu(d)) } : {})
        }
      })
    );
  }
  return out;
}

/**
 * Les valeurs notées sans le poids du jour : gardées, montrées à part, hors de la courbe.
 * @param {Element[]} mesures
 * @param {Test} t
 */
export function sansPoids(mesures, t) {
  if (!t.relatif) return [];
  const l = mesures.filter(m => !estSupprime(m) && memeNom(String(lire(m, 'test', '')), t.nom) && nombre(m) !== null),
    avec = new Set(l.filter(m => poidsValable(lire(m, 'corps', 0))).map(jourDe));
  return l.filter(m => !avec.has(jourDe(m))).sort((a, b) => Number(lire(b, 'date', 0)) - Number(lire(a, 'date', 0)));
}

/**
 * L'écart entre les deux côtés : lequel est le moins bon, et de combien en % ; null s'il en manque un.
 * @param {number|undefined} g
 * @param {number|undefined} d
 * @param {'haut'|'bas'} sens
 */
export function ecartCotes(g, d, sens) {
  if (g === undefined || d === undefined) return null;
  const fort = sens === 'bas' ? Math.min(g, d) : Math.max(g, d),
    faible = sens === 'bas' ? Math.max(g, d) : Math.min(g, d),
    ref = Math.max(Math.abs(fort), Math.abs(faible));
  return { faible: /** @type {'g'|'d'} */ (faible === g ? 'g' : 'd'), pct: ref ? Math.round((Math.abs(fort - faible) / ref) * 100) : 0 };
}

/**
 * La valeur à comparer à une cible écrite dans une unité : un but écrit en kg reste comparé aux kilos, même si le test est passé
 * en % du poids. null si les deux ne se comparent pas. @param {Element} m @param {string} [unite]
 */
export function valeurPour(m, unite) {
  const u = String(lire(m, 'unite', '')),
    v = nombre(m);
  if (u === '%' && unite !== undefined && unite !== '%') return Number(lire(m, 'brut', NaN));
  return unite === '%' && u !== '%' ? null : v;
}

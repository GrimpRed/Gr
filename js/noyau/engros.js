// « En gros » (Gᴿ 1.5.1, Q446, toile page 30, N7) : compter ses essais par cote, sans dire quel bloc. Aucun DOM.
//
// Chaque essai compté est un passage sans bloc, marqué `enGros` : il entre dans la pyramide, l'intensité et la charge,
// comme les autres ; dans le niveau, qui demande des blocs différents, seulement ceux dits « nouveaux »
// (1.14, Q543 ; la règle de `cleVoie`).

import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** `neufs` : parmi les réussis, des blocs jamais faits (1.14). @typedef {{cote: string, ok: number, essais: number, neufs?: number}} Ligne */

export const MAX_GROS = 60;

/** Les passages « En gros » d'une séance. @param {Element[]} passages */
export const lesGros = passages => passages.filter(p => !estSupprime(p) && lire(p, 'enGros', false));

/**
 * Une ligne par cote, dans l'ordre des cotes ; `ordre` : de la plus facile à la plus dure.
 * @param {Element[]} passages
 * @param {string[]} ordre
 * @returns {Ligne[]}
 */
export function lignesDe(passages, ordre) {
  /** @type {Map<string, Ligne>} */
  const m = new Map();
  for (const p of lesGros(passages)) {
    const c = String(lire(p, 'cote', '')),
      x = m.get(c) ?? { cote: c, ok: 0, essais: 0 };
    x.essais++;
    if (lire(p, 'resultat') === 'ok') {
      x.ok++;
      if (lire(p, 'nouveau', false)) x.neufs = (x.neufs ?? 0) + 1;
    }
    m.set(c, x);
  }
  return ranger([...m.values()], ordre);
}

/** @param {Ligne[]} l @param {string[]} ordre */
export const ranger = (l, ordre) => {
  const i = (/** @type {string} */ c) => {
    const k = ordre.indexOf(c);
    return k < 0 ? 999 : k;
  };
  return [...l].sort((a, b) => i(a.cote) - i(b.cote));
};

/**
 * On essaie au moins autant de fois qu'on réussit : les essais montent tout seuls ; jamais plus de nouveaux que de réussis.
 * @param {Ligne} l
 * @param {'ok'|'essais'|'neufs'} k
 * @param {number} n
 * @returns {Ligne}
 */
export function regler(l, k, n) {
  const v = Math.max(0, Math.min(MAX_GROS, Math.round(n)));
  if (k === 'neufs') return { ...l, neufs: Math.min(v, l.ok) };
  if (k === 'ok' && l.neufs) l = { ...l, neufs: Math.min(v, l.neufs) };
  return k === 'ok' ? { ...l, ok: v, essais: Math.max(l.essais, v) } : { ...l, essais: Math.max(v, l.ok) };
}

/**
 * Les trois nombres d'une cote (1.16, Q554) : blocs refaits, nouveaux, ratés. Les données ne changent pas.
 * @param {Ligne} l
 */
export const trois = l => ({
  refaits: l.ok - Math.min(l.ok, l.neufs ?? 0),
  nouveaux: Math.min(l.ok, l.neufs ?? 0),
  rates: l.essais - l.ok
});

/** @typedef {keyof ReturnType<typeof trois>} Nombre */

/**
 * La ligne d'une cote d'après ses trois nombres.
 * @param {string} cote
 * @param {{refaits: number, nouveaux: number, rates: number}} t
 * @returns {Ligne}
 */
export const ligneDe = (cote, t) => {
  const n = (/** @type {number} */ x) => Math.max(0, Math.min(MAX_GROS, Math.round(x))),
    ok = n(t.refaits) + n(t.nouveaux);
  return { cote, ok, essais: ok + n(t.rates), neufs: n(t.nouveaux) };
};

/**
 * Ce qu'il faut écrire pour passer de ce qui est noté à ce qui est compté : on ne touche qu'à la différence.
 * @param {Element[]} passages ceux de la séance @param {Ligne[]} voulu
 * @returns {{ajouter: Array<{cote: string, resultat: 'ok'|'echec', nouveau?: boolean}>, retirer: Element[]}}
 */
export function difference(passages, voulu) {
  /** @type {Array<{cote: string, resultat: 'ok'|'echec', nouveau?: boolean}>} */
  const plus = [];
  /** @type {Element[]} */
  const moins = [];
  const gros = lesGros(passages),
    cotes = new Set([...gros.map(p => String(lire(p, 'cote', ''))), ...voulu.map(l => l.cote)]);
  for (const cote of cotes) {
    const l = voulu.find(x => x.cote === cote) ?? { ok: 0, essais: 0, neufs: 0 },
      neufs = Math.min(l.ok, l.neufs ?? 0);
    for (const [resultat, nouveau, n] of /** @type {const} */ ([
      ['ok', true, neufs],
      ['ok', false, l.ok - neufs],
      ['echec', false, l.essais - l.ok]
    ])) {
      // celui qui porte une phrase part en dernier
      const phrase = (/** @type {Element} */ p) => (lire(p, 'phrase', '') ? 0 : 1);
      const ici = gros
        .filter(
          p =>
            String(lire(p, 'cote', '')) === cote &&
            (lire(p, 'resultat') === 'ok') === (resultat === 'ok') &&
            (resultat !== 'ok' || Boolean(lire(p, 'nouveau', false)) === nouveau)
        )
        .sort((a, b) => phrase(a) - phrase(b));
      for (let i = ici.length; i < n; i++) plus.push({ cote, resultat, ...(nouveau ? { nouveau } : {}) });
      moins.push(...ici.slice(n));
    }
  }
  return { ajouter: plus, retirer: moins };
}

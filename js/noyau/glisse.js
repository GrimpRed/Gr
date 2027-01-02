// La fenêtre du niveau, avancée jour après jour sans tout relire (1.16) : 20 ans de carnet, même « depuis le début ». Aucun DOM.
// Les instants demandés doivent aller en croissant ; pour un seul instant, `stats.js` lit la fenêtre d'un coup.

import { debutFenetre } from './regleniveau.js';

/** @typedef {import('./regleniveau.js').Regle} Regle */
/** @typedef {{t: number, r: number, ok: boolean, bloc: string, salle: string}} Passage */

/**
 * @param {Passage[]} l dans l'ordre du temps
 * @param {Regle} g
 * @param {(x: Passage) => void} entre
 * @param {(x: Passage) => void} sort
 * @returns {(t: number) => void}
 */
function curseur(l, g, entre, sort) {
  let i = 0,
    j = 0;
  return t => {
    const de = debutFenetre(g, t);
    while (j < l.length && l[j].t <= t) entre(l[j++]);
    while (i < j && l[i].t < de) sort(l[i++]);
  };
}

/**
 * Les blocs différents réussis, chacun à son meilleur rang.
 * @param {Passage[]} l les réussites
 * @param {Regle} g
 */
export function reussisQuiGlissent(l, g) {
  /** @type {Map<string, {bloc: string, salle: string, r: number, n: Map<number, number>}>} */
  const blocs = new Map();
  /** @type {number[]} combien de blocs à chaque rang */
  const combien = [];
  const bouger = (/** @type {Passage} */ x, /** @type {1|-1} */ de) => {
    const b = blocs.get(x.bloc) ?? { bloc: x.bloc, salle: x.salle, r: -1, n: new Map() };
    b.n.set(x.r, (b.n.get(x.r) ?? 0) + de);
    if (!b.n.get(x.r)) b.n.delete(x.r);
    const r = Math.max(-1, ...b.n.keys());
    if (r !== b.r) {
      if (b.r >= 0) combien[b.r]--;
      if (r >= 0) combien[r] = (combien[r] ?? 0) + 1;
      b.r = r;
    }
    if (r >= 0) blocs.set(x.bloc, b);
    else blocs.delete(x.bloc);
  };
  return {
    aller: curseur(
      l,
      g,
      x => bouger(x, 1),
      x => bouger(x, -1)
    ),
    /** Le rang du n-ième bloc le plus dur, -1 s'il n'y en a pas assez. */
    rang() {
      let reste = g.n;
      for (let r = combien.length - 1; r >= 0; r--) if ((reste -= combien[r] ?? 0) <= 0) return r;
      return -1;
    },
    liste: () => [...blocs.values()]
  };
}

/**
 * Essais et réussites à chaque rang, sur les blocs déjà réussis seulement.
 * @param {Passage[]} l les essais
 * @param {Regle} g
 */
export function tauxQuiGlisse(l, g) {
  /** @type {Map<string, {ok: number, rangs: Map<number, {ok: number, essais: number}>}>} */
  const blocs = new Map();
  /** @type {Map<number, {ok: number, essais: number}>} */
  const total = new Map();
  const ajouter = (
    /** @type {Map<number, {ok: number, essais: number}>} */ m,
    /** @type {number} */ r,
    /** @type {number} */ ok,
    /** @type {number} */ essais
  ) => {
    const e = m.get(r) ?? { ok: 0, essais: 0 };
    m.set(r, { ok: e.ok + ok, essais: e.essais + essais });
  };
  const bouger = (/** @type {Passage} */ x, /** @type {1|-1} */ de) => {
    const b = blocs.get(x.bloc) ?? { ok: 0, rangs: new Map() },
      ok = x.ok ? de : 0,
      avant = b.ok > 0;
    blocs.set(x.bloc, b);
    if (x.bloc) b.ok += ok;
    ajouter(b.rangs, x.r, ok, de);
    const apres = b.ok > 0;
    if (avant && apres) ajouter(total, x.r, ok, de);
    // une première réussite fait compter tous les essais de ce bloc ; la dernière qui sort les retire
    else if (apres) for (const [r, e] of b.rangs) ajouter(total, r, e.ok, e.essais);
    else if (avant) for (const [r, e] of b.rangs) ajouter(total, r, -(e.ok - (r === x.r ? ok : 0)), -(e.essais - (r === x.r ? de : 0)));
  };
  return {
    aller: curseur(
      l,
      g,
      x => bouger(x, 1),
      x => bouger(x, -1)
    ),
    a: (/** @type {number} */ r) => total.get(r) ?? { ok: 0, essais: 0 }
  };
}

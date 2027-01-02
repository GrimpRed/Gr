// Ce qu'on dit d'un feu vert (Gᴿ 1.17, R94) : ce qui manque, le plus proche, le jour où il s'est allumé, ce qu'une séance a fait
// avancer. Le calcul d'un feu reste dans plan.js. Aucun DOM ; rien n'est écrit ici.

import { lire } from './modele.js';
import { etatFeu, finCycle } from './plan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./plan.js').Feu} Feu */
/** @typedef {ReturnType<typeof etatFeu>} Etat */
/** @typedef {NonNullable<Parameters<typeof etatFeu>[4]>} DuCycle */

/** Combien de feux manquent encore pour que la règle soit tenue. @param {Feu[]} feux @param {boolean[]} verts @param {{facultatifs: number}|null} regle */
export function manquePourRegle(feux, verts, regle) {
  const fac = verts.filter((_, i) => !feux[i].obligatoire),
    besoin = regle ? Math.min(fac.length, Math.max(0, regle.facultatifs)) : fac.length;
  return feux.filter((f, i) => f.obligatoire && !verts[i]).length + Math.max(0, besoin - fac.filter(Boolean).length);
}

/**
 * Le feu le plus proche de s'allumer, parmi ceux qui se comptent ; sinon le premier qui reste. Jamais un feu de douleur (1.12) : Ma
 * journée ne nomme pas le corps. −1 : rien à dire.
 * @param {Feu[]} feux @param {Etat[]} etats
 */
export function plusProche(feux, etats) {
  const l = feux.map((f, i) => ({ f, i, e: etats[i] })).filter(x => !x.e.atteint && x.f.type !== 'douleur'),
    part = (/** @type {Etat} */ e) => (e.requis ? (e.fait ?? 0) / e.requis : -1);
  return l.sort((a, b) => part(b.e) - part(a.e) || a.i - b.i)[0]?.i ?? -1;
}

/**
 * Le jour où un feu s'est allumé : seulement pour ceux qui ne peuvent plus s'éteindre (compter depuis le début du cycle) ; 0 sinon.
 * @param {Feu} f @param {Element[]} passages @param {(id: string) => Element|undefined} trouver @param {number} maintenant @param {DuCycle} cy
 */
export function allumeLe(f, passages, trouver, maintenant, cy) {
  if (f.type === 'objectif') return Number(lire(trouver(f.objectif) ?? /** @type {any} */ ({ champs: {} }), 'atteintLe', 0));
  const compte = f.type === 'seances' || (f.type === 'cote' && f.depuis === 'cycle' && !f.taux);
  if (!compte) return 0;
  const quand = (/** @type {Element[]} */ l, /** @type {string} */ c) =>
    l.map(e => Number(lire(e, c, 0))).filter(t => t >= cy.debut && t <= maintenant);
  const t = (f.type === 'seances' ? quand(cy.seances, 'fin') : quand(passages, 'heure')).sort((a, b) => a - b),
    vert = (/** @type {number} */ x) =>
      etatFeu(f, passages, trouver, x, { ...cy, seances: cy.seances.filter(s => Number(lire(s, 'fin', 0)) <= x) }).atteint;
  let a = 0,
    b = t.length - 1;
  if (b < 0 || !vert(t[b])) return 0;
  while (a < b) {
    const m = (a + b) >> 1;
    if (vert(t[m])) b = m;
    else a = m + 1;
  }
  return t[a];
}

/**
 * Les feux qu'une séance a fait avancer : ceux qui se comptent, avec et sans elle.
 * @param {Element} seance @param {Feu[]} feux @param {Element[]} passages @param {(id: string) => Element|undefined} trouver
 * @param {DuCycle} cy
 * @returns {Array<{i: number, avant: Etat, apres: Etat}>}
 */
export function avances(seance, feux, passages, trouver, cy) {
  const fin = Number(lire(seance, 'fin', 0)) || Date.now(),
    a = Math.min(cy.fin, fin + 36e5), // un essai noté juste après la fin compte encore
    jusque = (/** @type {Element[]} */ l) => l.filter(s => Number(lire(s, 'fin', 0)) <= a),
    siens = passages.filter(p => lire(p, 'seance', '') !== seance.id);
  return feux.flatMap((f, i) => {
    if (f.type !== 'cote' && f.type !== 'seances') return [];
    const apres = etatFeu(f, passages, trouver, a, { ...cy, seances: jusque(cy.seances) }),
      avant = etatFeu(f, siens, trouver, a, { ...cy, seances: jusque(cy.seances).filter(s => s.id !== seance.id) });
    return (apres.fait ?? 0) > (avant.fait ?? 0) || (apres.atteint && !avant.atteint) ? [{ i, avant, apres }] : [];
  });
}

/** Le cycle construit, avec des feux, qui contient ce moment. @param {Element[]} cycles @param {number} t */
export const cycleDuJour = (cycles, t) =>
  cycles.find(
    c =>
      !lire(c, 'aConstruire', false) &&
      Number(lire(c, 'debut', 0)) <= t &&
      t < finCycle(c) &&
      /** @type {Feu[]} */ (lire(c, 'feux', [])).length
  );

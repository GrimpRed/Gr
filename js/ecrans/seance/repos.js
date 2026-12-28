// Le repos entre deux essais : sa durée par activité, et s'il part tout seul.

import { nombres, roue } from '../commun/roue.js';

/** Repos par défaut d'une activité, en minutes (Q148 : Bloc 3, Voie 5, Prépa 1, Course 2 ; réglable). @param {string} act */
export function reposParDefaut(act) {
  return Number(localStorage.getItem('gr-repos-' + act)) || { bloc: 3, voie: 5, maison: 1, course: 2, competition: 5 }[act] || 3;
}

/** @param {string} act @param {number} n */
export function fixerRepos(act, n) {
  localStorage.setItem('gr-repos-' + act, String(n));
}

export const reposAuto = () => localStorage.getItem('gr-repos-auto') !== 'non';

/** @param {boolean} oui */
export const fixerReposAuto = oui => localStorage.setItem('gr-repos-auto', oui ? 'oui' : 'non');

/**
 * Un repos en minutes et secondes, sans liste fermée (1.5.1).
 * @param {string} titre
 * @param {number} m minutes
 * @param {(m: number) => void} ok
 * @param {string} [aide]
 */
export function roueRepos(titre, m, ok, aide) {
  const s = Math.round(m * 60);
  roue(
    titre,
    [
      { valeurs: nombres(0, 30, 1, n => `${n} min`), choix: Math.floor(s / 60) },
      { valeurs: nombres(0, 45, 15, n => `${String(n).padStart(2, '0')} s`), choix: (Math.round((s % 60) / 15) * 15) % 60 }
    ],
    ([a, b]) => ok(Math.max(15, Number(a) * 60 + Number(b)) / 60),
    { aide }
  );
}

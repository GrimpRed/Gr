// Le repos entre deux essais : sa durée par activité, et s'il part tout seul.

import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { nombres, roue } from '../commun/roue.js';

const X = T.seance;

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

const cles = (/** @type {string} */ id) => ({ fin: 'repos-' + id, total: 'repos-total-' + id, sonne: 'repos-sonne-' + id });

/** Le repos d'une séance démarre maintenant. @param {string} id @param {number} ms */
export function lancerRepos(id, ms) {
  const c = cles(id);
  sessionStorage.setItem(c.fin, String(Date.now() + ms));
  sessionStorage.setItem(c.total, String(ms));
  sessionStorage.removeItem(c.sonne);
}

/** Dix minutes après la fin, « À toi » n'a plus rien à dire. */
const PERIME = -600_000;

/** Ce qui reste du repos (ms, négatif quand il est fini) ; null : aucun. @param {string} id */
export function resteRepos(id) {
  const fin = Number(sessionStorage.getItem(cles(id).fin) || 0),
    reste = fin - Date.now();
  return fin && reste >= PERIME ? reste : null;
}

/** @param {string} id */
export function oublierRepos(id) {
  sessionStorage.removeItem(cles(id).fin);
  sessionStorage.removeItem(cles(id).sonne);
}

/** Le bip de fin est-il déjà parti ? @param {string} id */
export const reposSonne = id => Boolean(sessionStorage.getItem(cles(id).sonne));

/** @param {string} id */
export const sonnerRepos = id => sessionStorage.setItem(cles(id).sonne, 'oui');

/**
 * 1.11 (RS19) : changer la durée du repos en cours, sans perdre le temps déjà passé. Rien si aucun repos ne court.
 * @param {string} id
 * @param {(total: number) => number} f la durée voulue, d'après l'actuelle (ms)
 */
export function changerRepos(id, f) {
  const c = cles(id),
    fin = Number(sessionStorage.getItem(c.fin) || 0),
    total = Number(sessionStorage.getItem(c.total) || 0);
  if (fin <= Date.now() || !total) return;
  const n = Math.max(15_000, f(total));
  sessionStorage.setItem(c.fin, String(fin - total + n));
  sessionStorage.setItem(c.total, String(n));
}

/**
 * 1.11 (RS18) : toucher le temps du repos. Plus ou moins 30 s pour celui-ci seulement, ou la durée habituelle de cette activité.
 * @param {string} id
 * @param {string} act
 * @param {() => void} apres
 */
export function panneauRepos(id, act, apres) {
  panneau(X.reposBtn, fermer => {
    const pas = (/** @type {number} */ s) => () => {
      changerRepos(id, t => t + s * 1000);
      fermer();
      apres();
    };
    return [
      h('span.etiquette', X.ceRepos),
      h('div.rangee', h('button.btn', { on: { click: pas(-30) } }, X.moins30), h('button.btn', { on: { click: pas(30) } }, X.plus30)),
      h(
        'button.ligne',
        {
          'data-nom': 'repos-pour-tous',
          on: {
            click: () => {
              fermer();
              roueRepos(T.minuteur.repos, reposParDefaut(act), n => {
                fixerRepos(act, n);
                changerRepos(id, () => n * 60_000);
                apres();
              });
            }
          }
        },
        h('span.lib', X.reposPourTous, h('span.petit', X.reposPourTousAide)),
        h('span.val', X.minutes(reposParDefaut(act))),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    ];
  });
}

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

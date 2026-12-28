// Thème : Auto (comme le téléphone), Clair ou Sombre. Le choix n'est pas une
// donnée personnelle : il est gardé en clair pour colorer l'écran de déverrouillage.

import { ecrireMeta, lireMeta } from '../stockage/base.js';

/** @typedef {'auto'|'clair'|'sombre'} Theme */

/** @param {Theme} t */
export function appliquer(t) {
  // 0.6.5 (S1) : le thème est toujours écrit sur <html> (Auto résolu ici, et à chaque changement du
  // téléphone, voir app.js) ; le style n'a donc qu'une seule définition du sombre.
  const sombre = t === 'sombre' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', sombre ? 'sombre' : 'clair');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sombre ? '#1C1815' : '#EDE3D3');
}

/** 1.5.1 (N6) : la taille du texte ; un réglage de ce téléphone, sans donnée personnelle. */
export const TAILLES = /** @type {const} */ (['normal', 'grand', 'tres-grand']);

export function taille() {
  const t = localStorage.getItem('gr-texte') ?? '';
  return TAILLES.includes(/** @type {any} */ (t)) ? /** @type {typeof TAILLES[number]} */ (t) : 'normal';
}

export function appliquerTaille() {
  document.documentElement.setAttribute('data-texte', taille());
}

/** @param {typeof TAILLES[number]} t */
export function choisirTaille(t) {
  localStorage.setItem('gr-texte', t);
  appliquerTaille();
}

/** @returns {Promise<Theme>} */
export async function lire() {
  return (await lireMeta('theme')) ?? 'auto';
}

/** @param {Theme} t */
export async function choisir(t) {
  await ecrireMeta('theme', t);
  appliquer(t);
}

/** 1.7.2 (AC18) : après « Tout effacer », plus aucune trace de l'app sur l'appareil (réglages, dernière erreur). */
export function toutOublier() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('gr-')) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {
    /* rien à oublier */
  }
}

// La session : qui écrit (carnet et auteur), et les raccourcis pour créer ou
// modifier un élément puis l'enregistrer chiffré.

import { creer, modifier } from './noyau/modele.js';
import { lireMeta } from './stockage/base.js';
import * as coffre from './stockage/coffre.js';

/** @typedef {import('./noyau/modele.js').Element} Element */
/** @typedef {import('./noyau/modele.js').TypeElement} TypeElement */

/** Le carnet du propriétaire du téléphone (celui qui écrit). @type {string} */
let proprio = '';

/** Le carnet affiché (v0.6 : un coach peut ouvrir le carnet d'un grimpeur). @type {string} */
let carnet = '';

export async function chargerSession() {
  proprio = carnet = (await lireMeta('carnet')) ?? '';
}

/** @param {string} c le carnet du propriétaire */
export function fixerCarnet(c) {
  proprio = carnet = c;
}

/** Le carnet affiché : c'est là que tout se lit et s'écrit. */
export function monCarnet() {
  return carnet;
}

/** Le carnet du propriétaire du téléphone. */
export function proprietaire() {
  return proprio;
}

/**
 * 1.5.1 (AU6) : si le téléphone refuse d'écrire, l'app le dit ; l'erreur continue, rien n'est montré comme enregistré.
 * @param {Element} el
 */
async function garder(el) {
  await dire(() => coffre.enregistrer(el));
}

/** @template T @param {() => Promise<T>} f */
async function dire(f) {
  try {
    return await f();
  } catch (e) {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('gr-pas-enregistre'));
    throw e;
  }
}

/** 1.7.2 (AC11) : plusieurs écritures qui vont ensemble : toutes gardées, ou aucune. @template T @param {() => Promise<T>} f */
export const ensemble = f => dire(() => coffre.enUneFois(f));

/**
 * @param {TypeElement} type
 * @param {Record<string, unknown>} valeurs
 */
export async function ajouter(type, valeurs) {
  const el = creer(type, valeurs, { carnet, auteur: proprio });
  await garder(el);
  return el;
}

/**
 * @param {Element} el
 * @param {Record<string, unknown>} valeurs
 */
export async function changer(el, valeurs) {
  // 1.7.2 (AC22) : toujours depuis la dernière version gardée, pas depuis celle que l'écran avait en mémoire
  const nouveau = modifier(coffre.trouver(el.id) ?? el, valeurs, { auteur: proprio });
  await garder(nouveau);
  return nouveau;
}

/** La séance en cours de ce carnet (au plus une), ou undefined. */
export function seanceEnCours() {
  return coffre.liste('seance').find(s => s.carnet === carnet && !s.champs.fin?.v);
}

/**
 * Supprime des éléments (marque « supprimé », D3) et renvoie de quoi les rétablir
 * (F2 : « Annuler » pendant 5 s après une suppression).
 * @param {Element[]} els
 * @returns {Promise<() => Promise<void>>}
 */
export async function supprimer(els) {
  const ids = els.map(e => e.id);
  await ensemble(async () => {
    for (const e of els) await changer(e, { supprime: true });
  });
  for (const e of els) if (e.type === 'seance') await coffre.garderBilan(e.id, null);
  return () =>
    ensemble(async () => {
      for (const id of ids) {
        const e = coffre.trouver(id);
        if (e) await changer(e, { supprime: false });
      }
    });
}

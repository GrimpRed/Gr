// La session : qui écrit (carnet et auteur), et les raccourcis pour créer ou
// modifier un élément puis l'enregistrer chiffré.

import { lireMeta } from './stockage/base.js';
import * as coffre from './stockage/coffre.js';
import { creer, modifier } from './noyau/modele.js';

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
export function fixerCarnet(c) { proprio = carnet = c; }

/** Le carnet affiché : c'est là que tout se lit et s'écrit. */
export function monCarnet() { return carnet; }
/** Le carnet du propriétaire du téléphone. */
export function proprietaire() { return proprio; }
/** Le coach ouvre le carnet d'un grimpeur (ou revient au sien). @param {string} c */
export function choisirCarnet(c) { carnet = c || proprio; }
/** 1.5.1 (AU6) : si le téléphone refuse d'écrire, l'app le dit ; l'erreur continue, rien n'est montré comme enregistré. @param {Element} el */
async function garder(el) {
  try { await coffre.enregistrer(el); } catch (e) { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('gr-pas-enregistre')); throw e; }
}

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
  const nouveau = modifier(el, valeurs, { auteur: proprio });
  await garder(nouveau);
  return nouveau;
}

/**
 * Crée un élément dans le carnet du propriétaire (identité, liens, registre du coach),
 * quel que soit le carnet affiché.
 * @param {TypeElement} type
 * @param {Record<string, unknown>} valeurs
 */
export async function ajouterChezMoi(type, valeurs) {
  const el = creer(type, valeurs, { carnet: proprio, auteur: proprio });
  await garder(el);
  return el;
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
  for (const e of els) await changer(/** @type {Element} */ (coffre.trouver(e.id) ?? e), { supprime: true });
  return async () => { for (const id of ids) { const e = coffre.trouver(id); if (e) await changer(e, { supprime: false }); } };
}

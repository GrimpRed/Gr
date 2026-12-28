// Le nom et l'initiale de chaque activité, et ce qu'une séance a noté en plus, en mots. Les règles sont dans
// noyau/activites.js.

import { BASE, couleurValide, formeInitiale, initialeLibre, NOTE, reglageDe, vivants } from '../noyau/activites.js';
import { lire } from '../noyau/modele.js';
import { T } from '../textes.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/activites.js').Trouver} Trouver */
/** @typedef {import('../noyau/activites.js').Activite} Activite */

/**
 * Toutes les activités, masquées comprises : celles rangées à la main d'abord, à leur place (Q433), puis les quatre de base
 * et celles à soi dans l'ordre de leur création. L'ordre ne change jamais seul (Q413.2). Une initiale choisie est gardée
 * telle quelle ; les autres sont proposées par l'app, sans jamais en doubler une.
 * @param {Element[]} elements @returns {Activite[]}
 */
export function activites(elements) {
  const base = BASE.map(cle => {
    const e = reglageDe(elements, cle);
    return {
      cle,
      nom: T.seance.activites[cle],
      initiale: T.seance.activites[cle].slice(0, 1),
      couleur: cle,
      distance: Boolean(NOTE[cle].distance),
      denivele: false,
      etapes: Boolean(NOTE[cle].etapes),
      nombre: '',
      unite: '',
      charge: true,
      masquee: Boolean(e && lire(e, 'masquee', false)),
      amoi: false,
      id: e?.id ?? ''
    };
  });
  const prises = new Set([...base.map(b => b.initiale), T.seance.activites.tests.slice(0, 1)]);
  const siennes = vivants(elements)
    .filter(e => e.type === 'activite' && !lire(e, 'base', ''))
    .sort((a, b) => a.id.localeCompare(b.id));
  const choisie = (/** @type {Element} */ e) => formeInitiale(String(lire(e, 'initiale', '')));
  for (const e of siennes) if (choisie(e)) prises.add(choisie(e));
  const amoi = siennes.map(e => {
    const nom = String(lire(e, 'nom', '')).trim() || T.activites.sansNom;
    const initiale = choisie(e) || initialeLibre(nom, prises);
    prises.add(initiale);
    return {
      cle: e.id,
      nom,
      initiale,
      couleur: couleurValide(lire(e, 'couleur', '')),
      distance: Boolean(lire(e, 'distance', false)),
      denivele: Boolean(lire(e, 'denivele', false)),
      etapes: Boolean(lire(e, 'etapes', false)),
      nombre: String(lire(e, 'nombre', '')),
      unite: String(lire(e, 'unite', '')),
      charge: Boolean(lire(e, 'charge', true)),
      masquee: Boolean(lire(e, 'masquee', false)),
      amoi: true,
      id: e.id
    };
  });
  const l = [...base, ...amoi],
    par = new Map(vivants(elements).map(e => [e.id, e]));
  const rang = (/** @type {Activite} */ a) => {
    const e = par.get(a.id),
      r = e ? Number(lire(e, 'rang', 0)) : 0;
    return r > 0 ? r : Infinity;
  };
  return l
    .map((a, i) => ({ a, i, r: rang(a) }))
    .sort((x, y) => (x.r === y.r ? x.i - y.i : x.r - y.r))
    .map(x => x.a);
}

/**
 * Le nom d'une activité, même masquée ou supprimée.
 * @param {string} cle
 * @param {Trouver} trouver
 */
export function nomActivite(cle, trouver) {
  const app = /** @type {Record<string, string>} */ (T.seance.activites)[cle];
  if (app) return app;
  const e = trouver(cle);
  return e?.type === 'activite' ? String(lire(e, 'nom', '')) || T.activites.sansNom : T.activites.inconnue;
}

/**
 * Les clés des activités qui ne comptent pas dans la charge (Q413.3 : le réglage vaut aussi pour le passé).
 * @param {Element[]} elements
 * @returns {Set<string>}
 */
export const horsCharge = elements =>
  new Set(
    activites(elements)
      .filter(a => !a.charge)
      .map(a => a.cle)
  );

/**
 * Ce qu'une séance a noté en plus de la durée et de l'effort, en mots.
 * @param {Element} s
 * @param {Activite|undefined} a
 * @returns {string[]}
 */
export function detailsSeance(s, a) {
  const A = T.activites,
    v = (/** @type {string} */ k) => String(lire(s, k, '') ?? '').trim();
  return [
    v('distance') && (!a || a.distance) ? A.km(v('distance')) : '',
    v('denivele') && a?.denivele ? A.metres(v('denivele')) : '',
    v('nombre') && a?.nombre ? A.leNombre(a.nombre, v('nombre'), a.unite) : ''
  ].filter(Boolean);
}

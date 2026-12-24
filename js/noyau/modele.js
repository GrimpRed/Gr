// Modèle de données (D3) : chaque élément porte son identifiant, son carnet,
// son auteur, et pour chaque champ la date de sa dernière modification.
// La suppression est une marque, jamais un effacement (pour la fusion).

import { nouvelId } from './ids.js';

/** Version du format, écrite dans chaque sauvegarde et chaque échange. */
export const FORMAT = 1;

/**
 * Types de Gᴿ. 0.1 : le socle et la salle ; 0.2 : le plan (coach, cycle, prévue, modèle, minuteur) ;
 * 0.3 : le cap (objectif), les mesures (valeur d'un test à une date) et les bilans écrits (saison).
 * 1.1 : test (à soi, ou un test de l'app changé), épisode de blessure (santé), fiche (exercice : suivi, version à soi).
 * Les autres (falaise, compétition, journal de vie…) arrivent avec leurs versions (D7 nouveau).
 * @typedef {'profil'|'salle'|'secteur'|'bloc'|'seance'|'passage'|'douleur'|'projet'|'jour'|'coach'|'cycle'|'prevue'|'modele'|'minuteur'|'objectif'|'mesure'|'bilan'|'test'|'episode'|'fiche'} TypeElement
 */

/**
 * @typedef {Object} Champ
 * @property {unknown} v  valeur
 * @property {number} t   date de modification (ms)
 * @property {string} a   auteur de la modification
 */

/**
 * @typedef {Object} Element
 * @property {string} id
 * @property {TypeElement} type
 * @property {string} carnet   identifiant du carnet propriétaire
 * @property {string} auteur   qui l'a créé
 * @property {Record<string, Champ>} champs
 */

/**
 * Famille de chaque type (D3) : journal (ce que l'athlète note), plan (ce qu'il prévoit, 0.2 ;
 * séparé du journal : effacer un plan n'efface aucune séance) ou commun (lieux, publics).
 */
export const FAMILLE = /** @type {const} */ ({
  profil: 'journal', seance: 'journal', passage: 'journal', douleur: 'journal', projet: 'journal', jour: 'journal',
  mesure: 'journal', bilan: 'journal', test: 'journal', episode: 'journal', fiche: 'journal',
  coach: 'plan', cycle: 'plan', prevue: 'plan', modele: 'plan', minuteur: 'plan', objectif: 'plan',
  salle: 'commun', secteur: 'commun', bloc: 'commun'
});

/**
 * Une seule liste des données de santé (A10, D3 et D13) : types entiers et champs.
 * Elle sert au bilan montré (plus tard) et à l'écran d'export, qui le dit.
 */
export const SANTE = { types: new Set(['douleur', 'jour', 'mesure', 'bilan', 'episode']), champs: new Set(['appris', 'prochaineFois', 'forme']) };

/**
 * Année de rangement d'un élément (Q246) : 0 pour ce qui ne date pas (profil, lieux,
 * projets, cycles, modèles), sinon l'année de sa date. Elle est gardée en clair dans la base, à côté
 * du chiffré, pour ouvrir une année sans déchiffrer les autres.
 * @param {Element} el
 * @returns {number}
 */
export function anneeDe(el) {
  if (el.type === 'jour') { const d = String(el.champs.date?.v ?? ''); return Number(d.slice(0, 4)) || 0; }
  // 0.2 : une séance prévue se range dans l'année de son jour ; cycles, modèles, coachs et minuteurs ne datent pas
  if (el.type === 'prevue') { const j = Number(el.champs.jour?.v ?? 0); return j ? new Date(j).getFullYear() : 0; }
  // 0.3 : une mesure et un bilan se rangent dans l'année de leur date ; un objectif ne date pas ; 1.1 : un test, un épisode et une fiche non plus
  if (el.type === 'mesure' || el.type === 'bilan') { const d = Number(el.champs.date?.v ?? 0); return d ? new Date(d).getFullYear() : 0; }
  const quand = Number(el.champs.debut?.v ?? el.champs.heure?.v ?? 0);
  if (!quand || !['seance', 'passage', 'douleur'].includes(el.type)) return 0;
  return new Date(quand).getFullYear();
}

/**
 * Crée un élément.
 * @param {TypeElement} type
 * @param {Record<string, unknown>} valeurs
 * @param {{carnet: string, auteur: string, maintenant?: number, id?: string}} ctx
 * @returns {Element}
 */
export function creer(type, valeurs, ctx) {
  const t = ctx.maintenant ?? Date.now();
  /** @type {Record<string, Champ>} */
  const champs = {};
  for (const [k, v] of Object.entries(valeurs)) champs[k] = { v, t, a: ctx.auteur };
  return { id: ctx.id ?? nouvelId(t), type, carnet: ctx.carnet, auteur: ctx.auteur, champs };
}

/**
 * Change des champs ; renvoie un nouvel élément (l'ancien n'est pas touché).
 * @param {Element} el
 * @param {Record<string, unknown>} valeurs
 * @param {{auteur: string, maintenant?: number}} ctx
 * @returns {Element}
 */
export function modifier(el, valeurs, ctx) {
  const t = ctx.maintenant ?? Date.now();
  const champs = { ...el.champs };
  for (const [k, v] of Object.entries(valeurs)) champs[k] = { v, t, a: ctx.auteur };
  return { ...el, champs };
}

/**
 * Marque un élément comme supprimé.
 * @param {Element} el
 * @param {{auteur: string, maintenant?: number}} ctx
 */
export function supprimer(el, ctx) {
  return modifier(el, { supprime: true }, ctx);
}

/**
 * Valeur d'un champ.
 * @template T
 * @param {Element} el
 * @param {string} nom
 * @param {T} [defaut]
 * @returns {T}
 */
export function lire(el, nom, defaut) {
  const c = el.champs[nom];
  return /** @type {T} */ (c === undefined ? defaut : c.v);
}

/** @param {Element} el */
export function estSupprime(el) {
  return lire(el, 'supprime', /** @type {boolean} */ (false)) === true;
}

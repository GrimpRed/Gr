// La falaise (Gᴿ 1.2, D15 précisée, Q239, Q352 à Q360). Aucun DOM ; rien n'est écrit ici.
//
// Éléments (publics, famille « commun ») :
// - site    : {nom, roche, orientation, approche (min), corde (m), acces (texte), archive}
// - secteur : {salle (id du site), nom, orientation, approche (min), ordre} ; pas de discipline : voies et blocs ensemble
// - ligne   : une voie ou un bloc : {salle (id du site), secteur, discipline, nom, niveau (cote du topo, telle quelle),
//             longueur (m), degaines, inclinaison, ordre, archive}. 1.5 (Q429) : une grande voie a en plus « longueurs »,
//             une liste de {cote, longueur (m)} ; son « niveau » est alors sa longueur la plus dure. Un passage y porte le
//             numéro de sa longueur (1, 2, 3…) et « tete » ou « second » comme assurage.
// Un passage en falaise désigne sa ligne par « bloc », comme en salle, et porte : falaise, assurage (tete · moulinette),
// style ('a-vue' · 'flash' · '' = pas répondu), pointHaut (n° de dégaine, ou 'top').

import { coteTopo, INCLINAISONS, rang } from './echelles.js';
import { CLES_INTERDITES } from './fusion.js';
import { estSupprime, lire } from './modele.js';
import { angleDe } from './pan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'a-vue'|'flash'|'premier'|'travail'|'moulinette'} Style */
/** @typedef {{cote: string, longueur: number}} Longueur */

export const ROCHES = /** @type {const} */ (['calcaire', 'gres', 'granite', 'conglomerat', 'schiste', 'autre']);

export const ORIENTATIONS = /** @type {const} */ (['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']);

export const METEOS = /** @type {const} */ (['soleil', 'nuages', 'vent', 'froid', 'chaud', 'pluie']);

export const ROCHERS = /** @type {const} */ (['sec', 'humide', 'patine']);

export const PEAUX = /** @type {const} */ (['bonne', 'usee', 'abimee']);

const jour = (/** @type {number} */ t) => new Date(t).toDateString();

/** Les passages encore là, du plus ancien au plus récent. @param {Element[]} ps */
const enOrdre = ps =>
  ps.filter(p => !estSupprime(p)).sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)) || a.id.localeCompare(b.id));

// ---- Les grandes voies (1.5, Q429) ----
export const MAX_LONGUEURS = 40;

/**
 * Les longueurs d'une grande voie ; vide pour une voie d'une seule longueur.
 * @param {Element|undefined} l
 * @returns {Longueur[]}
 */
export const longueursDe = l => {
  const x = l ? lire(l, 'longueurs', /** @type {any} */ ([])) : [];
  return Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : [];
};

export const estGrandeVoie = (/** @type {Element|undefined} */ l) => longueursDe(l).length > 0;

/** Le numéro de la longueur d'un passage (0 : une voie d'une seule longueur). @param {Element} p */
export const numeroDe = p => Number(lire(p, 'longueur', 0)) || 0;

/** Ce qui distingue une voie d'une autre dans un compte : chaque longueur est une voie à part. @param {Element} p */
// 1.9 (PR14) : sur un pan, chaque inclinaison est un bloc à part
export const cleVoie = p => {
  const b = String(lire(p, 'bloc', '')),
    n = numeroDe(p),
    a = angleDe(p);
  // 1.14 (Q543) : sans bloc précis, une réussite est un bloc refait ; dite « nouveau », c'est un bloc à part
  if (!b) return lire(p, 'nouveau', false) && lire(p, 'resultat') === 'ok' ? `neuf-${p.id}` : '';
  return n ? `${b}#${n}` : a !== null ? `${b}@${a}` : b;
};

/** La cote la plus dure : c'est elle qui range la voie dans le topo. @param {Longueur[]} l */
export const coteMax = l =>
  l
    .map(x => x.cote)
    .filter(Boolean)
    .sort((a, b) => rang('voie', coteTopo('voie', b) ?? '') - rang('voie', coteTopo('voie', a) ?? ''))[0] ?? '';

/** Les mètres en tout. @param {Longueur[]} l */
export const metresEnTout = l => l.reduce((n, x) => n + (Number(x.longueur) || 0), 0);

/**
 * Une cordée : ce qui a été noté sur une grande voie pendant une séance ; la dernière note de chaque longueur compte.
 * @param {Element} ligne @param {Element[]} passages @param {string} seance
 */
export function cordee(ligne, passages, seance) {
  const l = longueursDe(ligne),
    ps = enOrdre(passages).filter(p => String(lire(p, 'seance', '')) === seance && numeroDe(p));
  const notes = l.map((_, i) => ps.filter(p => numeroDe(p) === i + 1).at(-1));
  const suivante = notes.findIndex(p => !p);
  return {
    notes,
    notees: notes.filter(Boolean).length,
    reussies: notes.filter(p => p && lire(p, 'resultat') === 'ok').length,
    suivante: suivante < 0 ? 0 : suivante + 1
  };
}

/**
 * Ce passage est-il une réussite au tout premier essai, à préciser « à vue ou flash » (Q353) ?
 * Tout essai compte, moulinette et « sec » compris ; en moulinette, la question ne se pose pas.
 * @param {Element} p @param {Element[]} passages ceux de la même ligne @param {string} discipline
 */
export function auPremierEssai(p, passages, discipline) {
  return (
    !numeroDe(p) &&
    lire(p, 'resultat') === 'ok' &&
    enOrdre(passages)[0]?.id === p.id &&
    (discipline === 'bloc' || String(lire(p, 'assurage', '')) === 'tete')
  );
}

/**
 * Où on en est sur une ligne, à partir de tous ses passages (projets sur plusieurs jours, Q239).
 * « fait » : réussie en tête (ou réussie, pour un bloc) ; une moulinette réussie est à part (Q354).
 * @param {Element} ligne @param {Element[]} passages
 */
export function bilanLigne(ligne, passages) {
  const d = String(lire(ligne, 'discipline', 'voie'));
  const ps = enOrdre(passages);
  if (estGrandeVoie(ligne)) {
    // 1.5 : faite quand toutes ses longueurs ont été réussies pendant une même séance
    const sorties = [...new Set(ps.map(p => String(lire(p, 'seance', ''))))].map(s => ({ s, c: cordee(ligne, ps, s) }));
    const n = longueursDe(ligne).length,
      faite = sorties.find(x => x.c.reussies === n),
      t = (/** @type {Element|undefined} */ p) => (p ? Number(lire(p, 'heure', 0)) : 0);
    return {
      essais: sorties.length,
      jours: new Set(ps.map(p => jour(t(p)))).size,
      fait: Boolean(faite),
      style: /** @type {Style|''} */ (''),
      enEssais: faite ? sorties.indexOf(faite) + 1 : 0,
      quand: faite ? Math.max(...faite.c.notes.map(t)) : 0,
      pointHaut: /** @type {number|'top'|0} */ (0),
      dernier: t(ps.at(-1)),
      longueurs: { mieux: Math.max(0, ...sorties.map(x => x.c.reussies)), sur: n }
    };
  }
  const enTete = (/** @type {Element} */ p) => d === 'bloc' || String(lire(p, 'assurage', '')) === 'tete';
  const i = ps.findIndex(p => lire(p, 'resultat') === 'ok' && enTete(p));
  const m = ps.findIndex(p => lire(p, 'resultat') === 'ok');
  const k = i >= 0 ? i : m;
  /** @type {Style|''} */
  let style = '';
  if (i === 0) {
    const s = String(lire(ps[0], 'style', ''));
    style = s === 'a-vue' || s === 'flash' ? s : 'premier';
  } else if (i > 0) style = 'travail';
  else if (m >= 0) style = 'moulinette';
  const hauts = ps.filter(p => lire(p, 'resultat') !== 'ok').map(p => lire(p, 'pointHaut', /** @type {number|string} */ (0)));
  const nums = hauts.map(Number).filter(n => n > 0);
  return {
    essais: ps.length,
    jours: new Set(ps.map(p => jour(Number(lire(p, 'heure', 0))))).size,
    fait: i >= 0,
    style,
    /** Essais pour la réussir, le dernier compris (0 si pas réussie). */
    enEssais: k >= 0 ? k + 1 : 0,
    quand: k >= 0 ? Number(lire(ps[k], 'heure', 0)) : 0,
    /** @type {number|'top'|0} le plus haut atteint sans réussir ; 'top' : en haut, avec du repos ou en moulinette */
    pointHaut:
      hauts.includes('top') || ps.some(p => lire(p, 'resultat') === 'sec') || (m >= 0 && i < 0)
        ? 'top'
        : nums.length
          ? Math.max(...nums)
          : 0,
    dernier: ps.length ? Number(lire(ps[ps.length - 1], 'heure', 0)) : 0
  };
}

// ---- Topo partagé (Q239, D4 et P4 : données publiques, en clair) ----
export const FORMAT_TOPO = 'gr-topo';

const ID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

const texte = (/** @type {number} */ n) => (/** @type {unknown} */ v) => (typeof v === 'string' ? v.slice(0, n) : undefined);

const nombre = (/** @type {number} */ max) => (/** @type {unknown} */ v) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : undefined;

const parmi = (/** @type {readonly string[]} */ l) => (/** @type {unknown} */ v) =>
  v === '' || (typeof v === 'string' && l.includes(v)) ? v : undefined;

/** Les longueurs d'une grande voie reçue : bornées, cote et mètres seulement. @param {unknown} v */
const longueurs = v =>
  Array.isArray(v)
    ? v.slice(0, MAX_LONGUEURS).map(x => ({ cote: texte(10)(x?.cote) ?? '', longueur: nombre(200)(x?.longueur) ?? 0 }))
    : undefined;

const id = (/** @type {unknown} */ v) => (v === '' || (typeof v === 'string' && ID.test(v)) ? v : undefined);

/**
 * Tout ce qu'un topo peut contenir, champ par champ. Rien d'autre ne sort et rien d'autre n'entre : ni essai, ni
 * partenaire, ni donnée de santé, ni suppression.
 * @type {Record<string, Record<string, (v: unknown) => unknown>>}
 */
export const CHAMPS_TOPO = {
  site: {
    nom: texte(60),
    roche: parmi(ROCHES),
    orientation: parmi(ORIENTATIONS),
    approche: nombre(600),
    corde: nombre(200),
    acces: texte(1000)
  },
  secteur: { salle: id, nom: texte(60), repere: texte(4), orientation: parmi(ORIENTATIONS), approche: nombre(600), ordre: nombre(100000) },
  ligne: {
    salle: id,
    secteur: id,
    discipline: parmi(['voie', 'bloc']),
    nom: texte(80),
    niveau: texte(10),
    longueur: nombre(2000),
    degaines: nombre(100),
    mouvements: nombre(100),
    inclinaison: parmi(Object.keys(INCLINAISONS)),
    longueurs,
    ordre: nombre(100000)
  }
};

/**
 * Un élément réduit à ses champs de topo, vérifiés.
 * @param {any} e
 * @param {number} maintenant
 * @returns {Element}
 */
function nettoyer(e, maintenant) {
  const permis = CHAMPS_TOPO[e.type];
  /** @type {Record<string, any>} */
  const champs = {};
  for (const [k, c] of Object.entries(e.champs)) {
    const ch = /** @type {any} */ (c);
    if (CLES_INTERDITES.has(k) || !Object.hasOwn(permis, k) || !ch || typeof ch.t !== 'number') continue;
    const v = permis[k](ch.v);
    if (v !== undefined) champs[k] = { v, t: Math.min(ch.t, maintenant), a: '' };
  }
  return /** @type {Element} */ ({ id: e.id, type: e.type, carnet: '', auteur: '', champs });
}

/**
 * Le topo d'un site, en clair : le site, ses secteurs, ses lignes (celles retirées du topo n'y sont pas).
 * Ni le carnet ni l'auteur n'y figurent.
 * @param {Element} site @param {Element[]} secteurs @param {Element[]} lignes
 */
export function exporterTopo(site, secteurs, lignes) {
  const els = [
    site,
    ...secteurs.filter(s => lire(s, 'salle', '') === site.id),
    ...lignes.filter(l => lire(l, 'salle', '') === site.id && !lire(l, 'archive', false))
  ].filter(e => !estSupprime(e));
  for (const e of els) if (!Object.hasOwn(CHAMPS_TOPO, e.type)) throw new Error('élément non partageable : ' + e.type);
  return JSON.stringify({ format: FORMAT_TOPO, version: 1, elements: els.map(e => nettoyer(e, Infinity)) });
}

/**
 * Lit un topo reçu. Le fichier est en clair et peut venir de n'importe qui : un seul site, ses secteurs et ses
 * lignes, des champs connus et bornés ; une date future est ramenée à maintenant ; rien ne peut être supprimé.
 * @param {string} contenu @param {number} [maintenant]
 * @returns {Element[]}
 */
export function lireTopo(contenu, maintenant = Date.now()) {
  /** @type {any} */
  let d;
  try {
    d = JSON.parse(contenu);
  } catch {
    throw new Error('fichier illisible');
  }
  if (!d || d.format !== FORMAT_TOPO || d.version !== 1 || !Array.isArray(d.elements) || d.elements.length > 5000)
    throw new Error("ce n'est pas un topo Gᴿ");
  const sites = d.elements.filter((/** @type {any} */ e) => e?.type === 'site');
  if (sites.length !== 1) throw new Error('le fichier doit contenir un seul site');
  const els = d.elements.map((/** @type {any} */ e) => {
    if (
      !e ||
      typeof e.type !== 'string' ||
      !Object.hasOwn(CHAMPS_TOPO, e.type) ||
      typeof e.id !== 'string' ||
      !ID.test(e.id) ||
      typeof e.champs !== 'object' ||
      !e.champs
    )
      throw new Error('élément refusé');
    const x = nettoyer(e, maintenant);
    if (e.type !== 'site' && lire(x, 'salle', '') !== sites[0].id) throw new Error("élément d'un autre site");
    return x;
  });
  if (
    !String(
      lire(
        els.find((/** @type {Element} */ e) => e.type === 'site'),
        'nom',
        ''
      )
    ).trim()
  )
    throw new Error('site sans nom');
  return els;
}

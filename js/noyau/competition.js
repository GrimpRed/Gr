// La compétition (Gᴿ 1.3, D15 précisée, Q240, Q257, Q374 à Q377). Aucun DOM ; rien n'est écrit ici.
//
// Une compétition est une séance d'activité « competition » :
// {activite, titre, lieu (texte), categorie, format ('bloc' · 'voie' · 'autre'), debut, fin, dernier (dernière note),
//  tours: Tour[], rang, sur (classement), objectifs: id[], prevue, effort, appris (le ressenti : santé, comme les notes)}
// Un bloc garde la suite de ses essais ; ce qui se compte (essais, zone, top) s'en déduit. Une voie garde sa
// hauteur. Les autres n'apparaissent jamais ici : ni adversaire, ni classement d'un autre.

import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'bloc'|'voie'|'autre'} Format */
/** @typedef {'qualif'|'demi'|'finale'} CleTour */
/** @typedef {'top'|'zone'|'rate'} Essai */

/**
 * Une ligne : un bloc (suite d'essais) ou une voie (hauteur, ou top). `cote` est facultative (Q376).
 * @typedef {{suite?: Essai[], hauteur?: string, top?: boolean, cote?: string}} Ligne
 * @typedef {{cle: CleTour, debut: number, fin: number, lignes: Ligne[], texte?: string}} Tour
 */

export const FORMATS = /** @type {const} */ (['bloc', 'voie', 'autre']);

export const TOURS = /** @type {const} */ (['qualif', 'demi', 'finale']);

/** Blocs ou voies proposés au départ d'un tour (on en ajoute et on en retire). */
export const LIGNES_DEPART = /** @type {const} */ ({
  bloc: { qualif: 5, demi: 4, finale: 4 },
  voie: { qualif: 2, demi: 1, finale: 1 },
  autre: { qualif: 0, demi: 0, finale: 0 }
});

/** Une compétition oubliée s'arrête après 8 h sans rien noter : l'attente entre deux tours est longue. */
export const ARRET_COMPETITION_MS = 8 * 3_600_000;

/** @param {Element} s */
export const estCompetition = s => String(lire(s, 'activite', '')) === 'competition';

/** @param {Element} s @returns {Format} */
export const formatDe = s => {
  const f = /** @type {Format} */ (lire(s, 'format', 'bloc'));
  return FORMATS.includes(f) ? f : 'bloc';
};

/** Les tours, dans l'ordre. @param {Element} s @returns {Tour[]} */
export const toursDe = s => [...lire(s, 'tours', /** @type {Tour[]} */ ([]))].sort((a, b) => TOURS.indexOf(a.cle) - TOURS.indexOf(b.cle));

/** @param {Format} f @param {CleTour} cle @returns {Tour} */
export const tourNeuf = (f, cle) => ({ cle, debut: 0, fin: 0, lignes: Array.from({ length: LIGNES_DEPART[f][cle] }, () => ({})) });

/** Remplace un tour (ou l'ajoute). @param {Tour[]} tours @param {Tour} t @returns {Tour[]} */
export const avecTour = (tours, t) =>
  [...tours.filter(x => x.cle !== t.cle), t].sort((a, b) => TOURS.indexOf(a.cle) - TOURS.indexOf(b.cle));

/**
 * Ce qui se compte sur une ligne : essais, n° de l'essai de la zone et du top (0 = pas eue).
 * Un top compte aussi la zone. @param {Ligne} l
 */
export function compteLigne(l) {
  const s = l.suite ?? [];
  const top = s.indexOf('top') + 1;
  const zone = s.findIndex(x => x !== 'rate') + 1;
  return { essais: s.length, zone, top };
}

/** Une ligne sur laquelle rien n'est noté. @param {Ligne} l */
export const ligneVide = l => !(l.suite ?? []).length && !l.hauteur && !l.top && !l.cote;

/** @param {Tour} t @param {Format} f */
export function compteTour(t, f) {
  if (f === 'voie')
    return {
      tops: t.lignes.filter(l => l.top).length,
      zones: 0,
      essaisTop: 0,
      essaisZone: 0,
      notees: t.lignes.filter(l => l.top || l.hauteur).length
    };
  const c = t.lignes.map(compteLigne);
  const tops = c.filter(x => x.top),
    zones = c.filter(x => x.zone);
  return {
    tops: tops.length,
    zones: zones.length,
    essaisTop: tops.reduce((n, x) => n + x.top, 0),
    essaisZone: zones.reduce((n, x) => n + x.zone, 0),
    notees: c.filter(x => x.essais).length
  };
}

/** Un tour où quelque chose est noté, ou commencé. @param {Tour} t */
export const tourRempli = t => t.debut > 0 || Boolean((t.texte ?? '').trim()) || t.lignes.some(l => !ligneVide(l));

/** Le tour en cours (commencé, pas fini). @param {Element} s */
export const tourEnCours = s => toursDe(s).find(t => t.debut > 0 && !t.fin);

/**
 * Temps de compétition (Q377) : la somme des tours ; l'attente entre eux ne compte pas. Un tour resté ouvert
 * finit avec la compétition. @param {Element} s @param {number} [maintenant]
 */
export function dureeTours(s, maintenant = Date.now()) {
  const bout = Number(lire(s, 'fin', 0)) || maintenant;
  return toursDe(s)
    .filter(t => t.debut > 0)
    .reduce((n, t) => n + Math.max(0, (t.fin || bout) - t.debut), 0);
}

/** L'instant de la dernière chose notée. @param {Element} s */
export const derniereNote = s =>
  Math.max(Number(lire(s, 'debut', 0)), Number(lire(s, 'dernier', 0)), ...toursDe(s).flatMap(t => [t.debut, t.fin]));

/**
 * Les réussites d'une compétition qui comptent dans le niveau en salle (Q376) : un top dont la cote est notée.
 * Ce sont des passages calculés, jamais gardés ; chaque bloc ou voie est différent.
 * @param {Element[]} seances @returns {Element[]}
 */
export function passagesCompetition(seances) {
  /** @type {Element[]} */
  const out = [];
  for (const s of seances) {
    if (!estCompetition(s) || estSupprime(s)) continue;
    const f = formatDe(s);
    if (f === 'autre') continue;
    for (const t of toursDe(s))
      t.lignes.forEach((l, i) => {
        if (!l.cote || !(f === 'voie' ? l.top : compteLigne(l).top)) return;
        const id = `${s.id}:${t.cle}:${i}`;
        const v = (/** @type {unknown} */ x) => ({ v: x, t: 0, a: '' });
        out.push({
          id,
          type: 'passage',
          carnet: s.carnet,
          auteur: s.auteur,
          champs: {
            seance: v(s.id),
            bloc: v(id),
            competition: v(true),
            discipline: v(f),
            cote: v(l.cote),
            resultat: v('ok'),
            heure: v(t.debut || Number(lire(s, 'debut', 0)))
          }
        });
      });
  }
  return out;
}

/**
 * Début et fin d'une compétition notée après coup, d'après les heures de ses tours.
 * @param {Element} s @param {Tour[]} tours
 */
export function bornes(s, tours) {
  const debuts = tours.map(t => t.debut).filter(Boolean),
    fins = tours.map(t => t.fin).filter(Boolean);
  const debut = debuts.length ? Math.min(...debuts) : Number(lire(s, 'debut', 0));
  return { debut, fin: Math.max(debut, ...fins) || debut };
}

/**
 * Gardé avec chaque compétition : un changement de règles ne touche jamais un ancien résultat. « simple » : tops et zones, sans points.
 * @typedef {{type: 'simple'|'monde'|'moi', top: number, zone: number, essai: number}} Bareme
 */

// ---- Le barème (1.9, PR7) ----
export const BAREMES = /** @type {const} */ (['simple', 'monde', 'moi']);

/** Coupe du monde de bloc depuis 2025 : un top 25, une zone 10, moins 0,1 par essai raté avant. */
export const MONDE = /** @type {Bareme} */ ({ type: 'monde', top: 25, zone: 10, essai: 0.1 });

/** @param {Element} s @returns {Bareme} */
export function baremeDe(s) {
  const b = /** @type {any} */ (lire(s, 'bareme', /** @type {any} */ (null))),
    n = (/** @type {unknown} */ v, /** @type {number} */ d, /** @type {number} */ max) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : d;
  return !b || !['monde', 'moi'].includes(b.type)
    ? { type: 'simple', top: 0, zone: 0, essai: 0 }
    : { type: b.type, top: n(b.top, MONDE.top, 1000), zone: n(b.zone, MONDE.zone, 1000), essai: n(b.essai, MONDE.essai, 100) };
}

/**
 * Les points d'un bloc : le meilleur de la zone et du top, chacun moins les essais ratés avant lui ; jamais sous 0.
 * @param {Ligne} l
 * @param {Bareme} b
 */
export function pointsLigne(l, b) {
  const c = compteLigne(l);
  return Math.round(Math.max(0, c.zone ? b.zone - b.essai * (c.zone - 1) : 0, c.top ? b.top - b.essai * (c.top - 1) : 0) * 100) / 100;
}

/** @param {Tour} t @param {Bareme} b */
export const pointsTour = (t, b) => Math.round(t.lignes.reduce((n, l) => n + pointsLigne(l, b), 0) * 100) / 100;

/**
 * Un bloc noté après le tour (1.9, PR8) : combien d'essais, la zone et le top à quel essai (0 = pas eus).
 * @param {number} essais
 * @param {number} zone
 * @param {number} top
 * @returns {Essai[]}
 */
export function suiteDe(essais, zone, top) {
  const z = top && zone > top ? top : zone,
    n = top || Math.max(essais, z);
  return Array.from({ length: Math.min(50, n) }, (_, i) => (i + 1 === top ? 'top' : i + 1 === z ? 'zone' : 'rate'));
}

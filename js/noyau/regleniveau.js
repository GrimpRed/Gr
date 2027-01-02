// « Ma règle du niveau » (Q402 ; refaite en 1.16, R81, Q553, Q556, Q557) : ce qu'il faut pour tenir une cote. Aucun DOM.
//
// - part     : la part des blocs en place réussis, en % (0 = sans). Elle sert à gagner une cote, jamais à la perdre : quand une salle
//              change ses blocs, le niveau ne bouge pas (Q556) ;
// - n        : et au moins tant de blocs ou de voies différents, démontés compris ;
// - mode     : sur les dernières semaines (« glisse »), depuis une date (« date », après une pause), ou depuis le début ;
// - taux     : facultatif, la réussite sur les blocs déjà réussis (un projet pas encore réussi ne fait pas baisser).

import { BLOCS_CONSOLIDE, lireTaux, SEMAINES_CONSOLIDE } from './calculs.js';
import { JOUR } from './dates.js';
import { equivalence, rang } from './echelles.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {import('./calculs.js').Lieu} Lieu */
/** @typedef {'glisse'|'date'|'debut'} Mode */
/**
 * `date` : minuit, pour le mode « date ». Une règle sans part, sans mode et sans date est celle d'avant la 1.16.
 * @typedef {{n: number, semaines: number, taux: number, part?: number, mode?: Mode, date?: number}} Regle
 */
/** Un bloc sur son mur, de tel jour à tel jour. @typedef {{id: string, salle: string, d: Discipline, r: number, de: number, a: number}} EnPlace */

const SEMAINE = 7 * JOUR;

/** La règle toute simple : n différents en tant de semaines (critères de Cap, feux, et règles choisies avant la 1.16). */
export const REGLE = /** @type {Regle} */ ({ n: BLOCS_CONSOLIDE, semaines: SEMAINES_CONSOLIDE, taux: 0 });

/** Au départ, en salle : la moitié de ce qui est en place, 5 blocs ou 3 voies au moins, sur 12 semaines (Q553, Q557). */
export const REGLE_SALLE = /** @type {Record<Discipline, Regle>} */ ({
  bloc: { n: 5, semaines: 12, taux: 0, part: 50, mode: 'glisse', date: 0 },
  voie: { n: 3, semaines: 12, taux: 0, part: 50, mode: 'glisse', date: 0 }
});

/** 1.9 (PR1, modifie Q352) : on va moins souvent en falaise ; 3 voies ou blocs différents en 12 mois. Un topo entier ne se compte pas. */
export const REGLE_FALAISE = /** @type {Regle} */ ({ n: BLOCS_CONSOLIDE, semaines: 52, taux: 0, part: 0, mode: 'glisse', date: 0 });

/** Bornes de la règle (1.5.1 : une roue, plus de liste fermée). */
export const REGLE_N = /** @type {const} */ ([1, 20]);

export const REGLE_SEMAINES = /** @type {const} */ ([1, 52]);

/** @param {unknown} n @param {readonly [number, number]} bornes */
export const dansBornes = (n, [a, b]) => Number.isInteger(n) && Number(n) >= a && Number(n) <= b;

/** @param {Discipline} d @param {Lieu} [lieu] @returns {Regle} */
export const regleDepart = (d, lieu = 'salle') => ({ ...(lieu === 'falaise' ? REGLE_FALAISE : REGLE_SALLE[d]) });

/**
 * La règle de l'athlète pour une discipline et un lieu ; une valeur inconnue revient à celle de départ. La falaise a la sienne
 * (« falaise-voie », « falaise-bloc » dans le profil). Une règle choisie avant la 1.16 reste telle quelle ; l'ancienne règle de départ,
 * enregistrée sans rien y changer, suit la nouvelle.
 * @param {Element|undefined} profil
 * @param {Discipline} d
 * @param {Lieu} [lieu]
 * @returns {Regle}
 */
export function regleDe(profil, d, lieu = 'salle') {
  const x = profil ? lire(profil, 'regleNiveau', /** @type {any} */ (null))?.[lieu === 'falaise' ? `falaise-${d}` : d] : null,
    depart = regleDepart(d, lieu);
  const ancienne = x && x.part === undefined && x.mode === undefined;
  if (!x || (ancienne && lieu === 'salle' && x.n === REGLE.n && x.semaines === REGLE.semaines && !lireTaux(x.taux))) return depart;
  const date = Number(x.date) || 0,
    mode = x.mode === 'debut' || (x.mode === 'date' && date > 0) ? /** @type {Mode} */ (x.mode) : 'glisse';
  return {
    n: dansBornes(x.n, REGLE_N) ? x.n : depart.n,
    semaines: dansBornes(x.semaines, REGLE_SEMAINES) ? x.semaines : depart.semaines,
    taux: lireTaux(x.taux),
    part: lieu === 'falaise' ? 0 : ancienne ? 0 : lireTaux(x.part),
    mode,
    date: mode === 'date' ? date : 0
  };
}

/**
 * À partir de quand une réussite compte, vu de l'instant t. Avec une date, ce qui la précède se lit encore comme avant : l'ancien
 * niveau reste dans la courbe.
 * @param {Regle} g
 * @param {number} t
 */
export const debutFenetre = (g, t) =>
  g.mode === 'debut' ? 0 : g.mode === 'date' && g.date && t >= g.date ? g.date : t - g.semaines * SEMAINE;

/** Quand une réussite du jour t cesse de compter ; jamais, depuis une date ou le début. @param {Regle} g @param {number} t */
export function finDeVie(g, t) {
  if (g.mode === 'debut') return Infinity;
  const fin = t + g.semaines * SEMAINE + 1;
  if (g.mode === 'date' && g.date) return t >= g.date ? Infinity : Math.min(fin, g.date);
  return fin;
}

/**
 * Les blocs et les voies des salles, chacun avec le temps qu'il a passé sur le mur. Un bloc repris de Grimpe n'a pas de date : il est
 * là depuis toujours.
 * @param {Element[]} blocs
 * @param {(id: string) => Element|undefined} trouver
 * @returns {EnPlace[]}
 */
export function surLesMurs(blocs, trouver) {
  /** @type {EnPlace[]} */
  const out = [];
  for (const b of blocs) {
    if (b.type !== 'bloc' || estSupprime(b)) continue;
    const salle = String(lire(b, 'salle', '')),
      s = trouver(salle),
      d = /** @type {Discipline} */ (String(lire(b, 'discipline', 'bloc')) === 'voie' ? 'voie' : 'bloc');
    if (!s || estSupprime(s)) continue;
    const niveau = String(lire(b, 'niveau', '')),
      r = rang(d, equivalence(lire(s, 'echelles', /** @type {Record<string, any>} */ ({}))[d] ?? [], niveau) ?? niveau);
    if (r < 0) continue;
    out.push({ id: b.id, salle, d, r, de: Number(lire(b, 'monte', 0)) || 0, a: lire(b, 'archive', false) ? b.champs.archive.t : Infinity });
  }
  return out;
}

/**
 * Dans une salle au moins, la part des blocs en place est-elle réussie à cette cote ? Un bloc plus dur réussi compte aussi. Sans aucun
 * bloc de cette cote sur le mur, il n'y a rien à mesurer : la part ne demande rien.
 * @param {EnPlace[]} murs ceux de la discipline
 * @param {Array<{bloc: string, salle: string, r: number}>} reussis différents, chacun à son meilleur rang
 * @param {number} r
 * @param {number} t
 * @param {number} part
 * @returns {{ok: boolean, n: number, sur: number}} la salle où l'on en est le plus loin
 */
export function partFaite(murs, reussis, r, t, part) {
  const la = murs.filter(m => m.de <= t && m.a > t),
    iciEnPlace = new Set(la.map(m => m.id));
  let mieux = { ok: false, n: 0, sur: 0 },
    vu = false;
  for (const salle of new Set(reussis.filter(x => x.r >= r).map(x => x.salle))) {
    const sur = la.filter(m => m.salle === salle && m.r === r).length,
      // un pan compte une fois par inclinaison dans le niveau, une seule fois sur le mur
      n = new Set(
        reussis
          .filter(x => x.r >= r && x.salle === salle)
          .map(x => x.bloc.split(/[#@]/)[0])
          .filter(id => iciEnPlace.has(id) || id.startsWith('neuf-'))
      ).size;
    if (!sur) {
      vu = true;
      continue;
    }
    if (!mieux.sur || n / sur > mieux.n / mieux.sur) mieux = { ok: (n / sur) * 100 >= part, n, sur };
  }
  return { ...mieux, ok: mieux.ok || (vu && !mieux.sur) };
}

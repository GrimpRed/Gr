// Les dates qui comptent (Gᴿ 1.9, PR9) : grand rendez-vous, important, ou pour le plaisir. Une date est un objectif de Cap avec une
// échéance, ou une compétition prévue ; deux dates le même jour n'en font qu'une. Une date seule est prise comme grand rendez-vous.
// Et la saison autour de plusieurs grands rendez-vous. Aucun DOM ; rien n'est écrit ici ; à faire relire par un professionnel (N25).

import { proposerSaison, semainesJusqua } from './cap.js';
import { lundi, minuit, plusJours, semainesEntre } from './dates.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'grand'|'important'|'plaisir'} Importance */
/**
 * @typedef {{id: string, el: Element, titre: string, jour: number, importance: Importance, dite: boolean}} Rdv  dite : choisie par l'athlète
 */
/** @typedef {import('./cap.js').LigneSaison & {vers?: string}} LigneVers */

export const IMPORTANCES = /** @type {const} */ (['grand', 'important', 'plaisir']);

const POIDS = { grand: 2, important: 1, plaisir: 0 };

const num = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;

/**
 * Les dates à venir, dans l'ordre.
 * @param {Element[]} objectifs
 * @param {Element[]} prevues
 * @param {number} [t]
 * @returns {Rdv[]}
 */
export function dates(objectifs, prevues, t = Date.now()) {
  const auj = minuit(t),
    /** @type {Map<number, Rdv>} */ m = new Map();
  const poser = (/** @type {Element} */ el, /** @type {number} */ jour) => {
    const dite = IMPORTANCES.includes(/** @type {any} */ (lire(el, 'importance', ''))),
      r = {
        id: el.id,
        el,
        titre: String(lire(el, 'titre', '')),
        jour,
        importance: /** @type {Importance} */ (dite ? lire(el, 'importance', '') : 'plaisir'),
        dite
      };
    const x = m.get(jour);
    // le même jour : le choix de l'athlète, puis le plus important ; la compétition donne son nom
    if (!x || (dite && !x.dite) || (dite === x.dite && POIDS[r.importance] > POIDS[x.importance])) m.set(jour, r);
  };
  for (const o of objectifs)
    if (!estSupprime(o) && !lire(o, 'abandonne', false) && !num(o, 'atteintLe') && num(o, 'echeance') >= auj)
      poser(o, minuit(num(o, 'echeance')));
  for (const p of prevues)
    if (!estSupprime(p) && !lire(p, 'sautee', false) && String(lire(p, 'activite', '')) === 'competition' && num(p, 'jour') >= auj)
      poser(p, minuit(num(p, 'jour')));
  const l = [...m.values()].sort((a, b) => a.jour - b.jour);
  if (l.length === 1 && !l[0].dite) l[0].importance = 'grand';
  return l;
}

/**
 * La saison jusqu'au dernier grand rendez-vous : une progression jusqu'au premier, puis, entre deux, récupérer, retravailler, alléger.
 * Deux dates trop proches : seulement récupérer et entretenir.
 * @param {number} depart un lundi
 * @param {Array<{id: string, jour: number}>} grands dans l'ordre
 * @param {{base: string, construction: string, realisation: string, decharge: string, respiration: string, recuperer: string,
 * retravailler: string, entretenir: string}} noms
 * @param {{leger: number, ecart: number}} r semaines allégées avant chacun ; écart minimum
 * @returns {{lignes: LigneVers[], proches: Array<[string, string, number]>}}
 */
export function saisonVers(depart, grands, noms, r) {
  /** @type {LigneVers[]} */ const lignes = [],
    /** @type {Array<[string, string, number]>} */ proches = [];
  let d = depart,
    avant = '';
  for (const g of grands) {
    const n = semainesJusqua(d, g.jour);
    if (n < 1) {
      if (avant) proches.push([avant, g.id, 0]);
      continue;
    }
    /** @type {LigneVers[]} */ let l;
    if (!avant) l = proposerSaison(n, noms, r.leger);
    else if (n < r.ecart) {
      proches.push([avant, g.id, n]);
      l = [
        { nom: noms.recuperer, phase: 'respiration', semaines: 1 },
        ...(n > 1 ? [{ nom: noms.entretenir, phase: 'base', semaines: n - 1 }] : [])
      ];
    } else {
      const leger = Math.min(r.leger, n - 2);
      l = [
        { nom: noms.recuperer, phase: 'respiration', semaines: 1 },
        { nom: noms.retravailler, phase: 'construction', semaines: n - 1 - leger },
        { nom: noms.decharge, phase: 'decharge', semaines: leger }
      ];
    }
    lignes.push(...l.filter(x => x.semaines > 0).map(x => ({ ...x, vers: g.id }))); // 1.9.1 : jamais un cycle de 0 semaine
    d = plusJours(lundi(g.jour), 7);
    avant = g.id;
  }
  return { lignes, proches };
}

/**
 * Le nombre de semaines d'ici une date, la semaine de la date comprise.
 * @param {number} de
 * @param {number} a
 */
export const semainesDIci = (de, a) => semainesEntre(lundi(de), lundi(a)) + 1;

/**
 * Avant une date qui compte, les séances encore à faire qui ne sont pas déjà allégées : les derniers jours avant une date importante,
 * les dernières semaines avant un grand rendez-vous. L'app le propose quand cette période commence dans la semaine, au plus.
 * @param {Rdv[]} l
 * @param {Element[]} aFaire les séances prévues, à faire
 * @param {(t: number) => string} phaseDu
 * @param {{jours: number, semaines: number}} r
 * @param {number} [t]
 * @returns {{rdv: Rdv, de: number, prevues: Element[]}|null}
 */
export function avantDate(l, aFaire, phaseDu, r, t = Date.now()) {
  const auj = minuit(t);
  for (const x of l) {
    if (x.importance === 'plaisir') continue;
    const de = x.importance === 'grand' ? plusJours(lundi(x.jour), -7 * (r.semaines - 1)) : plusJours(x.jour, -r.jours);
    if (auj < plusJours(de, -7) || auj >= x.jour) continue;
    const p = aFaire
      .filter(y => {
        const j = num(y, 'jour');
        return (
          j >= Math.max(de, auj) &&
          j < x.jour &&
          !['competition', 'tests'].includes(String(lire(y, 'activite', ''))) &&
          !lire(y, 'allegee', false) &&
          phaseDu(j) !== 'decharge'
        );
      })
      .sort((a, b) => num(a, 'jour') - num(b, 'jour'));
    if (p.length) return { rdv: x, de, prevues: p };
  }
  return null;
}

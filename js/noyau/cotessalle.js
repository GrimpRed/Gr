// Changer les cotes d'une salle sans rien perdre (Gᴿ 1.17, B55). Un bloc garde le nom de son niveau (« 5 ») : si ce nom change dans
// la salle, le bloc et les passages notés par la cote doivent suivre, sinon leurs réussites ne comptent plus. Aucun DOM ; rien n'est
// écrit ici.

import { rang } from './echelles.js';
import { lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {import('./echelles.js').Niveau} Niveau */
/** Un niveau en cours de modification ; `avant` : le nom qu'il avait, s'il existait déjà. @typedef {Niveau & {avant?: string}} Ligne */
/** @typedef {{de: string, vers: string, eqDe: string, eqVers: string, blocs: number, essais: number}} Changement */

/**
 * Pour chaque ancien nom, le nouveau : le même niveau renommé, sinon le même nom, sinon la même difficulté, sinon la plus proche en
 * dessous (ou, tout en bas, la plus proche au-dessus).
 * @param {Niveau[]} avant @param {Ligne[]} apres @param {Discipline} d
 * @returns {Map<string, Ligne>}
 */
export function correspondance(avant, apres, d) {
  const m = new Map();
  if (!apres.length) return m;
  const ranges = [...apres].sort((a, b) => rang(d, a.eq) - rang(d, b.eq));
  for (const x of avant) {
    const r = rang(d, x.eq);
    m.set(
      x.n,
      apres.find(y => y.avant === x.n) ??
        apres.find(y => y.avant === undefined && y.n === x.n && y.eq === x.eq) ??
        apres.find(y => y.eq === x.eq) ??
        ranges.filter(y => rang(d, y.eq) <= r).at(-1) ??
        ranges[0]
    );
  }
  return m;
}

/** Un passage noté par la cote, sans bloc précis, dans cette salle. @param {Element} p @param {string} salle @param {Discipline} d */
const sansBloc = (p, salle, d) =>
  !lire(p, 'bloc', '') && !lire(p, 'falaise', false) && lire(p, 'salle', '') === salle && lire(p, 'discipline', 'bloc') === d;

/**
 * Ce qui change pour les blocs et les essais d'une salle, cote par cote ; rien pour une cote que rien n'utilise.
 * @param {Niveau[]} avant @param {Ligne[]} apres @param {Discipline} d
 * @param {{salle: string, blocs: Element[], passages: Element[]}} x
 * @returns {Changement[]}
 */
export function changements(avant, apres, d, x) {
  const m = correspondance(avant, apres, d),
    siens = x.blocs.filter(b => lire(b, 'salle', '') === x.salle && lire(b, 'discipline', 'bloc') === d),
    cote = new Map(siens.map(b => [b.id, String(lire(b, 'niveau', ''))]));
  return avant.flatMap(a => {
    const y = m.get(a.n);
    if (!y || (y.n === a.n && y.eq === a.eq)) return [];
    const blocs = siens.filter(b => lire(b, 'niveau', '') === a.n).length,
      essais = x.passages.filter(
        p => cote.get(String(lire(p, 'bloc', ''))) === a.n || (sansBloc(p, x.salle, d) && lire(p, 'cote', '') === a.n)
      ).length;
    return blocs || essais ? [{ de: a.n, vers: y.n, eqDe: a.eq, eqVers: y.eq, blocs, essais }] : [];
  });
}

/**
 * Les éléments à réécrire, avec leur nouvelle cote ; l'ancienne sert à « Annuler ».
 * @param {Niveau[]} avant @param {Ligne[]} apres @param {Discipline} d
 * @param {{salle: string, blocs: Element[], passages: Element[]}} x
 * @returns {Array<{e: Element, champ: 'niveau'|'cote', de: string, vers: string}>}
 */
export function aReecrire(avant, apres, d, x) {
  const m = correspondance(avant, apres, d);
  const suit = (/** @type {Element} */ e, /** @type {'niveau'|'cote'} */ champ) => {
    const de = String(lire(e, champ, '')),
      vers = m.get(de)?.n;
    return vers !== undefined && vers !== de ? [{ e, champ, de, vers }] : [];
  };
  return [
    ...x.blocs.filter(b => lire(b, 'salle', '') === x.salle && lire(b, 'discipline', 'bloc') === d).flatMap(b => suit(b, 'niveau')),
    ...x.passages.filter(p => sansBloc(p, x.salle, d)).flatMap(p => suit(p, 'cote'))
  ];
}

/** Ce qui ne va pas dans une liste de niveaux : deux fois le même nom, ou plus aucun niveau. @param {Niveau[]} l @returns {''|'double'|'vide'} */
export function defaut(l) {
  const noms = l.map(x => x.n.trim()).filter(Boolean);
  return !noms.length ? 'vide' : new Set(noms).size < noms.length ? 'double' : '';
}

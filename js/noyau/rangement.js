// R22 (Red, 21/12) : plus de 100 blocs dans une salle. Les blocs se rangent en groupes
// repliables, par secteur (par défaut), ligne, couleur ou niveau. Sans DOM.

import { COULEURS } from './echelles.js';
import { lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'secteur'|'ligne'|'couleur'|'niveau'} Rangement */

/**
 * @param {Element[]} blocs
 * @param {Rangement} par
 * @param {{secteurs: Element[], echelle: import('./echelles.js').Niveau[], libelles: {sansSecteur: string, ligneN: (l: string) => string,
 * sansLigne: string, coteN: (n: string, eq: string) => string, sansCote: string}}} o
 *   secteurs : ceux de la salle et de la discipline, dans leur ordre
 * @returns {Array<{cle: string, titre: string, blocs: Element[]}>}
 */
export function grouper(blocs, par, o) {
  /** @type {Map<string, {cle: string, titre: string, blocs: Element[], ordre: number}>} */
  const g = new Map();
  const L = o.libelles;
  for (const b of blocs) {
    let cle = '',
      titre = '',
      ordre = 0;
    if (par === 'secteur') {
      const s = o.secteurs.find(x => x.id === lire(b, 'secteur', ''));
      const repere = s ? String(lire(s, 'repere', '')) || String(lire(s, 'nom', '')).slice(0, 3) : '';
      const nom = s ? String(lire(s, 'nom', '')) : '';
      cle = s?.id ?? '-';
      titre = s ? (nom && nom !== repere ? `${repere} · ${nom}` : repere) : L.sansSecteur;
      ordre = s ? o.secteurs.indexOf(s) : 1e6;
    } else if (par === 'ligne') {
      const l = String(lire(b, 'couloir', '')).trim();
      cle = l || '-';
      titre = l ? L.ligneN(l) : L.sansLigne;
      ordre = l ? Number(l) || 5e5 : 1e6;
    } else if (par === 'couleur') {
      const c = String(lire(b, 'couleur', 'blanc'));
      cle = c;
      titre = COULEURS[/** @type {keyof typeof COULEURS} */ (c)]?.nom ?? c;
      ordre = Object.keys(COULEURS).indexOf(c);
    } else {
      const n = String(lire(b, 'niveau', ''));
      const i = o.echelle.findIndex(x => x.n === n);
      cle = n || '-';
      titre = n ? L.coteN(n, o.echelle[i]?.eq ?? '') : L.sansCote;
      ordre = n ? (i < 0 ? 5e5 : i) : 1e6;
    }
    const x = g.get(cle) ?? { cle, titre, blocs: [], ordre };
    x.blocs.push(b);
    g.set(cle, x);
  }
  return [...g.values()].sort((a, b) => a.ordre - b.ordre).map(({ cle, titre, blocs }) => ({ cle, titre, blocs }));
}

// Les douleurs mois par mois, à côté du temps d'entraînement (1.12, CV12). Des faits : aucune conclusion ici. Aucun DOM.

import { duree } from './calculs.js';
import { lire } from './modele.js';
import { suites } from './surveiller.js';

/** @typedef {import('./modele.js').Element} Element */
/** Une douleur pendant un mois : zone, côté, au plus fort, premier jour. @typedef {{zone: string, cote: string, max: number, jour: number}} Douleur */
/** @typedef {{de: number, a: number, douleurs: Douleur[], seances: number, temps: number}} Mois */

/** Combien de mois on montre. */
const N_MOIS = 12;

/**
 * @param {Element[]} douleurs
 * @param {Element[]} seances
 * @param {number} [maintenant]
 * @returns {Mois[]} du plus ancien (où il y a quelque chose) au mois en cours ; vide tant que deux mois n'ont pas chacun une douleur
 */
export function douleursParMois(douleurs, seances, maintenant = Date.now()) {
  const d = new Date(maintenant),
    toutes = suites(douleurs, maintenant),
    faites = seances.filter(s => lire(s, 'fin', 0));
  const mois = Array.from({ length: N_MOIS }, (_, i) => {
    const de = new Date(d.getFullYear(), d.getMonth() - (N_MOIS - 1) + i, 1).getTime(),
      a = new Date(d.getFullYear(), d.getMonth() - (N_MOIS - 2) + i, 1).getTime(),
      dans = (/** @type {number} */ t) => t >= de && t < a,
      s = faites.filter(x => dans(Number(lire(x, 'debut', 0))));
    return {
      de,
      a,
      douleurs: toutes.flatMap(x => {
        const n = x.notes.filter(y => dans(Number(lire(y, 'heure', 0))));
        return n.length
          ? [
              {
                zone: x.zone,
                cote: x.cote,
                max: Math.max(...n.map(y => Number(lire(y, 'intensite', 0)))),
                jour: Number(lire(n[0], 'heure', 0))
              }
            ]
          : [];
      }),
      seances: s.length,
      temps: s.reduce((k, x) => k + duree(x), 0)
    };
  });
  if (mois.filter(m => m.douleurs.length).length < 2) return []; // un seul mois : rien à comparer
  return mois.slice(mois.findIndex(m => m.seances || m.douleurs.length));
}

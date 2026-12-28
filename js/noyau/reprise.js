// Reprendre après une pause (Gᴿ 1.6, N30, Q470, toile page 32, W13). Aucun DOM ; rien n'est écrit ici.
//
// Des repères à faire relire par un professionnel, jamais un avis médical. L'app propose, l'athlète choisit séance par séance.
// Après une blessure ou une maladie, l'avis du soignant passe avant, et le conseil prend le palier d'après.

import { JOUR, minuit, plusJours } from './dates.js';
import { COMMUNE } from './echelles.js';
import { estSupprime, lire } from './modele.js';
import { enEtapes, partiesDe } from './parties.js';
import { statut } from './plan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'vacances'|'temps'|'malade'|'blesse'|'autre'} Raison */

export const RAISONS = /** @type {const} */ (['vacances', 'temps', 'malade', 'blesse', 'autre']);

/** Jours de pause au moins, semaines douces, volume en moins, cotes en moins. */
export const PALIERS = /** @type {const} */ ([
  { cle: 'courte', des: 0, semaines: 0, moins: 0, crans: 1 },
  { cle: 'trois', des: 11, semaines: 1, moins: 0.3, crans: 1 },
  { cle: 'six', des: 22, semaines: 2, moins: 0.4, crans: 2 },
  { cle: 'mois3', des: 43, semaines: 4, moins: 0.5, crans: 2 },
  { cle: 'mois9', des: 92, semaines: 8, moins: 0.5, crans: 3 },
  { cle: 'longue', des: 274, semaines: 12, moins: 0.5, crans: 3 }
]);

/** L'app en parle à partir de là. */
export const DES = PALIERS[1].des;

/** @param {Raison[]} raisons */
export const avisSoignant = raisons => raisons.includes('blesse') || raisons.includes('malade');

/**
 * Le palier d'une pause ; avec plusieurs raisons, la plus prudente décide (Q470).
 * @param {number} jours
 * @param {Raison[]} [raisons]
 */
export function palier(jours, raisons = []) {
  let i = PALIERS.length - 1;
  while (i > 0 && jours < PALIERS[i].des) i--;
  return PALIERS[Math.min(PALIERS.length - 1, i + (avisSoignant(raisons) ? 1 : 0))];
}

/**
 * La pause en cours : jours depuis la dernière séance de grimpe finie, et le jour où elle a commencé. null : rien à dire
 * (jamais grimpé, ou moins de 11 jours).
 * @param {Element[]} seances @param {number} [maintenant]
 */
export function pauseEnCours(seances, maintenant = Date.now()) {
  const t = seances
    .filter(s => !estSupprime(s) && lire(s, 'fin', 0) && ['bloc', 'voie', 'competition'].includes(String(lire(s, 'activite', ''))))
    .map(s => Number(lire(s, 'debut', 0)))
    .filter(x => x <= maintenant);
  if (!t.length) return null;
  const derniere = Math.max(...t),
    jours = Math.round((minuit(maintenant) - minuit(derniere)) / JOUR);
  return jours >= DES ? { jours, derniere } : null;
}

/**
 * Une cote plus facile de `crans`.
 * @param {'bloc'|'voie'} d
 * @param {string} c
 * @param {number} crans
 */
const baisser = (d, c, crans) => {
  const i = COMMUNE[d].indexOf(c);
  return i < 0 ? c : COMMUNE[d][Math.max(0, i - crans)];
};

/**
 * Ce qui changerait dans les séances à venir pendant la reprise : plus courtes, moins de choses, des cotes plus faciles.
 * Une séance en texte garde son texte ; elle raccourcit et reçoit une consigne.
 * @param {Element[]} prevues
 * @param {Element[]} seances
 * @param {{semaines: number, moins: number, crans: number}} p
 * @param {(crans: number) => string} consigne
 * @param {number} [maintenant]
 * @returns {Array<{el: Element, jour: number, duree: {avant: number, apres: number}, valeurs: Record<string, unknown>}>}
 */
export function seancesDouces(prevues, seances, p, consigne, maintenant = Date.now()) {
  const auj = minuit(maintenant),
    fin = plusJours(auj, 7 * p.semaines),
    cinq = (/** @type {number} */ m) => (m ? Math.max(15, Math.round((m * (1 - p.moins)) / 5) * 5) : 0);
  return prevues
    .filter(
      x =>
        !estSupprime(x) &&
        ['aujourdhui', 'avenir'].includes(statut(x, seances, maintenant)) &&
        !['tests', 'competition'].includes(String(lire(x, 'activite', ''))) &&
        !lire(x, 'allegee', false) &&
        Number(lire(x, 'jour', 0)) < fin
    )
    .sort((a, b) => Number(lire(a, 'jour', 0)) - Number(lire(b, 'jour', 0)))
    .map(x => {
      const avant = Number(lire(x, 'duree', 0)),
        parties = partiesDe(x),
        grimpe = ['bloc', 'voie'].includes(String(lire(x, 'activite', '')));
      /** @type {Record<string, unknown>} */
      const valeurs = { duree: cinq(avant), allegee: true };
      if (parties.length) {
        const doux = parties.map(y => ({
          ...y,
          minutes: y.minutes ? Math.max(5, Math.round((y.minutes * (1 - p.moins)) / 5) * 5) : 0,
          lignes: y.lignes.map(l => {
            const n = l.n.map(k => (k ? Math.max(1, Math.round(k * (1 - p.moins))) : 0));
            return l.type === 'grimper'
              ? {
                  ...l,
                  n,
                  cote: baisser(l.discipline, l.cote, p.crans),
                  jusqua: l.jusqua && l.jusqua !== 'plus' ? baisser(l.discipline, l.jusqua, p.crans) : ''
                }
              : l.type === 'routine' || l.type === 'test'
                ? l
                : { ...l, n };
          })
        }));
        Object.assign(valeurs, { parties: doux, etapes: enEtapes(doux) });
      } else if (grimpe) valeurs.consigne = [consigne(p.crans), String(lire(x, 'consigne', ''))].filter(Boolean).join(' ');
      return { el: x, jour: Number(lire(x, 'jour', 0)), duree: { avant, apres: /** @type {number} */ (valeurs.duree) }, valeurs };
    });
}

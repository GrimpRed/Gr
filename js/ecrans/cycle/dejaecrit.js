// Ce que l'athlète a déjà écrit dans une ligne (1.14, R73) : proposé d'un toucher la fois suivante, le plus utilisé d'abord.

import { lire } from '../../noyau/modele.js';
import { lignesDe, lireParties } from '../../noyau/parties.js';
import { mesCycles, mesPrevues } from '../commun/mesdonnees.js';

/** @typedef {'note'|'dose'} Quoi */

/** Écrit depuis l'ouverture de l'app, donc peut-être dans un cycle pas encore créé. @type {Array<{quoi: Quoi, pour: string, t: string}>} */
let recents = [];

const MAX = 4;

/** @param {Quoi} quoi @param {string} pour l'activité d'une précision, l'exercice d'une dose @param {string} t */
export function retenirEcrit(quoi, pour, t) {
  const x = t.trim();
  if (x) recents = [{ quoi, pour, t: x }, ...recents.filter(r => r.quoi !== quoi || r.pour !== pour || r.t !== x)].slice(0, 40);
}

/** @param {Quoi} quoi @param {string} pour */
export function dejaEcrit(quoi, pour) {
  /** @type {Map<string, number>} */
  const n = new Map();
  const lignes = [
    ...mesCycles().flatMap(c => Object.values(/** @type {Record<string, any>} */ (lire(c, 'seances', {}))).map(g => g?.parties)),
    // une séance hors cycle ; celles d'un cycle répètent son modèle
    ...mesPrevues()
      .filter(p => !lire(p, 'cycle', ''))
      .map(p => lire(p, 'parties', []))
  ].flatMap(p => lignesDe(lireParties(p)));
  for (const l of lignes) {
    const t =
      quoi === 'note' && l.type === 'grimper' && l.discipline === pour
        ? l.note.trim()
        : quoi === 'dose' && l.type === 'exercice' && l.nom === pour
          ? l.dose.trim()
          : '';
    if (t) n.set(t, (n.get(t) ?? 0) + 1);
  }
  const avant = [...n].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  return [...new Set([...recents.filter(r => r.quoi === quoi && r.pour === pour).map(r => r.t), ...avant])].slice(0, MAX);
}

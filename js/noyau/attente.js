// A8 (D4 modifiée du 20/12/2026, fait en 1.0) : après 5 codes faux de suite, l'écran de déverrouillage
// fait attendre de plus en plus longtemps : 30 s, puis 1, 2, 5 et 15 min (15 min ensuite).
// Le bon code remet tout à zéro ; Face ID n'est pas concerné. Rien n'est jamais effacé.
// Aucun DOM ; le compteur est gardé à côté du coffre (il ne dit rien du carnet).

/** @typedef {{faux: number, jusqua: number}} Essais */

/** Codes faux permis avant la première attente. */
export const ESSAIS_LIBRES = 5;

/** Attentes successives, en secondes. */
export const ATTENTES = /** @type {const} */ ([30, 60, 120, 300, 900]);

/**
 * Attente (en ms) imposée après `faux` codes faux de suite.
 * @param {number} faux
 */
export function attenteApres(faux) {
  if (faux < ESSAIS_LIBRES) return 0;
  return ATTENTES[Math.min(ATTENTES.length - 1, faux - ESSAIS_LIBRES)] * 1000;
}

/**
 * Un code faux de plus.
 * @param {Essais|undefined} e @param {number} [maintenant]
 * @returns {Essais}
 */
export function unFaux(e, maintenant = Date.now()) {
  const faux = (e?.faux ?? 0) + 1;
  const a = attenteApres(faux);
  return { faux, jusqua: a ? maintenant + a : 0 };
}

/**
 * Secondes qu'il faut encore attendre (0 = on peut taper). Si l'heure du téléphone a été
 * reculée, l'attente ne dépasse jamais sa durée prévue.
 * @param {Essais|undefined} e @param {number} [maintenant]
 */
export function resteAttendre(e, maintenant = Date.now()) {
  if (!e?.jusqua) return 0;
  const max = attenteApres(e.faux);
  const reste = Math.min(e.jusqua - maintenant, max);
  return reste > 0 ? Math.ceil(reste / 1000) : 0;
}

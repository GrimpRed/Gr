// Minuteur à intervalles (Q258, toile page 21, S3) : travail, pause, séries.
// Calcul pur : où en est-on à l'instant t, d'après l'heure de départ et les pauses.
// L'écran (ecrans/minuteur.js) ne fait qu'afficher ce que dit ce calcul.

/**
 * @typedef {{travail: number, pause: number, series: number}} Reglage   durées en secondes
 * @typedef {{debut: number, arrets: Array<{debut: number, fin?: number}>}} Marche
 * @typedef {{phase: 'travail'|'pause'|'fini', serie: number, reste: number, duree: number, ecoule: number, total: number}} Etat
 */

/** Durée totale d'un réglage, en secondes (pas de pause après la dernière série). @param {Reglage} r */
export function dureeTotale(r) {
  const s = Math.max(1, Math.round(r.series));
  return s * Math.max(0, r.travail) + (s - 1) * Math.max(0, r.pause);
}

/** Temps écoulé (ms) en marche, sans les arrêts. @param {Marche} m @param {number} t */
export function ecouleMs(m, t) {
  const arret = m.arrets.reduce((n, a) => n + ((a.fin ?? t) - a.debut), 0);
  return Math.max(0, t - m.debut - arret);
}

/**
 * Où en est le minuteur à l'instant t.
 * @param {Reglage} r @param {Marche} m @param {number} t
 * @returns {Etat}
 */
export function etatA(r, m, t) {
  const total = dureeTotale(r);
  const e = ecouleMs(m, t) / 1000;
  const series = Math.max(1, Math.round(r.series));
  if (e >= total) return { phase: 'fini', serie: series, reste: 0, duree: 0, ecoule: total, total };
  const cycle = r.travail + r.pause;
  const i = cycle > 0 ? Math.floor(e / cycle) : 0;
  const dans = e - i * cycle;
  if (dans < r.travail) return { phase: 'travail', serie: i + 1, reste: r.travail - dans, duree: r.travail, ecoule: e, total };
  return { phase: 'pause', serie: i + 1, reste: cycle - dans, duree: r.pause, ecoule: e, total };
}

/**
 * Un bip est dû quand la phase ou la série change entre deux états.
 * @param {Etat|null} avant
 * @param {Etat} apres
 */
export function changement(avant, apres) {
  return !!avant && (avant.phase !== apres.phase || avant.serie !== apres.serie);
}

/** « 3:00 », « 1:05:00 » à partir de secondes (arrondies au-dessus, comme iOS). @param {number} s */
export function mmss(s) {
  const n = Math.max(0, Math.ceil(s - 1e-9));
  const h = Math.floor(n / 3600),
    m = Math.floor((n % 3600) / 60),
    x = n % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}

/** Nom court proposé pour un réglage : « 3:00 / 3:00 × 3 ». @param {Reglage} r */
export function resumeReglage(r) {
  return r.series > 1 ? `${mmss(r.travail)} / ${mmss(r.pause)} × ${r.series}` : mmss(r.travail);
}

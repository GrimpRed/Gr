// Les jours, les semaines et leur écriture : le seul endroit où l'app compte et écrit des dates. Un jour est « minuit, ici » ; un jour
// de changement d'heure dure 23 ou 25 heures, donc on ne divise jamais par 24 h pour compter. La forme gardée est dans jours.js. Aucun DOM.

/**
 * @param {number|string} t un instant, ou « 2027-01-13T12:00 »
 * @param {Intl.DateTimeFormatOptions} o
 */
export const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);

/**
 * « mars 27 » : un mois sans jour, l'année en deux chiffres (1.13, R57). Avec un jour, l'année reste entière.
 * @param {number} t @param {'long'|'short'} [mois]
 */
export const moisAnnee = (t, mois = 'long') => date(t, { month: mois, year: '2-digit' });

/** « lun. 4 janv. » @param {number} t */
export const dateCourte = t => date(t, { weekday: 'short', day: 'numeric', month: 'short' });

/** « 4 janv. » @param {number} t */
export const jourMois = t => date(t, { day: 'numeric', month: 'short' });

/** « 4 janv. 2027 » @param {number} t */
export const jourMoisAn = t => date(t, { day: 'numeric', month: 'short', year: 'numeric' });

/** « 18:05 » @param {number} t */
export const heureCourte = t => new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });

/** AAAA-MM-JJ d'un instant (heure locale), pour un champ date. @param {number} t */
export const iso = t => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Minuit local d'un champ date. @param {string} v */
export const depuisIso = v => {
  const [a, m, j] = v.split('-').map(Number);
  return new Date(a, m - 1, j).getTime();
};

export const premierDuMois = (/** @type {string} */ t) => t.replace(/^1 /, '1er ');

/** « 1er déc. » @param {number} t */
export const jm = t => premierDuMois(date(t, { day: 'numeric', month: 'short' }));

/** « 24 déc. 2026 » @param {number} t */
export const jma = t => premierDuMois(date(t, { day: 'numeric', month: 'short', year: 'numeric' }));

export const JOUR = 86_400_000;

/**
 * 1.7.1 (AC4) : les jours du calendrier entre deux instants. Un jour de changement d'heure dure 23 ou 25 h : on arrondit.
 * @param {number} de
 * @param {number} a
 */
export const joursEntre = (de, a) => Math.round((new Date(a).setHours(0, 0, 0, 0) - new Date(de).setHours(0, 0, 0, 0)) / JOUR);

/**
 * Les semaines entières entre deux instants, au calendrier (négatif si `a` est avant).
 * @param {number} de
 * @param {number} a
 */
export const semainesEntre = (de, a) => Math.floor(joursEntre(de, a) / 7);

/**
 * Lundi 0 h (heure locale) de la semaine d'un instant.
 * @param {number} t
 */
export function lundi(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

// provisoire

/** Minuit local d'un instant. @param {number} t */
export function minuit(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Le jour `n` après `t` (minuit local, changement d'heure compris).
 * @param {number} t
 * @param {number} n
 */
export function plusJours(t, n) {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Index du jour (0 = lundi … 6 = dimanche). @param {number} t */
export const jourSemaine = t => (new Date(t).getDay() + 6) % 7;

/** Prochain lundi (ou aujourd'hui si c'est lundi). @param {number} [maintenant] */
export function prochainLundi(maintenant = Date.now()) {
  const auj = minuit(maintenant);
  return jourSemaine(auj) === 0 ? auj : plusJours(lundi(auj), 7);
}

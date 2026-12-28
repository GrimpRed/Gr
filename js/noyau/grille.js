// La grille « semaine × jour » (Gᴿ 1.9, PR19) : encoder vite le programme d'un coach, où chaque semaine peut être différente. Elle écrit
// dans le brouillon d'un cycle : jours (toutes les activités d'un jour, toutes semaines réunies), exceptions (ce que dit une semaine),
// absentes (« semaine|jour|activité » : pas cette semaine-là). Aucun DOM.

import { cleException, cleGabarit, gabaritDe, TOUTES } from './plan.js';

/** @typedef {import('./plan.js').Brouillon} Brouillon */
/** @typedef {import('./plan.js').Gabarit} Gabarit */

/**
 * Les activités d'un jour, une semaine donnée.
 * @param {Brouillon} b
 * @param {number} w
 * @param {number} j
 * @returns {string[]}
 */
export const duJour = (b, w, j) => (b.jours[String(j)] ?? []).filter(a => !b.absentes.includes(cleException(w, j, a)));

/** Enlève ce qui ne sert plus : une activité absente partout, une clé hors du cycle. @param {Brouillon} b */
function ranger(b) {
  for (let j = 0; j < 7; j++) {
    const l = (b.jours[String(j)] ?? []).filter(a =>
      Array.from({ length: b.semaines }, (_, w) => w).some(w => !b.absentes.includes(cleException(w, j, a)))
    );
    b.jours[String(j)] = /** @type {any} */ (l);
  }
  b.absentes = [...new Set(b.absentes)].filter(k => {
    const [w, j, a] = k.split('|');
    return Number(w) < b.semaines && /** @type {string[]} */ (b.jours[j] ?? []).includes(a);
  });
  for (const k of b.absentes) delete b.exceptions[k];
}

/**
 * Écrit une séance dans une case ; `ancienne` : l'activité qu'elle remplace.
 * @param {Brouillon} b
 * @param {number} w
 * @param {number} j
 * @param {string} act
 * @param {Gabarit} g
 * @param {string} [ancienne]
 */
export function ecrire(b, w, j, act, g, ancienne = '') {
  if (ancienne && ancienne !== act) b.absentes.push(cleException(w, j, ancienne));
  const l = /** @type {string[]} */ (b.jours[String(j)] ?? []);
  if (!l.includes(act)) {
    b.jours[String(j)] = /** @type {any} */ ([...l, act]);
    for (let k = 0; k < b.semaines; k++) if (k !== w) b.absentes.push(cleException(k, j, act));
  }
  b.absentes = b.absentes.filter(k => k !== cleException(w, j, act));
  b.exceptions[cleException(w, j, act)] = g;
  ranger(b);
}

/** @param {Brouillon} b @param {number} w @param {number} j @param {string} act */
export function retirer(b, w, j, act) {
  b.absentes.push(cleException(w, j, act));
  ranger(b);
}

/**
 * Cette séance n'existe que dans la grille : aucune séance « pour tout le cycle » ni « pour la phase » ne la décrit.
 * @param {Pick<Brouillon, 'seances'|'exceptions'|'absentes'|'phases'>} b
 * @param {number} j
 * @param {string} act
 */
function dansLaGrille(b, j, act) {
  if ([TOUTES, ...b.phases].some(p => b.seances?.[cleGabarit(p, j, act)])) return false;
  const fin = `|${j}|${act}`;
  return b.absentes.some(k => k.endsWith(fin)) || Object.keys(b.exceptions ?? {}).some(k => k.endsWith(fin));
}

/**
 * 1.9.1 : des semaines qui s'ajoutent à un cycle (plus long, ou décalé) sont vides pour ce qui vient de la grille : sinon toutes les
 * séances du programme y reviendraient, sans rien dedans. @param {Brouillon} b @param {number[]} semaines
 */
export function semainesNeuves(b, semaines) {
  for (const w of semaines)
    for (let j = 0; j < 7; j++)
      for (const a of /** @type {string[]} */ (b.jours[String(j)] ?? [])) {
        const k = cleException(w, j, a);
        if (!b.exceptions?.[k] && !b.absentes.includes(k) && dansLaGrille(b, j, a)) b.absentes.push(k);
      }
}

/**
 * Recopie une semaine sur les suivantes ; ce que dit la phase de cette semaine-là se recopie aussi (1.9.1).
 * @param {Brouillon} b
 * @param {number} w
 * @param {number} [n] combien ; toutes au départ
 */
export function recopier(b, w, n = Infinity) {
  const fin = Math.min(b.semaines - 1, w + n);
  for (let k = w + 1; k <= fin; k++)
    for (let j = 0; j < 7; j++)
      for (const a of b.jours[String(j)] ?? []) {
        const de = cleException(w, j, a),
          vers = cleException(k, j, a);
        b.absentes = b.absentes.filter(x => x !== vers);
        delete b.exceptions[vers];
        if (b.absentes.includes(de)) b.absentes.push(vers);
        else if (b.exceptions[de]) b.exceptions[vers] = structuredClone(b.exceptions[de]);
        else {
          const g = gabaritDe(b, w, j, a);
          if (JSON.stringify(g) !== JSON.stringify(gabaritDe(b, k, j, a))) b.exceptions[vers] = structuredClone(g);
        }
      }
  ranger(b);
}

/** Combien de séances en tout. @param {Brouillon} b */
export const total = b =>
  Array.from({ length: b.semaines }, (_, w) => [0, 1, 2, 3, 4, 5, 6].reduce((n, j) => n + duJour(b, w, j).length, 0)).reduce(
    (n, x) => n + x,
    0
  );

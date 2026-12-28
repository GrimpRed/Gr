// Écrire un tableau que lisent Excel et Numbers : points-virgules, guillemets, et jamais une formule. Le lire : lirecsv.js.
// Aucun DOM.

/**
 * Une cellule : guillemets si besoin, et jamais de formule (une cellule qui
 * commence par = + - @ serait exécutée par Excel).
 * @param {unknown} v
 */
export function cellule(v) {
  if (v === undefined || v === null) return '';
  let s = typeof v === 'number' ? String(v).replace('.', ',') : typeof v === 'boolean' ? (v ? 'oui' : 'non') : String(v);
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** @param {string[]} entetes @param {unknown[][]} lignes */
export function tableau(entetes, lignes) {
  return { texte: '\uFEFF' + [entetes, ...lignes].map(l => l.map(cellule).join(';')).join('\r\n') + '\r\n', n: lignes.length };
}

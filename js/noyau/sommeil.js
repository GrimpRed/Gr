// « Coller depuis Santé » (Gᴿ 1.5, Q431, Q442) : le texte qu'un raccourci de l'iPhone copie, « Sommeil 7:30:00 », avec
// au besoin le jour du réveil à la suite (AAAA-MM-JJ). Rien n'est gardé ici, et tout autre texte est refusé.

/**
 * @param {string} texte
 * @returns {{heures: number, texte: string, date: string}|null} heures au centième ; date vide si elle n'est pas dite
 */
export function lireSommeil(texte) {
  const m = /^\s*sommeil\s*:?\s*(\d{1,2}):([0-5]\d)(?::([0-5]\d))?(?:\s+(\d{4})-(\d{2})-(\d{2}))?\s*$/i.exec(
    texte.slice(0, 200).replace(/\u00A0|\u202F/g, ' ')
  );
  if (!m) return null;
  const min = Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) / 60;
  if (min <= 0 || min > 24 * 60) return null;
  if (m[4]) {
    const d = new Date(Number(m[4]), Number(m[5]) - 1, Number(m[6]));
    if (d.getMonth() !== Number(m[5]) - 1 || d.getDate() !== Number(m[6])) return null;
  }
  const rond = Math.round(min);
  return {
    heures: Math.round((min / 60) * 100) / 100,
    texte: `${Math.floor(rond / 60)} h ${String(rond % 60).padStart(2, '0')}`,
    date: m[4] ? `${m[4]}-${m[5]}-${m[6]}` : ''
  };
}

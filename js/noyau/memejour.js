// Deux séances de la même activité le même jour (1.12, GRILLE-2). La première garde sa clé (« bloc »), la suivante porte son rang
// (« bloc#2 ») ; tout le reste de l'app ne voit que « bloc ». Et le moment du jour, facultatif : matin, après-midi, soir.

/** Les moments du jour, dans l'ordre (1.11). */
export const MOMENTS = /** @type {const} */ (['matin', 'apresmidi', 'soir']);

/** L'activité d'une clé : « bloc#2 » → « bloc ». @param {string} cle */
export const seul = cle => String(cle).split('#')[0];

/** Le rang d'une clé : 1 pour « bloc », 2 pour « bloc#2 ». @param {string} cle */
export const rangCle = cle => Number(String(cle).split('#')[1]) || 1;

/** Combien de fois une activité revient dans un jour. @param {string[]} jour @param {string} act */
export const combien = (jour, act) => jour.filter(x => seul(x) === act).length;

/** La clé libre pour une séance de plus : « bloc », sinon « bloc#2 », « bloc#3 »… @param {string[]} jour @param {string} act */
export function cleLibre(jour, act) {
  let cle = act;
  for (let n = 2; jour.includes(cle); n++) cle = `${act}#${n}`;
  return cle;
}

/** Où se range un moment dans la journée ; pas dit : après les autres. @param {unknown} m */
export const ordreMoment = m => {
  const i = MOMENTS.indexOf(/** @type {'matin'} */ (m));
  return i < 0 ? MOMENTS.length : i;
};

/**
 * Le moment choisi pour une séance de la semaine type ; '' : pas dit.
 * @param {{moments?: Record<string, string>}} b
 * @param {number} j
 * @param {string} cle
 */
export const momentDuCycle = (b, j, cle) => b.moments?.[`${j}|${cle}`] ?? '';

/**
 * Les moments d'un programme reçu : un jour, une activité connue, un des trois mots.
 * @param {Record<string, unknown>} x
 * @param {(cle: string) => boolean} connue
 * @returns {Record<string, string>}
 */
export const lireMoments = (x, connue) =>
  Object.fromEntries(
    Object.entries(x)
      .slice(0, 100)
      .flatMap(([k, m]) => (/^[0-6]\|/.test(k) && connue(k.slice(2)) && ordreMoment(m) < MOMENTS.length ? [[k, String(m)]] : []))
  );

// B29 (1.0.3) : les sons de l'app, fabriqués ici (aucun fichier à charger). Aucun DOM.

const CADENCE = 22050;

/**
 * Un fichier WAV (mono, 16 bits) : des notes à 880 Hz, de `duree` secondes, aux instants donnés.
 * Sans instant : du silence.
 * @param {number[]} instants en secondes @param {number} total durée totale en secondes @param {number} [duree]
 * @returns {Uint8Array<ArrayBuffer>}
 */
export function wav(instants, total, duree = 0.18) {
  const n = Math.round(total * CADENCE);
  const octets = new Uint8Array(44 + n * 2);
  const v = new DataView(octets.buffer);
  const ecrire = (/** @type {number} */ o, /** @type {string} */ t) => {
    for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i));
  };
  ecrire(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  ecrire(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, CADENCE, true);
  v.setUint32(28, CADENCE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ecrire(36, 'data');
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / CADENCE;
    const d = instants.find(x => t >= x && t < x + duree);
    if (d === undefined) continue;
    // montée et descente douces : pas de claquement
    const bord = Math.min(1, (t - d) / 0.01, (d + duree - t) / 0.03);
    v.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * 880 * t) * bord * 0.7 * 32767), true);
  }
  return octets;
}

/** Les deux bips courts de l'app. */
export const deuxBips = () => wav([0.02, 0.27], 0.5);

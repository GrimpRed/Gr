// 1.14 (B48) : un carnet déjà repris de Grimpe a pu garder des passages datés d'un autre jour que leur séance. À l'ouverture, ils y
// reviennent, une fois ; ensuite il n'y a plus rien à changer. S'en va avec la reprise de Grimpe (N32).

import { heuresDansSeance } from '../../noyau/calculs.js';
import { lire } from '../../noyau/modele.js';
import { changer, ensemble, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';

/** @returns {Promise<number>} combien de passages ont bougé */
export async function rangerGrimpe() {
  const seances = coffre
    .liste('seance')
    .filter(s => s.carnet === monCarnet() && String(lire(s, 'importe', '')) === 'grimpe' && Number(lire(s, 'fin', 0)));
  if (!seances.length) return 0;
  /** @type {Map<string, import('../../noyau/modele.js').Element[]>} */
  const parSeance = new Map(seances.map(s => [s.id, []]));
  for (const p of coffre.liste('passage')) parSeance.get(String(lire(p, 'seance', '')))?.push(p);
  /** @type {Array<{p: import('../../noyau/modele.js').Element, heure: number}>} */
  const bougent = [];
  for (const s of seances) {
    const ps = parSeance.get(s.id) ?? [],
      avant = ps.map(p => Number(lire(p, 'heure', 0))),
      apres = heuresDansSeance(Number(lire(s, 'debut', 0)), Number(lire(s, 'fin', 0)), avant);
    ps.forEach((p, i) => {
      if (avant[i] && apres[i] !== avant[i]) bougent.push({ p, heure: apres[i] });
    });
  }
  if (bougent.length)
    await ensemble(async () => {
      for (const { p, heure } of bougent) await changer(p, { heure });
    });
  return bougent.length;
}

// Un conseil de l'app (Gᴿ 1.16, R77, Q560) : partout la même boîte jaune clair, la boussole et le mot « Conseil ». Le rouge et
// l'orange restent pour ce qui est à surveiller.

import { h, picto, PICTOS } from './dom.js';

/** La boussole des conseils. */
export const boussole = () => picto(PICTOS.cap, { taille: 18, trait: 2.2 });

/**
 * Une ligne à toucher : un titre, puis une phrase entière.
 * @param {{titre: string, texte: string, code?: string, nom?: string, toucher: () => void}} o
 */
export const ligneConseil = o =>
  h(
    'button.conseil',
    { 'data-nom': o.nom ?? 'conseil', ...(o.code ? { 'data-conseil': o.code } : {}), on: { click: o.toucher } },
    h('span.titre-conseil', boussole(), h('b', o.titre)),
    h('span', o.texte, h('span', { 'aria-hidden': 'true' }, ' ›'))
  );

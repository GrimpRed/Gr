// Le bandeau des pages principales (1.12) : la place du logo, et « Auj. 29 ».

import { date } from '../../noyau/dates.js';
import { T } from '../../textes.js';
import { h } from './dom.js';

/** La place à gauche du titre : le futur logo, Gᴿ en attendant. Il ne se touche pas ; ‹ prend sa place quand on peut revenir. */
export const logo = () => h('span.logo-app', { 'aria-hidden': 'true' }, 'G', h('sup', 'R'));

/** « Auj. 29 » : seulement quand on regarde autre chose qu'aujourd'hui. @param {() => void} f */
export function boutonAuj(f) {
  const auj = Date.now();
  return h(
    'button.retour-auj',
    {
      'data-nom': 'retour-aujourdhui',
      'aria-label': T.carnet.revenirAuj(date(auj, { weekday: 'long', day: 'numeric', month: 'long' })),
      on: { click: f }
    },
    T.carnet.auj(new Date(auj).getDate())
  );
}

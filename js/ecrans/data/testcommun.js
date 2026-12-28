// Les conditions d'un test : prise et durée.

import { ecrire } from '../../noyau/capacites.js';
import { T } from '../../textes.js';

const B = T.batterie;

/** « Prise de 20 mm · 10 s » (1.9). @param {{prise: number, tenue: number}} t */
export const conditions = t => [t.prise ? B.prise(t.prise) : '', t.tenue ? ecrire(t.tenue, 's') : ''].filter(Boolean).join(' · ');

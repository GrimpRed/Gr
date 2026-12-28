// Où on en est dans Plan : la page, la période, le jour choisi. Gardé tant que l'app tourne.

/** La page choisie et ses repères, gardés tant que l'app tourne. `decalage` : la première semaine montrée, comptée depuis celle-ci. */
export const etat = {
  vue: /** @type {'calendrier'|'cycles'} */ ('calendrier'),
  vuLe: 0,
  decalage: 0,
  ouvert: false,
  jour: 0,
  cycle: '',
  deplacer: '',
  semaineDe: '',
  semaine: -1
};

/** Combien de semaines montre le calendrier déplié. */
export const N_SEMAINES = 5;

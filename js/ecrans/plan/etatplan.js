// Où on en est dans le plan, gardé tant que l'app tourne : la page de Plan, et dans Ma journée la semaine, le jour choisi, la séance prise.

/**
 * De quoi se déplacer depuis Ma journée : le jour d'à côté, Plan, Profil › Corps, les conseils de Progrès, une séance.
 * @typedef {{revenir: () => void, programme: () => void, corps: () => void, conseils: () => void,
 *   ouvrirSeance: (id: string) => void, bilan: (id: string) => void}} Nav
 */

/** La page choisie et ses repères, gardés tant que l'app tourne. `decalage` : la première semaine montrée, comptée depuis celle-ci. */
export const etat = {
  page: /** @type {'cycles'|'cap'} */ ('cycles'),
  /** minuit du dernier affichage : un nouveau jour ramène à aujourd'hui */
  vuLe: 0,
  decalage: 0,
  ouvert: false,
  jour: 0,
  cycle: '',
  deplacer: '',
  semaineDe: '',
  semaine: -1,
  /** les semaines passées du cycle, dépliées ou non */
  passees: false,
  /** 1.11 (RS31) : la semaine entière choisie dans le calendrier, par son lundi ; 0 : un jour */
  semaineChoisie: 0,
  /** 1.11 (RS32) : où revenir, quand on est venu du calendrier @type {Repere|null} */
  retour: /** @type {Repere|null} */ (null)
};

/** @typedef {{decalage: number, ouvert: boolean, jour: number, semaineChoisie: number}} Repere */

/** Du calendrier vers un cycle, ouvert sur sa semaine ; on saura revenir au même endroit. @param {string} cycle @param {number} k */
export function versCycle(cycle, k) {
  const { decalage, ouvert, jour, semaineChoisie } = etat;
  Object.assign(etat, {
    retour: { decalage, ouvert, jour, semaineChoisie },
    page: 'cycles',
    cycle,
    semaineDe: cycle,
    semaine: k,
    passees: false,
    deplacer: ''
  });
}

/** Retour au calendrier, là où on l'avait laissé. */
export function revenirAuCalendrier() {
  Object.assign(etat, etat.retour ?? {}, { retour: null });
}

/** Aujourd'hui, une semaine, rien de choisi. */
export const revenirAujourdhui = () =>
  Object.assign(etat, { decalage: 0, ouvert: false, jour: 0, deplacer: '', semaineChoisie: 0, retour: null });

/** Combien de semaines montre le calendrier déplié. */
export const N_SEMAINES = 5;

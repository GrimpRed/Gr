// Où on en est dans le Carnet, gardé tant que l'app tourne : la page, la période du Journal, le jour touché, le filtre.

/** @typedef {'tout'|'etoile'|'seances'|'corps'|'tests'|'vie'} Filtre */
/** Ce que montre le Journal (1.12). @typedef {'recent'|'semaine'|'mois'|'annee'|'dates'} Periode */

export const vue = {
  page: /** @type {'jour'|'journal'} */ ('jour'),
  /** le calendrier déplié sur cinq semaines */
  ouvert: false,
  /** en semaines, 0 = celle-ci ; jamais l'avenir */
  decalage: 0,
  /** minuit du jour touché, 0 = aucun */
  jour: 0,
  /** 1.11 (RS32) : arrivé ici depuis un bilan */
  retour: false,
  periode: /** @type {Periode} */ ('recent'),
  /** période « une semaine » : son lundi */
  sem: 0,
  /** périodes « un mois » et « une année » : leur premier jour */
  ref: 0,
  /** période « deux dates » */
  d1: 0,
  d2: 0,
  /** « récent » : combien de mois sont montrés */
  nMois: 2,
  filtre: /** @type {Filtre} */ ('tout')
};

/** Combien de semaines montre le calendrier déplié. */
export const N_SEMAINES = 5;

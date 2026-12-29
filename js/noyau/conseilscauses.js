// Quoi travailler quand une cause d'échec revient souvent (1.12) : des noms de fiches de la bibliothèque, du plus simple au plus avancé.
// Rien sur poutre, rien de violent pour les doigts ; la chute en tête n'y est pas, elle s'apprend avec quelqu'un de formé. Aucun DOM.

/** @typedef {import('./echelles.js').Discipline} Discipline */

/** @type {Record<string, string[]|Record<Discipline, string[]>>} */
export const CONSEILS = {
  lecture: {
    bloc: [
      'Aucun repositionnement',
      'Lecture à voix haute',
      'Lire le bloc en mimant',
      'Flash',
      'Trois façons de faire',
      'Copier un grimpeur plus fort'
    ],
    voie: [
      'Lecture avant de grimper',
      'Les trois prises',
      'Lecture à voix haute',
      'À vue (lecture complète)',
      'Copier un grimpeur plus fort'
    ]
  },
  pieds: [
    'Pieds silencieux',
    "Regarder le pied jusqu'à la pose",
    'Pieds imposés',
    'Talon-pointe',
    'Pieds sur volumes',
    'Carre intérieure / extérieure',
    'Adhérence (pied à plat)'
  ],
  placement: ['Bras tendus', 'Arrêt sur image', 'Main qui plane', 'Changement de pied', 'Opposition', 'Grimpe en dalle', 'Se filmer'],
  force: [
    'Rowing inversé',
    'Hollow body',
    'Suspension active',
    'Relevés de genoux suspendu',
    'Tractions assistées',
    'Tractions complètes lentes'
  ],
  endurance: {
    bloc: ['Traversée basse', 'Circuit', 'Traversée dévers aller-retour', 'Circuit 100 mouvements', 'ARC'],
    voie: ['Repos bras tendu', 'Grimpe fluide', 'ARC', 'Désescalade en voie']
  },
  peur: {
    bloc: ['Tomber en bloc (réception)', "S'habituer à la hauteur", 'Respiration'],
    voie: ["S'habituer à la hauteur", 'Respiration']
  }
};

/** Se placer en dévers n'est pas se placer en dalle. */
export const PLACEMENT_DEVERS = [
  'Hanches collées',
  'Profil alterné',
  'Drop knee',
  'Crochet de talon en dévers',
  'Crochet de talon',
  'Se filmer'
];

/** Les causes qui ont des exercices. @param {string} cause */
export const aDesConseils = cause => Object.hasOwn(CONSEILS, cause);

/**
 * Deux fiches : pas encore maîtrisées, au niveau de l'athlète ou juste dessous ; s'il en manque, un cran au-dessus.
 * @param {string} cause
 * @param {Discipline} d
 * @param {string} inclinaison celle qui réussit le moins, ou ''
 * @param {Array<{nom: string, niveau: number, etat: string}>} fiches
 * @param {number} rang où en est l'athlète, de 1 à 3 (`rangGrimpeur`)
 * @returns {string[]}
 */
export function conseilsPour(cause, d, inclinaison, fiches, rang) {
  if (!aDesConseils(cause)) return [];
  const c = cause === 'placement' && ['devers', 'toit'].includes(inclinaison) ? PLACEMENT_DEVERS : CONSEILS[cause];
  /** Plus c'est petit, plus la fiche convient. @param {{niveau: number, etat: string}} f */
  const ecart = f => (f.etat === 'maitrise' ? 100 : 0) + (f.niveau <= rang ? rang - f.niveau : 10 * (f.niveau - rang));
  return (Array.isArray(c) ? c : c[d])
    .flatMap(nom => fiches.find(f => f.nom === nom) ?? [])
    .map((f, i) => ({ f, i }))
    .sort((a, b) => ecart(a.f) - ecart(b.f) || a.i - b.i)
    .slice(0, 2)
    .map(x => x.f.nom);
}

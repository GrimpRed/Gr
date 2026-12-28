// Contenu proposé par l'app (Q252b : « D'un modèle : les tiens et ceux de l'app ») :
// une séance par défaut selon l'activité et la phase, et trois modèles de cycle génériques.
// Rien de propre à un athlète, une salle ou un jour (CONTEXTE §2). Tout se modifie.
// Textes repris et raccourcis de l'assistant de l'ancienne GrimpRed (0.5), à relire.

/** @typedef {import('./plan.js').Gabarit} Gabarit */
/** @typedef {import('./plan.js').Phase} Phase */

const COEUR = /** @type {Record<string, Record<string, string>>} */ ({
  bloc: {
    respiration: 'Blocs faciles, au plaisir : 8 à 10 blocs bien sous ton niveau',
    base: 'Volume : 10 à 12 blocs un niveau sous ton maximum, pieds précis',
    construction: 'Blocs de ton niveau et un au-dessus : 3 essais au plus par bloc, 2 à 3 min de repos',
    realisation: 'Projets au niveau visé : 4 à 6 essais de qualité, 3 à 4 min de repos',
    decharge: 'Moitié du volume habituel, blocs faciles, rien de maximal'
  },
  voie: {
    respiration: '3 à 4 voies faciles, en continu, au plaisir',
    base: "5 à 6 voies un niveau sous ton maximum, sans t'arrêter",
    construction: 'Voies de ton niveau : 2 ou 3 essais, repos complet entre chaque',
    realisation: 'Voie au niveau visé : 2 à 3 essais travaillés, 10 min de repos',
    decharge: '3 voies faciles, rien de long'
  },
  maison: {
    respiration: 'Mobilité et gainage léger, 20 min',
    base: 'Gainage et haut du corps : séries modérées',
    construction: 'Gainage et haut du corps : séries plus dures, technique propre',
    realisation: 'Entretien court : gainage, 15 min',
    decharge: 'Mobilité seulement'
  },
  course: {
    respiration: 'Footing facile',
    base: 'Footing en endurance, aisance respiratoire',
    construction: 'Footing avec quelques accélérations',
    realisation: 'Footing court et facile',
    decharge: 'Marche ou footing très facile'
  }
});

const AVANT = /** @type {Record<string, string>} */ ({
  bloc: 'Échauffement : mobilité, puis 4 à 6 blocs très faciles',
  voie: 'Échauffement : mobilité, puis 2 voies très faciles',
  maison: 'Échauffement articulaire, 5 min',
  course: 'Marche rapide, 5 min'
});

const APRES = /** @type {Record<string, string>} */ ({
  bloc: 'Retour au calme : étirements doux',
  voie: 'Retour au calme : étirements doux',
  maison: 'Étirements, 5 min',
  course: 'Étirements, 5 min'
});

const TITRE = /** @type {Record<string, Record<string, string>>} */ ({
  bloc: {
    respiration: 'Bloc plaisir',
    base: 'Bloc volume',
    construction: 'Bloc intensité',
    realisation: 'Bloc projets',
    decharge: 'Bloc léger'
  },
  voie: {
    respiration: 'Voie plaisir',
    base: 'Voie continuité',
    construction: 'Voie à vue',
    realisation: 'Voie projet',
    decharge: 'Voie légère'
  },
  maison: {
    respiration: 'Prépa douce',
    base: 'Prépa générale',
    construction: 'Prépa force',
    realisation: 'Prépa entretien',
    decharge: 'Mobilité'
  },
  course: {
    respiration: 'Footing',
    base: 'Footing endurance',
    construction: 'Footing variations',
    realisation: 'Footing court',
    decharge: 'Marche'
  }
});

const DUREE = /** @type {Record<string, number>} */ ({ bloc: 90, voie: 90, maison: 40, course: 40 });

/**
 * Séance proposée pour une activité et une phase (étape 5 de l'assistant).
 * @param {string} act @param {string} phase
 * @returns {Gabarit}
 */
export function gabaritParDefaut(act, phase) {
  const ph = phase || 'base';
  return {
    titre: TITRE[act]?.[ph] ?? '',
    consigne: '',
    etapes: [AVANT[act], COEUR[act]?.[ph], APRES[act]].filter(Boolean),
    planB: act === 'voie' ? 'Sans partenaire : séance de bloc à la place, mêmes consignes de volume.' : '',
    duree: DUREE[act] ?? 60
  };
}

/**
 * Fourchettes conseillées par phase (P6, « conseillé en construction : … ») : des repères,
 * jamais des limites. En essais par séance dure et en blocs ou voies au volume.
 * @type {Record<string, string>}
 */
export const REPERES = {
  decharge: 'moitié du volume habituel, rien de maximal',
  respiration: 'au plaisir, sans compter',
  base: 'beaucoup de volume sous ton niveau (10 à 15 blocs, 5 à 6 voies)',
  construction: 'ton niveau et un au-dessus : 6 à 10 essais durs par séance',
  realisation: "peu d'essais, de qualité : 4 à 6 sur le niveau visé"
};

/**
 * Trois modèles génériques (identifiants fixes « app-… », jamais enregistrés dans le carnet).
 * Les jours sont des exemples : l'étape « Jours » les change.
 */
export const MODELES_APP = [
  {
    id: 'app-bloc-6',
    nom: 'Bloc · 6 semaines',
    semaines: 6,
    phases: /** @type {Phase[]} */ (['base', 'base', 'construction', 'construction', 'realisation', 'decharge']),
    jours: { 0: ['bloc'], 1: [], 2: ['maison'], 3: ['bloc'], 4: [], 5: [], 6: [] },
    objectif: "Monter d'un niveau en bloc",
    filRouge: '',
    feux: [{ type: 'texte', texte: '3 blocs différents réussis au niveau visé' }]
  },
  {
    id: 'app-mixte-8',
    nom: 'Bloc et voie · 8 semaines',
    semaines: 8,
    phases: /** @type {Phase[]} */ ([
      'base',
      'base',
      'construction',
      'construction',
      'construction',
      'realisation',
      'realisation',
      'decharge'
    ]),
    jours: { 0: ['bloc'], 1: [], 2: ['voie'], 3: [], 4: ['bloc'], 5: [], 6: ['course'] },
    objectif: 'Progresser en bloc et en continuité',
    filRouge: '',
    feux: [{ type: 'texte', texte: 'Une voie de mon niveau enchaînée à vue' }]
  },
  {
    id: 'app-reprise-4',
    nom: 'Reprise · 4 semaines',
    semaines: 4,
    phases: /** @type {Phase[]} */ (['respiration', 'base', 'base', 'construction']),
    jours: { 0: ['bloc'], 1: [], 2: [], 3: ['maison'], 4: [], 5: ['bloc'], 6: [] },
    objectif: 'Reprendre sans se blesser',
    filRouge: 'Écouter ses doigts : rien de maximal',
    feux: [{ type: 'texte', texte: 'Aucune douleur au-dessus de 2 sur 10 pendant 2 semaines' }]
  }
];

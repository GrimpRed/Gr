// Export complet en JSON documenté (Q246, D15) : lisible sans l'app, dans 20 ans.
// Chaque élément garde son identifiant, son type, sa date de dernière modification
// et ses valeurs en clair ; les éléments supprimés ne sont pas exportés.
// Le format est versionné : « gr-export », version 1.

import { lire, estSupprime, FORMAT } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */

export const FORMAT_EXPORT = 'gr-export';

/** Ce que veut dire chaque type et chaque champ. Même texte dans LISEZMOI.txt. */
export const DOCUMENTATION = {
  dates: 'Les heures sont en millisecondes depuis le 1er janvier 1970 (UTC) ; « date » d\'un jour est AAAA-MM-JJ, heure locale.',
  types: {
    profil: 'L\'athlète : prenom, nom, discipline (bloc · voie · les deux), naissance et debutGrimpe (AAAA-MM), taille et envergure (cm), main, urgence (contact), optionsJour (ce qu\'il suit en plus dans Mon jour).',
    salle: 'Une salle : nom, disciplines, echelles (par discipline : liste de niveaux {n, eq} où eq est la cote commune), couleurCarte.',
    secteur: 'Un secteur d\'une salle : salle (id), nom, repere (code court), discipline.',
    bloc: 'Un bloc ou une voie d\'une salle : salle, secteur, discipline, couleur, nuance, niveau (cote de la salle), inclinaison, couloir, nom, monte (heure), archive (démonté).',
    seance: 'Une séance : activite (bloc · voie · maison = prépa · course · tests = journée tests), salle, debut, fin, pauses [{debut, fin}], assurage, effort (1 à 10), distance (km), appris, prochaineFois, bilanFait ; prevue (id de la séance prévue suivie), etapes (sa copie des étapes), etapesFaites (numéros cochés, à partir de 0) ; pour une journée tests : tests (noms), essais (par test : toutes les valeurs).',
    passage: 'Un essai : seance, bloc (ou cote sans bloc), heure, resultat (ok · sec · echec), ressenti, aVue, cause, assurage, repos.',
    douleur: 'Une douleur (santé) : zone, cote (côté), intensite (0 à 10), heure, seance, passee, suiviDe.',
    projet: 'Un bloc suivi : bloc, actif (projet à retenter), etoile (à essayer).',
    jour: 'Mon jour (santé) : date, nuit (qualité 1 à 5), heures (facultatif), forme (1 très fatigué · 2 fatigué · 3 normal · 4 en forme · 5 très en forme) ; en option : fc (bpm au repos), poids (kg), motivation et stress (1 à 5), regles (jour de règles).',
    coach: 'Un coach de l\'athlète : nom, depuis (heure).',
    cycle: 'Un cycle d\'entraînement : nom, source (moi · coach), coach (id), texteCoach (son programme tel quel), depart, debut (lundi, heure), semaines, phases (une par semaine : decharge · respiration · base · construction · realisation), jours (« 0 » = lundi … « 6 » : activités), objectif, filRouge, seances (gabarits « phase|jour|activité » : titre, consigne, etapes, planB, duree en min), exceptions (« semaine|jour|activité »), feux (type cote : discipline, cote, blocs ; type texte : texte, fait ; type objectif : objectif (id)), termine (heure) ; objectifs (id des objectifs servis), aConstruire (posé par « Construire la saison »), bilan (texte de fin de cycle).',
    prevue: 'Une séance prévue : jour (minuit, heure locale), activite, titre, consigne, etapes, planB, duree (min), salle, source, coach, cycle (id), semaine (0 = première), cle, deplacee, sautee, raisonSaut.',
    modele: 'Un modèle de cycle : les champs d\'un cycle sans dates ni coach ; recu et auteur s\'il vient d\'un fichier.',
    minuteur: 'Un minuteur à intervalles : nom, travail (s), pause (s), series, son.',
    objectif: 'Un objectif (Cap) : titre, sorte (resultat · performance · processus · apprentissage), criteres (type cote : discipline, cote, n, inclinaison, semaines = fenêtre en semaines glissantes, 4 si absent, 0 = depuis debut ; type coche : texte, fait ; type test : test, cible, unite, sens haut · bas ; type regularite : n séances par semaine, activite, semaines ; type auto : cible 1 à 5 ; type acquis), echeance (minuit, heure locale, ou 0), horizon (vision · saison · cycle · semaine, ou vide = déduit de l\'échéance), sert (id des objectifs qu\'il sert), debut (heure d\'où l\'on compte), atteintLe (heure où l\'athlète l\'a confirmé atteint, ou 0 ; Gᴿ ne le marque jamais seul), abandonne, auto (1 à 5), acquis, note.',
    mesure: 'Une mesure (santé) : date (heure), test (nom), valeur, unite, seance (id de la journée tests).',
    bilan: 'Un bilan écrit : horizon (saison), saison (année où elle finit), date (heure), texte.',
    test: 'Un test à soi, ou un test de l\'app changé (base = sa clé) : nom, qualite (doigts · tirage · gainage · souplesse · endurance · puissance · condition · technique · mental), unite, sens (haut = plus c\'est mieux · bas = moins c\'est mieux), protocole, essais, repos (s), actif (fait partie des journées tests).',
    episode: 'Un épisode de blessure (santé) : titre, zone, cote (côté), debut (heure), fin (heure, ou 0), douleur (id), lignes [{date, sorte (avis · reeducation · retour · rechute · note), texte}], exercices (id de fiches).',
    fiche: 'Un exercice de la bibliothèque : base (id de la fiche de l\'app, vide pour un exercice à soi), etat (essaye · reussi · maitrise), favori, dates (jours où il a été fait), et son contenu quand il est à soi ou changé (nom, comment, dose…).'
  }
};

/**
 * @param {Element[]} tous
 * @param {string} carnet
 * @param {Date} [quand]
 */
export function exportJson(tous, carnet, quand = new Date()) {
  const vivants = tous.filter(e => !estSupprime(e) && (e.carnet === carnet || ['salle', 'secteur', 'bloc'].includes(e.type)));
  return {
    format: FORMAT_EXPORT,
    version: 1,
    formatDesElements: FORMAT,
    cree: quand.toISOString(),
    documentation: DOCUMENTATION,
    elements: vivants.sort((a, b) => a.id.localeCompare(b.id)).map(e => ({
      id: e.id,
      type: e.type,
      modifie: new Date(Math.max(...Object.values(e.champs).map(c => c.t))).toISOString(),
      valeurs: Object.fromEntries(Object.keys(e.champs).filter(k => k !== 'supprime').map(k => [k, lire(e, k)]))
    }))
  };
}

export const LISEZMOI = [
  'Gᴿ · export en clair',
  '',
  'Ce dossier contient toutes tes données, lisibles sans l\'app :',
  '- un tableau CSV par sorte (pour Excel : point-virgule, virgule décimale) ;',
  '- donnees.json : tout, en JSON (format « gr-export », version 1).',
  '',
  'Attention : ces fichiers ne sont pas chiffrés et contiennent des données de santé',
  '(douleurs, forme, nuit, notes). Range-les en lieu sûr ou efface-les après usage.',
  '',
  'Dans donnees.json, chaque élément a : id, type, modifie (date de dernière modification), valeurs.',
  DOCUMENTATION.dates,
  '',
  ...Object.entries(DOCUMENTATION.types).map(([t, d]) => `${t} · ${d}`),
  ''
].join('\r\n');

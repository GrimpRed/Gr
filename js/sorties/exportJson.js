// Export complet en JSON documenté (Q246, D15) : lisible sans l'app, dans 20 ans.
// Chaque élément garde son identifiant, son type, sa date de dernière modification
// et ses valeurs en clair ; les éléments supprimés ne sont pas exportés.
// Le format est versionné : « gr-export », version 2.

import { aEcrire } from '../noyau/jours.js';
import { estSupprime, FORMAT, lire } from '../noyau/modele.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

export const FORMAT_EXPORT = 'gr-export';

/** Ce que veut dire chaque type et chaque champ. Même texte dans LISEZMOI.txt. */
export const DOCUMENTATION = {
  dates:
    "Les heures sont en millisecondes depuis le 1er janvier 1970 (UTC) ; un jour s'écrit AAAA-MM-JJ : « date » d'un jour, d'une mesure ou d'un bilan sans heure, « debut » d'un cycle, « jour » d'une séance prévue, « echeance » et « debut » d'un objectif, dates d'une période et d'un épisode.",
  types: {
    profil:
      "L'athlète : prenom, nom, discipline (bloc · voie · les deux), naissance et debutGrimpe (AAAA-MM), taille et envergure (cm), main, urgence (contact), optionsJour (ce qu'il suit en plus dans Mon jour), regleNiveau (par discipline : n blocs ou voies différents, sur un nombre de semaines), plateauSemaines (au bout de combien de semaines on dit « plateau » ; 8 si absent). 1.5 : affiche (ce qui est allumé : falaise, grandesVoies, competition, journal, doigts, sante, recos, lundi, stats, coachs ; tout est allumé si absent, sauf doigts). 1.5.1 : regleNiveau a aussi taux (réussite minimum à la cote, en % ; 0 ou absent = sans). 1.6 : dureesCap (les groupes de Cap : cycle et saison en mois, 0 = fin de la saison ; de et a en années), programme (« Construire mon programme » : lu, freins, autre, theme, discipline). 1.11 : carteCouleur (1 à 8) et cartePhrase, la couleur et la phrase de sa carte. La photo de Moi n'est pas dans cet export ; elle est dans la sauvegarde chiffrée. 1.9 : regleNiveau a aussi falaise-voie et falaise-bloc (52 semaines si absent) ; reglages (les nombres changés par l'athlète, voir noyau/reglages.js ; absent = valeur de l'app), entrainement (debute · seul · coach), departs (les valeurs de départ choisies : seances, exercices, kilos), zonesPerso (les noms de ses zones du corps en plus). 1.12 : exercicesCauses (par « cause|discipline » : les exercices choisis par l'athlète). 1.16 : regleNiveau a aussi part (la part des blocs en place à réussir pour gagner une cote, en % ; 0 = sans), mode (glisse : les dernières semaines ; date : depuis date ; debut : depuis toujours) et date (minuit). Absente, la règle d'une salle est 50 %, 5 blocs ou 3 voies, 12 semaines ; une règle sans part ni mode a été choisie avant la 1.16. taux ne compte que les essais sur des blocs déjà réussis.",
    activite:
      'Une activité à soi (base vide), ou une activité de base masquée (base = bloc · voie · maison · course) : nom, couleur, distance, denivele et etapes (vrai si on les note), nombre et unite (un nombre à soi), charge (vrai si elle compte dans la charge), masquee. Une séance, une séance prévue, un cycle, un modèle et un critère la nomment par son id. 1.5 : rang (sa place, choisie à la main ; 0 ou absent = après les rangées), initiale (une ou deux lettres choisies).',
    salle:
      'Une salle : nom, disciplines, echelles (par discipline : liste de niveaux {n, eq} où eq est la cote commune), couleurCarte. 1.9 : pan (vrai : une inclinaison réglable, choisie à la séance).',
    secteur:
      "Un secteur d'une salle ou d'un site de falaise : salle (id du lieu), nom, repere (code court), discipline (salle seulement), ordre ; en falaise aussi orientation et approche (min de marche).",
    site: 'Un site de falaise : nom, roche, orientation (N · NE · E · SE · S · SO · O · NO), approche (min de marche), corde (m), acces (texte), archive.',
    ligne:
      "Une voie ou un bloc de falaise : salle (id du site), secteur, discipline, nom, niveau (cote du topo, telle quelle), longueur (m), degaines (nombre), inclinaison, ordre, archive (retirée du topo). 1.5, une grande voie : longueurs [{cote, longueur (m)}], dans l'ordre ; niveau est alors la cote de la plus dure. 1.9 : mouvements (nombre, pour un bloc).",
    bloc: "Un bloc ou une voie d'une salle : salle, secteur, discipline, couleur, nuance, niveau (cote de la salle), inclinaison, couloir, nom, monte (heure), archive (démonté). 1.9 : mouvements (nombre, un bloc) et degaines (nombre, une voie), pour noter un point haut.",
    seance:
      "Une séance : activite (bloc · voie · maison = prépa · course · tests = journée tests · competition, ou l'id d'une activité à soi), salle (id d'une salle ou d'un site), falaise (vrai sur un site), debut, fin, pauses [{debut, fin}], assurage, effort (1 à 10), encoreLa (heure d'un « oui, je continue » ; 1.5.1), distance (km), denivele (m), nombre (la valeur du nombre à soi de l'activité), appris, prochaineFois, bilanFait ; prevue (id de la séance prévue suivie), etapes (sa copie des étapes), etapesFaites (numéros cochés, à partir de 0) ; pour une journée tests : tests (noms), essais (par test : toutes les valeurs) ; en falaise : meteo, rocher, avec (partenaires), confiance (en tête, 1 à 5), peau (bonne · usee · abimee) ; pour une compétition : titre, lieu, categorie, format (bloc · voie · autre), tours [{cle (qualif · demi · finale), debut, fin, lignes [{suite (les essais dans l'ordre : top · zone · rate), ou hauteur et top en voie, cote (facultative, échelle commune)}], texte}], rang et sur (classement), objectifs (id), dernier (heure de la dernière note). 1.6 : parties (sa copie des parties de la séance prévue, une ligne = une étape), comptes (par numéro d'étape, ce que l'athlète a ajouté ou retiré au compte fait par l'app). 1.9 : series (par numéro d'étape : [{s (nombre de séries), v (répétitions ou secondes), kg (en plus ; moins = allégé), cote (g · d)}]), corps (poids du jour des tests, kg ; santé), temperature (°C) et humidite (%) en falaise, bareme d'une compétition {type (simple · monde · moi), top, zone, essai (points retirés par essai raté avant)}, angle (degrés, sur un pan). 1.12 : pasPrevue (vrai : l'athlète a dit que ce n'était pas une séance prévue).",
    passage:
      'Un essai : seance, bloc (ou cote sans bloc ; nouveau : un bloc jamais réussi avant), heure, resultat (ok · sec · echec), ressenti, aVue, cause, assurage, repos ; en falaise : falaise (vrai), bloc = id de la ligne, style (a-vue · flash, au premier essai), pointHaut (numéro de la dernière dégaine atteinte, ou top). 1.5, dans une grande voie : longueur (son numéro, 1 = la première), assurage tete ou second ; une seule note par longueur et par séance. 1.5.1 : enGros (vrai) : un essai compté par cote, sans dire quel bloc. 1.9 : phrase (note libre : santé), pointHaut aussi en bloc (dernier mouvement réussi) et en voie de salle, angle (degrés depuis la verticale, sur un pan : le même bloc à deux angles compte comme deux blocs). 1.12 : cause = lecture · pieds · placement · force · endurance · peur · autre (avant : bras · technique · tete, gardées telles quelles).',
    douleur:
      'Une douleur (santé) : zone, cote (côté), intensite (0 à 10), heure, seance, passee, suiviDe. 1.9 : detail (le doigt : pouce · index · majeur · annulaire · auriculaire ; ou le côté du coude : interieur · exterieur).',
    projet:
      "Un bloc suivi : bloc, actif (projet à retenter), etoile (à essayer). 1.9 : methode (texte, un mouvement par ligne ; privé), propose (vrai : l'app a déjà demandé d'en faire un projet).",
    jour: 'Mon jour (santé) : date, nuit (qualité 1 à 5), heures (facultatif), forme (1 très fatigué · 2 fatigué · 3 normal · 4 en forme · 5 très en forme) ; en option : fc (bpm au repos), poids (kg), motivation et stress (1 à 5), regles (jour de règles).',
    coach: "Un coach de l'athlète : nom, depuis (heure où il a été ajouté dans l'app), noteCoach (ce que l'athlète en pense, privé).",
    periode:
      'Une période avec un coach : coach (id), cadre (club · prive · stage · autre), debut et fin (jours ; fin = dernier jour, 0 = en cours), objectifs (id des objectifs fixés ensemble).',
    cycle:
      "Un cycle d'entraînement : nom, source (moi · coach), coach (id), texteCoach (son programme tel quel), depart, debut (lundi, un jour), semaines, phases (une par semaine : decharge · respiration · base · construction · realisation), jours (« 0 » = lundi … « 6 » : activités), objectif, filRouge, seances (gabarits « phase|jour|activité » : titre, consigne, etapes, planB, duree en min), exceptions (« semaine|jour|activité »), feux (type cote : discipline, cote, blocs, lieu (falaise, sinon la salle) ; type texte : texte, fait ; type objectif : objectif (id)), termine (heure) ; objectifs (id des objectifs servis), aConstruire (posé par « Construire la saison »), bilan (texte de fin de cycle), ressenti (privé, pour le programme d'un coach : clarte, ecoute, confiance, de 1 à 5, 0 = pas noté). 1.5 : decisions [{choix (continuer · prolonger · terminer · pause), semaines, raison, date}], ce que l'athlète a choisi à la fin. 1.5.1 : decalages [{date, semaines, depuis}], les semaines vides ajoutées par « Décaler la suite » ; un feu de type cote peut avoir taux (réussite minimum, en %). 1.6 : enParties (vrai si ses séances s'écrivent en parties), parties dans un gabarit (voir prevue ; n = un nombre par semaine du cycle), clé « toutes|jour|activité » (pour toutes les phases), theme (devers · bras · doigts · repos · lecture · peur · souplesse · temps), roles (« jour|activité » : dur · volume · facile · prepa · course), regle {facultatifs} (les feux obligatoires, plus tant de facultatifs ; absent = tous), tests {actif, debut, fin} (jours des journées tests, 0 = lundi) ; feux : obligatoire, cote avec inclinaison, assurage (tete) et depuis (cycle), type seances (n), type douleur (zone, max sur 10, semaines), type test (test, cible, unite, sens). 1.9 : vides (vrai : l'app ne propose pas le contenu des séances), absentes (« semaine|jour|activité » : pas de séance cette semaine-là). 1.12 : dans jours et seances, bloc#2 = la deuxième séance de bloc du jour ; moments (par « jour|activité » : matin · apresmidi · soir).",
    prevue:
      "Une séance prévue : jour, activite, titre, consigne, etapes, planB, duree (min), salle, source, coach, cycle (id), semaine (0 = première), cle, deplacee, sautee, raisonSaut ; pour une compétition à venir : lieu, format, categorie, objectifs (id). 1.5 : effort (visé, 1 à 10 ; 0 = pas dit), allegee (vrai si une recommandation l'a changée). raisonSaut « Semaine allégée » : retirée exprès, elle ne compte pas comme ratée. 1.6 : parties [{sorte (echauffement · grimpe · renfo · souplesse), minutes, lignes [{type grimper (mode reussir · essais · duree, discipline, cote, jusqua, inclinaison, assurage, note) · exercice (nom, dose) · routine · test · texte (texte, unite), n (combien)}]}] ; etapes redit toujours les parties en texte. 1.9 : moment (matin · apresmidi · soir) ; pour une compétition : importance (grand · important · plaisir), bareme (voir seance). 1.12 : aPart (vrai : changée seule, elle garde son contenu quand le cycle est modifié) ; cle se termine par #2 pour la deuxième séance de la même activité ce jour-là.",
    modele: "Un modèle de cycle : les champs d'un cycle sans dates ni coach ; recu et auteur s'il vient d'un fichier.",
    minuteur: 'Un minuteur : nom, travail (s), pause (s), series, son.',
    objectif:
      "Un objectif (Cap) : titre, sorte (resultat · performance · processus · apprentissage), criteres (type cote : discipline, cote, n, lieu (falaise, sinon la salle), inclinaison, semaines = fenêtre en semaines glissantes, 4 si absent, 0 = depuis debut, taux = réussite minimum à cette cote en %, absent = sans, assurage = tete si seulement en tête ; type coche : texte, fait ; type test : test, cible, unite, sens haut · bas ; type regularite : n séances par semaine, activite, semaines ; type auto : cible 1 à 5 ; type classement : n = dans les n premiers, competition (id de la compétition prévue ou faite ; vide = n'importe laquelle depuis debut) ; type acquis), echeance (jour, ou 0), horizon (vision · annees · saison · cycle · semaine, ou vide = déduit de l'échéance), sert (id des objectifs qu'il sert), debut (heure d'où l'on compte), atteintLe (heure où l'athlète l'a confirmé atteint, ou 0 ; Gᴿ ne le marque jamais seul), abandonne, auto (1 à 5), acquis, note. 1.9 : importance (grand · important · plaisir), pour un objectif daté.",
    mesure:
      'Une mesure (santé) : date (heure), test (nom), valeur, unite, seance (id de la journée tests). 1.9 : cote (g · d), corps (poids ce jour-là, kg, pour un test rapporté au poids).',
    bilan: 'Un bilan écrit : horizon (saison), saison (année où elle finit), date (heure), texte.',
    test: "Un test à soi, ou un test de l'app changé (base = sa clé) : nom, qualite (doigts · tirage · gainage · souplesse · endurance · puissance · condition · technique · mental), unite, sens (haut = plus c'est mieux · bas = moins c'est mieux), protocole, essais, repos (s), actif (fait partie des journées tests). 1.9 : cotes (vrai : gauche et droite à part), relatif (vrai : lu en % du poids), prise (mm), tenue (s).",
    episode:
      'Un épisode de blessure (santé) : titre, zone, cote (côté), debut (heure), fin (heure, ou 0), douleur (id), lignes [{date, sorte (avis · reeducation · retour · rechute · note), texte}], exercices (id de fiches). 1.9 : detail (voir douleur).',
    fiche:
      "Un exercice de la bibliothèque : base (id de la fiche de l'app, vide pour un exercice à soi), etat (essaye · reussi · maitrise), favori, dates (jours où il a été fait), et son contenu quand il est à soi ou changé (nom, comment, dose…). 1.9 : compter {compte (reps · duree, ou vide), kilos, cotes} : ce que l'athlète note à cet exercice.",
    entree:
      "Une entrée du journal de vie (elle suit la règle des notes : santé) : sorte (lecture · rencontre · stage · reflexion), date (heure), fin (stage, ou 0), titre, texte, garde (« ce que j'en garde »), livreDe (auteur du livre), avec (qui), lieu, photo (référence d'une photo ou vidéo, jamais le fichier), liens [{type (objectif · qualite · exercice), id}], etoile.",
    moment: "Un moment fort repéré par l'app que l'athlète a retiré : cle (ce que c'était), ote (vrai = retiré).",
    reco: "Une proposition de l'app à laquelle l'athlète a répondu (santé) : date (heure), code (alleger · reprise · collees · temps · retard · filrouge · negligee · test · lundi), cle (la situation), titre, raison (le constat), choix (appliquee · repoussee · vue), gravite (1 ou 2, 0 si rien n'était proposé), rouverte.",
    suspension:
      'Des suspensions sur les doigts : heure, seance (id, ou vide), prise (mm), duree (s, par suspension), series, poids (kg ; moins = allégé, plus = lesté).'
  }
};

/**
 * @param {Element[]} tous
 * @param {string} carnet
 * @param {Date} [quand]
 */
export function exportJson(tous, carnet, quand = new Date()) {
  const vivants = tous.filter(
    e => !estSupprime(e) && (e.carnet === carnet || ['salle', 'secteur', 'bloc', 'site', 'ligne'].includes(e.type))
  );
  return {
    format: FORMAT_EXPORT,
    version: 2, // 2 (1.7.2) : les jours en AAAA-MM-JJ
    formatDesElements: FORMAT,
    cree: quand.toISOString(),
    documentation: DOCUMENTATION,
    elements: vivants
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(aEcrire)
      .map(e => ({
        id: e.id,
        type: e.type,
        modifie: new Date(Math.max(...Object.values(e.champs).map(c => c.t))).toISOString(),
        valeurs: Object.fromEntries(
          Object.keys(e.champs)
            .filter(k => k !== 'supprime' && !(e.type === 'profil' && k === 'photo'))
            .map(k => [k, lire(e, k)])
        )
      }))
  };
}

export const LISEZMOI = [
  'Gᴿ · export en clair',
  '',
  "Ce dossier contient toutes tes données, lisibles sans l'app :",
  '- un tableau CSV par sorte (pour Excel : point-virgule, virgule décimale) ;',
  '- donnees.json : tout, en JSON (format « gr-export », version 2).',
  '',
  'Attention : ces fichiers ne sont pas chiffrés et contiennent des données de santé',
  '(douleurs, forme, nuit, notes, journal, recommandations), les prénoms de tes partenaires et de tes rencontres, et ce que tu penses de tes coachs. Range-les en lieu sûr ou efface-les après usage.',
  '',
  'Dans donnees.json, chaque élément a : id, type, modifie (date de dernière modification), valeurs.',
  DOCUMENTATION.dates,
  '',
  ...Object.entries(DOCUMENTATION.types).map(([t, d]) => `${t} · ${d}`),
  ''
].join('\r\n');

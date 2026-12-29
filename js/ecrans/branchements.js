// Le branchement des écrans : la liste complète, chargée une fois au démarrage (app.js). Un nouvel écran s'ajoute ici et dans registre.js.

import { ecranAtteint } from './cap/atteint.js';
import { construireSaison } from './cap/construiresaison.js';
import { editeurObjectif } from './cap/editeurobjectif.js';
import { ficheObjectif } from './cap/ficheobjectif.js';
import { ficheSaison } from './cap/saison.js';
import { ecranChercher } from './carnet/chercher.js';
import { editeurEntree } from './carnet/editeurentree.js';
import { ficheEntree } from './carnet/entree.js';
import { seancePassee } from './carnet/journal.js';
import { ecranMontrer } from './carnet/montrer.js';
import { nouvelleSeancePassee } from './carnet/nouvelleseancepassee.js';
import { ecranCompetition } from './competition/competition.js';
import { ficheCompetition } from './competition/fichecompetition.js';
import { ecranTours } from './competition/tours.js';
import { ecranDoigts } from './corps/doigts.js';
import { editeurEpisode, ficheEpisode } from './corps/episodes.js';
import { ecranEtat } from './corps/etat.js';
import { ecranNoterDoigts } from './corps/noterdoigts.js';
import { ecranSante } from './corps/sante.js';
import { assistant } from './cycle/assistant.js';
import { ecranDosage } from './cycle/dosage.js';
import { ficheCycle } from './cycle/fichecycle.js';
import { ecranFinCycle } from './cycle/fincycle.js';
import { ecranGrille } from './cycle/grille.js';
import { ecranModeles } from './cycle/modeles.js';
import { ecranProgramme } from './cycle/programme.js';
import { ecranSeanceEnParties } from './cycle/seanceenparties.js';
import { ecranBatterie } from './data/batterie.js';
import { ecranCapacites } from './data/capacites.js';
import { ecranCoachs } from './data/coachs.js';
import { editeurTest } from './data/editeurtest.js';
import { ficheCoach } from './data/fichecoach.js';
import { ficheTest } from './data/fichetest.js';
import { ecranNiveau } from './data/niveau.js';
import { ecranStats } from './data/stats.js';
import { ecranTests } from './data/tests.js';
import { creerCle, revoirCle } from './depart/secours.js';
import { ficheBloc } from './lieux/bloc.js';
import { ficheLigne } from './lieux/ficheligne.js';
import { ecranGrandeVoie } from './lieux/grandevoie.js';
import { ecranMesLieux } from './lieux/meslieux.js';
import { ecranModifierSalle } from './lieux/modifiersalle.js';
import { modifierSite } from './lieux/modifiersite.js';
import { nouvelleSalle } from './lieux/nouvellesalle.js';
import { ficheSalle } from './lieux/salle.js';
import { ecranSeanceFalaise } from './lieux/seancefalaise.js';
import { ficheSite } from './lieux/site.js';
import { ecranActivites } from './outils/activites.js';
import { ecranAffiche } from './outils/affiche.js';
import { ecranAide } from './outils/aide.js';
import { ecranBibliotheque } from './outils/bibliotheque.js';
import { editeurFiche } from './outils/editeurfiche.js';
import { ecranFiche } from './outils/fiche.js';
import { afficherReglages } from './outils/reglages.js';
import { ecranRepriseGrimpe } from './outils/reprisegrimpe.js';
import { ecranRoutine } from './outils/routine.js';
import { ecranResume, ouvrirSauvegarde } from './outils/sauvegarde.js';
import { ecranAppliquer } from './plan/appliquerreco.js';
import { editeurPrevue } from './plan/editeurprevue.js';
import { ecranJournal } from './plan/journalrecos.js';
import { fichePrevue } from './plan/prevue.js';
import { brancher } from './registre.js';
import { ecranBilan } from './seance/bilan.js';
import { demarrerSeance } from './seance/demarrer.js';
import { ecranMinuteur } from './seance/minuteur.js';
import { ecranEnMarche } from './seance/minuteurenmarche.js';
import { ecranSeance } from './seance/seance.js';

brancher({
  ecranAtteint,
  construireSaison,
  editeurObjectif,
  ficheObjectif,
  ficheSaison,
  ecranChercher,
  editeurEntree,
  ficheEntree,
  seancePassee,
  ecranMontrer,
  nouvelleSeancePassee,
  ecranCompetition,
  ficheCompetition,
  ecranTours,
  ecranDoigts,
  editeurEpisode,
  ficheEpisode,
  ecranEtat,
  ecranNoterDoigts,
  ecranSante,
  assistant,
  ecranDosage,
  ficheCycle,
  ecranFinCycle,
  ecranGrille,
  ecranModeles,
  ecranProgramme,
  ecranSeanceEnParties,
  ecranBatterie,
  ecranCapacites,
  ecranCoachs,
  editeurTest,
  ficheCoach,
  ficheTest,
  ecranNiveau,
  ecranStats,
  ecranTests,
  creerCle,
  revoirCle,
  ficheBloc,
  ficheLigne,
  ecranGrandeVoie,
  ecranMesLieux,
  ecranModifierSalle,
  modifierSite,
  nouvelleSalle,
  ficheSalle,
  ecranSeanceFalaise,
  ficheSite,
  ecranActivites,
  ecranAffiche,
  ecranAide,
  ecranBibliotheque,
  editeurFiche,
  ecranFiche,
  afficherReglages,
  ecranRepriseGrimpe,
  ecranRoutine,
  ecranResume,
  ouvrirSauvegarde,
  ecranAppliquer,
  editeurPrevue,
  ecranJournal,
  fichePrevue,
  ecranBilan,
  demarrerSeance,
  ecranMinuteur,
  ecranEnMarche,
  ecranSeance
});

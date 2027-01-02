// Petites pièces partagées par les écrans du plan (0.2) : listes du carnet, source d'un plan
// (initiale ronde, violet pour un coach, ocre pour moi : Q254.2), dates, pilule d'activité.

import { seul } from '../../noyau/memejour.js';
import { activites, nomActivite } from '../../mots/activites.js';
import { lireAffiche } from '../../noyau/affichage.js';
import { bornes, horizonDe, lireDurees } from '../../noyau/cap.js';
import { batterie, mesuresFc } from '../../noyau/capacites.js';
import { passagesCompetition } from '../../noyau/competition.js';
import { semainesEntre } from '../../noyau/dates.js';
import { departsDe } from '../../noyau/entrainement.js';
import { mesFiches } from '../../noyau/fiches.js';
import { mesuresLues } from '../../noyau/mesures.js';
import { lire } from '../../noyau/modele.js';
import { genreCycle } from '../../noyau/plan.js';
import { reglage } from '../../noyau/reglages.js';
import { aSurveiller } from '../../noyau/surveiller.js';
import { monCarnet, proprietaire } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/activites.js').Activite} Activite */

/** @param {string} type */
const miens = type => coffre.liste(type).filter(e => e.carnet === monCarnet());

/** Le profil de l'athlète, s'il existe. */
export const monProfil = () => coffre.liste('profil').find(p => p.carnet === proprietaire());

/** « Ce que j'affiche » (1.5) : une partie est-elle allumée ? */
let gardeA = { rev: -1, v: lireAffiche(undefined) };

export function ceQueJaffiche() {
  if (gardeA.rev !== coffre.revision()) gardeA = { rev: coffre.revision(), v: lireAffiche(monProfil()) };
  return gardeA.v;
}

/** @param {import('../../noyau/affichage.js').Partie} k */
export const affiche = k => ceQueJaffiche()[k];

/** 1.9 (PR12) : « Comment tu t'entraînes ? » : 'debute', 'seul', 'coach', ou '' (jamais répondu). */
export const monEntrainement = () => String(lire(monProfil() ?? /** @type {any} */ ({ champs: {} }), 'entrainement', ''));

/** 1.9 (PR12) : ses valeurs de départ, réglées une par une. */
export const mesDeparts = () => departsDe(monProfil());

/** Nom d'une activité, de base ou à soi. @param {string} a */
export const nomAct = a => nomActivite(seul(a), coffre.trouver);

/** Calculées une fois tant que le coffre ne change pas. */
let garde = { rev: -1, carnet: '', l: /** @type {Activite[]} */ ([]) };

/** 1.4.1 : toutes mes activités, masquées comprises, dans l'ordre de Mes activités. */
export function mesActivites() {
  if (garde.rev !== coffre.revision() || garde.carnet !== monCarnet())
    garde = { rev: coffre.revision(), carnet: monCarnet(), l: activites(miens('activite')) };
  return garde.l;
}

/** @param {string} cle */
export const activiteDe = cle => mesActivites().find(a => a.cle === seul(cle));

/** Celles qu'on propose : pas les masquées, sauf celles déjà choisies. @param {string[]} [avec] */
export const activitesProposees = (avec = []) => mesActivites().filter(a => !a.masquee || avec.includes(a.cle));

export const horsCharge = () =>
  new Set(
    mesActivites()
      .filter(a => !a.charge)
      .map(a => a.cle)
  );

export const mesSeances = () => miens('seance');

/** 1.3 : les passages notés, plus les réussites cotées des compétitions (Q376) : ce que regardent niveau, critères et feux verts. */
export const mesReussites = () => [...miens('passage'), ...passagesCompetition(mesSeances())];

/** 1.5 : le journal de vie éteint ne se montre plus nulle part ; il reste dans le coffre, la sauvegarde et les exports. */
export const mesEntrees = () => (affiche('journal') ? miens('entree') : []);

export const mesPrevues = () => miens('prevue');

export const mesCoachs = () => miens('coach').sort((a, b) => String(lire(a, 'nom', '')).localeCompare(String(lire(b, 'nom', ''))));

export const mesModeles = () => miens('modele');

export const mesMinuteurs = () => miens('minuteur');

/** 0.3 : objectifs, mesures et bilans du carnet. */
export const mesObjectifs = () => miens('objectif');

/** 1.9 (PR3) : les valeurs prêtes à lire (côté le plus faible, % du poids) ; mesMesuresBrutes : ce qui a été noté. */
export const mesMesuresBrutes = () => miens('mesure');

export const mesMesures = () => {
  const tests = mesTests(),
    fc = tests.find(t => t.cle === 'fc');
  return [...mesuresLues(miens('mesure'), tests), ...mesuresFc(miens('jour'), fc?.nom ?? '')];
};

/** 1.1 : batterie de tests, épisodes, exercices suivis, douleurs. */
export const elementsTests = () => miens('test');

export const mesTests = () => batterie(elementsTests());

export const mesEpisodes = () => miens('episode').sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));

export const mesExercices = () => mesFiches(miens('fiche'), mesSeances());

/** 1.9 (PR24) : la charge en falaise, minutes par essai, réglables. */
export const minutesParEssai = () => {
  const p = monProfil();
  return { voie: reglage(p, 'chargeVoie'), bloc: reglage(p, 'chargeBloc') };
};

export const mesDouleurs = () => miens('douleur');

/** Mes douleurs qui font mal, en clair : quand, où, de quel côté. */
export const douleursDites = () =>
  mesDouleurs()
    .filter(d => Number(lire(d, 'intensite', 0)) > 0)
    .map(d => ({ t: Number(lire(d, 'heure', 0)), zone: String(lire(d, 'zone', 'autre')), cote: String(lire(d, 'cote', '')) }));

export const mesJours = () => miens('jour');

/** La phase du cycle en cours à un instant (le premier qui la couvre). @param {number} t */
export function phaseDu(t) {
  for (const c of mesCycles()) {
    const k = semainesEntre(Number(lire(c, 'debut', 0)), t);
    const fin = Number(lire(c, 'termine', 0));
    if (k >= 0 && k < Number(lire(c, 'semaines', 0)) && (!fin || t < fin))
      return String(/** @type {string[]} */ (lire(c, 'phases', []))[k] ?? '');
  }
  return '';
}

/** « À surveiller » sur le carnet (Q269). */
export const signaux = () =>
  aSurveiller({
    douleurs: mesDouleurs(),
    jours: mesJours(),
    seances: mesSeances(),
    prevues: mesPrevues(),
    passages: miens('passage'),
    hors: horsCharge(),
    phaseDu,
    minutes: minutesParEssai()
  });

/**
 * Moi, Capacités et Santé regardent toute la carrière : les autres années se déchiffrent une fois, puis l'écran
 * se redessine s'il est encore là (Q246). @param {string} repere sélecteur de l'écran @param {() => void} redessiner
 */
export function touteLaCarriere(repere, redessiner) {
  if (!coffre.estToutOuvert())
    coffre
      .toutOuvrir()
      .then(() => {
        if (document.querySelector(repere)) redessiner();
      })
      .catch(() => {});
}

/** 1.5 : le journal des recommandations, de la plus récente à la plus ancienne, et les suspensions. */
export const mesRecos = () =>
  miens('reco').sort((a, b) => Number(lire(b, 'date', 0)) - Number(lire(a, 'date', 0)) || b.id.localeCompare(a.id));

export const mesSuspensions = () => miens('suspension');

export const mesBilans = () => miens('bilan');

/** 1.6 (Q474) : les durées des groupes de Cap, réglées par l'athlète, et où elles mènent aujourd'hui. */
export const dureesCap = () => lireDurees(lire(monProfil() ?? VIDE, 'dureesCap', null));

/** Mois de début de saison (profil, septembre par défaut, Q267.4). */
export const moisSaison = () => Math.max(1, Math.min(12, Number(lire(monProfil() ?? VIDE, 'debutSaison', 9)) || 9));

export const bornesCap = () => bornes(dureesCap(), moisSaison());

const VIDE = /** @type {Element} */ (/** @type {unknown} */ ({ id: '', type: 'profil', champs: {} }));

/** Le groupe d'un objectif. @param {Element} o */
export const groupeDe = o => horizonDe(o, Date.now(), bornesCap());

/** Cycles, du plus ancien au plus récent. */
export const mesCycles = () => miens('cycle').sort((a, b) => Number(lire(a, 'debut', 0)) - Number(lire(b, 'debut', 0)));

/** Les cycles en cours (plusieurs plans en même temps, Q251). */
export const cyclesEnCours = () => mesCycles().filter(c => genreCycle(c) === 'encours');

/** Prévues d'un cycle. @param {Element} c */
export const prevuesDu = c => mesPrevues().filter(p => lire(p, 'cycle', '') === c.id);

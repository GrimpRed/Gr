// Petites pièces partagées par les écrans du plan (0.2) : listes du carnet, source d'un plan
// (initiale ronde, violet pour un coach, ocre pour moi : Q254.2), dates, pilule d'activité.

import { reglage } from '../noyau/reglages.js';
import { departsDe } from '../noyau/entrainement.js';
import { h, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import { semainesEntre } from '../noyau/calculs.js';
import * as coffre from '../stockage/coffre.js';
import { monCarnet, proprietaire } from '../session.js';
import { lire } from '../noyau/modele.js';
import { genreCycle } from '../noyau/plan.js';
import { bornes, horizonDe, lireDurees } from '../noyau/cap.js';
import { batterie, mesuresFc } from '../noyau/capacites.js';
import { mesuresLues } from '../noyau/mesures.js';
import { mesFiches } from '../noyau/fiches.js';
import { aSurveiller } from '../noyau/surveiller.js';
import { passagesCompetition } from '../noyau/competition.js';
import * as AC from '../noyau/activites.js';
import { lireAffiche } from '../noyau/affichage.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

/** @param {string} type */
const miens = (type) => coffre.liste(type).filter(e => e.carnet === monCarnet());

/** « Ce que j'affiche » (1.5) : une partie est-elle allumée ? */
let gardeA = { rev: -1, v: lireAffiche(undefined) };
export function ceQueJaffiche() { if (gardeA.rev !== coffre.revision()) gardeA = { rev: coffre.revision(), v: lireAffiche(coffre.liste('profil').find(p => p.carnet === proprietaire())) }; return gardeA.v; }
/** @param {import('../noyau/affichage.js').Partie} k */
export const affiche = (k) => ceQueJaffiche()[k];

/** 1.9 (PR12) : « Comment tu t'entraînes ? » : 'debute', 'seul', 'coach', ou '' (jamais répondu). */
export const monEntrainement = () => String(lire(coffre.liste('profil').find(p => p.carnet === proprietaire()) ?? /** @type {any} */ ({ champs: {} }), 'entrainement', ''));
/** 1.9 (PR12) : ses valeurs de départ, réglées une par une. */
export const mesDeparts = () => departsDe(coffre.liste('profil').find(p => p.carnet === proprietaire()));

export const P = T.plan;
export const C = T.cycle;

/** @param {number} t @param {Intl.DateTimeFormatOptions} o */
export const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);
/** « lun. 4 janv. » @param {number} t */
export const dateCourte = (t) => date(t, { weekday: 'short', day: 'numeric', month: 'short' });
/** « 4 janv. » @param {number} t */
export const jourMois = (t) => date(t, { day: 'numeric', month: 'short' });
/** Nom d'une activité, de base ou à soi. @param {string} a */
export const nomAct = (a) => AC.nomActivite(a, coffre.trouver);

/** @typedef {import('../noyau/activites.js').Activite} Activite */
/** Calculées une fois tant que le coffre ne change pas. */
let garde = { rev: -1, carnet: '', l: /** @type {Activite[]} */ ([]) };
/** 1.4.1 : toutes mes activités, masquées comprises, dans l'ordre de Mes activités. */
export function mesActivites() {
  if (garde.rev !== coffre.revision() || garde.carnet !== monCarnet()) garde = { rev: coffre.revision(), carnet: monCarnet(), l: AC.activites(miens('activite')) };
  return garde.l;
}
/** @param {string} cle */
export const activiteDe = (cle) => mesActivites().find(a => a.cle === cle);
/** Celles qu'on propose : pas les masquées, sauf celles déjà choisies. @param {string[]} [avec] */
export const activitesProposees = (avec = []) => mesActivites().filter(a => !a.masquee || avec.includes(a.cle));
export const horsCharge = () => new Set(mesActivites().filter(a => !a.charge).map(a => a.cle));
/** La classe de couleur : celle de base, ou « perso » et sa couleur. @param {string} cle */
export function classeAct(cle) {
  if (cle in T.seance.activites) return cle;
  const e = coffre.trouver(cle);
  return `perso c-${AC.couleurValide(e ? lire(e, 'couleur', '') : '')}`;
}
/** Sa couleur, pour un fond. @param {string} cle */
export const couleurAct = (cle) => !cle ? '' : cle in T.seance.activites ? `var(--${cle})` : `var(--a-${AC.couleurValide(lire(coffre.trouver(cle) ?? /** @type {any} */ ({ champs: {} }), 'couleur', ''))})`;
/** Une ou deux lettres (deux quand la première est déjà prise). @param {string} cle */
export const initialeAct = (cle) => cle === 'competition' ? '◆' : activiteDe(cle)?.initiale ?? nomAct(cle).slice(0, 1);
/** Le signe d'une activité dans un bouton : son pictogramme, ou son initiale si elle est à soi. @param {string} cle */
const signeAct = (cle) => PICTOS[/** @type {'bloc'} */ (cle)] ? picto(PICTOS[/** @type {'bloc'} */ (cle)], { taille: 22 }) : h('b.initiale-act', { 'aria-hidden': 'true' }, initialeAct(cle));
/**
 * Choisir une activité (Ac3) : même ordre partout, sur toute la largeur. @param {string} choisie @param {(cle: string) => void} choisir @param {string} aria
 */
export function choixActivite(choisie, choisir, aria) {
  const l = activitesProposees([choisie]);
  return h('div.boites', { role: 'group', 'aria-label': aria, 'data-nom': 'activites', class: l.length > 6 ? 'compactes' : '', style: `grid-template-columns:repeat(${l.length <= 4 ? l.length : l.length > 6 ? 4 : 3},minmax(0,1fr))` },   // 1.5.1 (AU31)
   
    ...l.map(a => h('button.boite.activite', { class: classeAct(a.cle), 'aria-pressed': String(choisie === a.cle), on: { click: () => choisir(a.cle) } }, signeAct(a.cle), h('span.nom-act', a.nom))));
}
/** Nom d'une phase. @param {string} p */
export const nomPhase = (p) => C.phases[/** @type {'base'} */ (p)] ?? '';

export const mesSeances = () => miens('seance');
/** 1.3 : les passages notés, plus les réussites cotées des compétitions (Q376) : ce que regardent niveau, critères et feux verts. */
export const mesReussites = () => [...miens('passage'), ...passagesCompetition(mesSeances())];
/** 1.5 : le journal de vie éteint ne se montre plus nulle part ; il reste dans le coffre, la sauvegarde et les exports. */
export const mesEntrees = () => affiche('journal') ? miens('entree') : [];
export const mesPrevues = () => miens('prevue');
export const mesCoachs = () => miens('coach').sort((a, b) => String(lire(a, 'nom', '')).localeCompare(String(lire(b, 'nom', ''))));
export const mesModeles = () => miens('modele');
export const mesMinuteurs = () => miens('minuteur');
/** 0.3 : objectifs, mesures et bilans du carnet. */
export const mesObjectifs = () => miens('objectif');
/** 1.9 (PR3) : les valeurs prêtes à lire (côté le plus faible, % du poids) ; mesMesuresBrutes : ce qui a été noté. */
export const mesMesuresBrutes = () => miens('mesure');
export const mesMesures = () => { const tests = mesTests(), fc = tests.find(t => t.cle === 'fc'); return [...mesuresLues(miens('mesure'), tests), ...mesuresFc(miens('jour'), fc?.nom ?? '')]; };
/** 1.1 : batterie de tests, épisodes, exercices suivis, douleurs. */
export const elementsTests = () => miens('test');
export const mesTests = () => batterie(elementsTests());
export const mesEpisodes = () => miens('episode').sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
export const mesExercices = () => mesFiches(miens('fiche'), mesSeances());
/** 1.9 (PR24) : la charge en falaise, minutes par essai, réglables. */
export const minutesParEssai = () => { const p = coffre.liste('profil').find(x => x.carnet === proprietaire()); return { voie: reglage(p, 'chargeVoie'), bloc: reglage(p, 'chargeBloc') }; };
export const mesDouleurs = () => miens('douleur');
export const mesJours = () => miens('jour');
/** La phase du cycle en cours à un instant (le premier qui la couvre). @param {number} t */
export function phaseDu(t) {
  for (const c of mesCycles()) {
    const k = semainesEntre(Number(lire(c, 'debut', 0)), t);
    const fin = Number(lire(c, 'termine', 0));
    if (k >= 0 && k < Number(lire(c, 'semaines', 0)) && (!fin || t < fin)) return String((/** @type {string[]} */ (lire(c, 'phases', [])))[k] ?? '');
  }
  return '';
}
/** « À surveiller » sur le carnet (Q269). */
export const signaux = () => aSurveiller({ douleurs: mesDouleurs(), jours: mesJours(), seances: mesSeances(), prevues: mesPrevues(), passages: miens('passage'), hors: horsCharge(), phaseDu, minutes: minutesParEssai() });
/**
 * Moi, Capacités et Santé regardent toute la carrière : les autres années se déchiffrent une fois, puis l'écran
 * se redessine s'il est encore là (Q246). @param {string} repere sélecteur de l'écran @param {() => void} redessiner
 */
export function touteLaCarriere(repere, redessiner) {
  if (!coffre.estToutOuvert()) coffre.toutOuvrir().then(() => { if (document.querySelector(repere)) redessiner(); }).catch(() => {});
}
/** Le mot d'un chiffre (D13) : pastille « stable », « à surveiller »… @param {string} mot */
export const pastilleMot = (mot) => mot ? h('span.mot', { class: mot }, T.mots[/** @type {'stable'} */ (mot)] ?? mot) : null;
/** 1.5 : le journal des recommandations, de la plus récente à la plus ancienne, et les suspensions. */
export const mesRecos = () => miens('reco').sort((a, b) => Number(lire(b, 'date', 0)) - Number(lire(a, 'date', 0)) || b.id.localeCompare(a.id));
export const mesSuspensions = () => miens('suspension');
export const mesBilans = () => miens('bilan');
/** 1.6 (Q474) : les durées des groupes de Cap, réglées par l'athlète, et où elles mènent aujourd'hui. */
export const dureesCap = () => lireDurees(lire(leProfil() ?? VIDE, 'dureesCap', null));
/** Mois de début de saison (profil, septembre par défaut, Q267.4). */
export const moisSaison = () => Math.max(1, Math.min(12, Number(lire(leProfil() ?? VIDE, 'debutSaison', 9)) || 9));
export const bornesCap = () => bornes(dureesCap(), moisSaison());
const leProfil = () => coffre.liste('profil').find(p => p.carnet === proprietaire());
const VIDE = /** @type {Element} */ (/** @type {unknown} */ ({ id: '', type: 'profil', champs: {} }));
/** Le groupe d'un objectif. @param {Element} o */
export const groupeDe = (o) => horizonDe(o, Date.now(), bornesCap());
/** « saison · 31 août 2027 », « un jour · sans date ». @param {Element} o */
export function sousObjectif(o) {
  const e = Number(lire(o, 'echeance', 0));
  return `${T.cap.horizonsCourt[groupeDe(o)]} · ${e ? date(e, { day: 'numeric', month: 'short', year: 'numeric' }) : T.cap.sansDate}`;
}
/** Cycles, du plus ancien au plus récent. */
export const mesCycles = () => miens('cycle').sort((a, b) => Number(lire(a, 'debut', 0)) - Number(lire(b, 'debut', 0)));
/** Les cycles en cours (plusieurs plans en même temps, Q251). */
export const cyclesEnCours = () => mesCycles().filter(c => genreCycle(c) === 'encours');
/** Prévues d'un cycle. @param {Element} c */
export const prevuesDu = (c) => mesPrevues().filter(p => lire(p, 'cycle', '') === c.id);

/**
 * La source d'un plan (cycle ou séance prévue) : « moi » ou un coach.
 * @param {Element} x
 * @returns {{coach: boolean, lettre: string, nom: string, court: string, long: string}}
 */
export function sourceDe(x) {
  if (String(lire(x, 'source', 'moi')) === 'coach') {
    const c = coffre.trouver(String(lire(x, 'coach', '')));
    const nom = c ? String(lire(c, 'nom', '')) : '';
    const n = nom || P.sansNomCoach;
    return { coach: true, lettre: (nom.trim()[0] ?? 'C').toUpperCase(), nom: n, court: P.source.coach(n), long: P.source.coachLong(n) };
  }
  return { coach: false, lettre: 'M', nom: '', court: P.source.moi, long: P.source.moi };
}

/** L'initiale ronde d'une source (Q254.2). @param {Element} x @param {boolean} [grand] */
export function rondSource(x, grand) {
  const s = sourceDe(x);
  return h('span.rond-source', { class: [s.coach ? 'coach' : 'moi', grand ? 'grand' : ''].filter(Boolean).join(' '), title: s.long, 'aria-label': s.long }, s.lettre);
}

/** Lettre ronde d'une activité. @param {string} act */
export const lettreAct = (act) => { const i = initialeAct(act); return h('span.lettre-act', { class: `${classeAct(act)}${i.length > 1 ? ' deux' : ''}`, 'aria-hidden': 'true' }, i); };

/**
 * Les points d'un jour dans un calendrier (1.8) : trois au plus, « +n » à côté ; une compétition, plus large, vient d'abord.
 * @param {string[]} pts les classes : l'activité, puis « fait », « prevu » ou « saute »
 */
export function pointsJour(pts) {
  const comp = pts.filter(c => c.startsWith('competition')), l = [...comp, ...pts.filter(c => !c.startsWith('competition'))], place = comp.length ? 2 : 3;
  const vus = l.length > place ? place - 1 : place;
  return h('span.points-jour', ...l.slice(0, vus).map(c => h('span', { class: c })), l.length > vus && h('b.points-plus', `+${l.length - vus}`));
}

/** Titre d'une séance prévue : son titre, sinon l'activité. @param {Element} p */
export const titrePrevue = (p) => String(lire(p, 'titre', '')) || nomAct(String(lire(p, 'activite', 'bloc')));

/** Bande des phases d'un cycle (ardoise, 1.8) ; la semaine en cours encadrée. @param {string[]} phases @param {number} [actuelle] */
export function bandePhases(phases, actuelle = -1) {
  return h('span.phases-bloc', { 'aria-hidden': 'true' }, ...phases.map((p, i) => h('span', { class: `${p} ${i === actuelle ? 'actuelle' : ''} ${actuelle >= 0 && i > actuelle ? 'avenir' : ''}` })));
}

/** Nom d'un cycle (ou « Cycle du 4 janv. »). @param {Element} c */
export const nomCycle = (c) => String(lire(c, 'nom', '')).trim() || `${C.sansNom} · ${jourMois(Number(lire(c, 'debut', 0)))}`;

// Petites pièces partagées par les écrans du plan (0.2) : listes du carnet, source d'un plan
// (initiale ronde, mauve pour un coach, ocre pour moi : Q254.2), dates, pilule d'activité.

import { h, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { monCarnet } from '../session.js';
import { lire } from '../noyau/modele.js';
import { genreCycle } from '../noyau/plan.js';
import { horizonDe } from '../noyau/cap.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

export const P = T.plan;
export const C = T.cycle;

/** @param {number} t @param {Intl.DateTimeFormatOptions} o */
export const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);
/** « lun. 4 janv. » @param {number} t */
export const dateCourte = (t) => date(t, { weekday: 'short', day: 'numeric', month: 'short' });
/** « 4 janv. » @param {number} t */
export const jourMois = (t) => date(t, { day: 'numeric', month: 'short' });
/** Nom d'une activité. @param {string} a */
export const nomAct = (a) => T.seance.activites[/** @type {'bloc'} */ (a)] ?? a;
/** Nom d'une phase. @param {string} p */
export const nomPhase = (p) => C.phases[/** @type {'base'} */ (p)] ?? '';

/** @param {string} type */
const miens = (type) => coffre.liste(type).filter(e => e.carnet === monCarnet());
export const mesSeances = () => miens('seance');
export const mesPrevues = () => miens('prevue');
export const mesCoachs = () => miens('coach').sort((a, b) => String(lire(a, 'nom', '')).localeCompare(String(lire(b, 'nom', ''))));
export const mesModeles = () => miens('modele');
export const mesMinuteurs = () => miens('minuteur');
/** 0.3 : objectifs, mesures et bilans du carnet. */
export const mesObjectifs = () => miens('objectif');
export const mesMesures = () => miens('mesure');
export const mesBilans = () => miens('bilan');
/** « saison · 31 août 2027 », « vision · sans date ». @param {Element} o */
export function sousObjectif(o) {
  const e = Number(lire(o, 'echeance', 0));
  return `${T.cap.horizonsCourt[horizonDe(o)]} · ${e ? date(e, { day: 'numeric', month: 'short', year: 'numeric' }) : T.cap.sansDate}`;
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
export const lettreAct = (act) => h('span.lettre-act', { class: act, 'aria-hidden': 'true' }, nomAct(act).slice(0, 1));

/** Pilule pleine d'une activité (avec pictogramme). @param {string} act */
export const piluleAct = (act) => h('span.pilule-act', { class: act }, picto(PICTOS[/** @type {'bloc'} */ (act)] ?? PICTOS.bloc, { taille: 13, trait: 2.2 }), nomAct(act));

/** Titre d'une séance prévue : son titre, sinon l'activité. @param {Element} p */
export const titrePrevue = (p) => String(lire(p, 'titre', '')) || nomAct(String(lire(p, 'activite', 'bloc')));

/** Bande des phases d'un cycle (sable, D11) ; la semaine en cours encadrée. @param {string[]} phases @param {number} [actuelle] */
export function bandePhases(phases, actuelle = -1) {
  return h('span.phases-bloc', { 'aria-hidden': 'true' }, ...phases.map((p, i) => h('span', { class: `${p} ${i === actuelle ? 'actuelle' : ''} ${actuelle >= 0 && i > actuelle ? 'avenir' : ''}` })));
}

/** Nom d'un cycle (ou « Cycle du 4 janv. »). @param {Element} c */
export const nomCycle = (c) => String(lire(c, 'nom', '')).trim() || `${C.sansNom} · ${jourMois(Number(lire(c, 'debut', 0)))}`;

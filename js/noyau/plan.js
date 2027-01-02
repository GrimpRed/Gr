// Le plan (Gᴿ 0.2, D7 nouveau, toile page 20) : cycles, séances prévues, modèles.
// Aucun DOM ; tout se calcule à partir des éléments. Rien n'est écrit ici.
//
// Éléments (famille « plan », personnels) :
// - coach   : {nom, depuis} — un coach de l'athlète (Q231 ; sa page viendra avec Moi › Coachs, 1.4)
// - cycle   : {nom, source ('moi'|'coach'), coach (id), texteCoach, depart, debut (lundi, minuit local),
//              semaines, phases[], jours {'0'..'6': activités[]}, objectif, filRouge,
//              seances {'phase|jour|activité': Gabarit}, exceptions {'semaine|jour|activité': Gabarit},
//              feux: Feu[], termine (instant ou 0),
//              1.6 : une séance écrite pour tout le cycle a la clé 'toutes|jour|activité' (parties, une valeur par semaine) ;
//              regle {facultatifs: n} (combien de feux facultatifs suffisent), tests {actif, debut, fin} (journées tests),
//              0.3 : objectifs (id[] des objectifs de Cap), aConstruire (posé par « Construire la saison »), bilan (texte)}
// - prevue  : {cycle, source, coach, jour (minuit local), activite, titre, consigne, etapes[], planB,
//              duree (min), salle, semaine (index dans le cycle), cle ('semaine|jour|activité'),
//              deplacee, sautee, raisonSaut,
//              1.6 : parties (celles de cette semaine ; etapes les redit en texte),
//              1.5 : effort (visé, 1 à 10, 0 = pas dit), allegee (changée par une recommandation : le cycle ne l'écrase plus)}
// - modele  : {nom, semaines, phases, jours, seances, exceptions, feux, objectif, filRouge, texteCoach, recu}
// - minuteur: {nom, travail (s), pause (s), series, son}
// La séance faite (journal) garde une copie de ses étapes : {prevue, etapes[], etapesFaites[]}.
// Journal et plan restent séparés (leçon de Grimpe) : effacer un plan n'efface aucune séance.

import { BASE, lireActivites, versFichier } from './activites.js';
import { compte, coteCommune, duree, enPourcent, essaisParRang, lireTaux, SEMAINES_CONSOLIDE, tauxTenu } from './calculs.js';
import { JOUR, jourSemaine, lundi, minuit, plusJours, prochainLundi, semainesEntre } from './dates.js';
import { INCLINAISONS, rang } from './echelles.js';
import { cleVoie } from './falaise.js';
import { lireMoments, momentDuCycle, MOMENTS, ordreMoment, seul } from './memejour.js';
import { valeurPour } from './mesures.js';
import { estSupprime, lire } from './modele.js';
import { enEtapes, lireParties, pourSemaine } from './parties.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {(id: string) => Element|undefined} Trouver */
/** @typedef {'decharge'|'respiration'|'base'|'construction'|'realisation'} Phase */
/**
 * @typedef {{titre: string, consigne?: string, etapes: string[], planB?: string, duree?: number, moment?: string, parties?: import('./parties.js').Partie[]}} Gabarit
 */

/** La raison d'une séance retirée d'une semaine allégée (1.5) : elle ne compte pas comme une séance ratée. */
export const ALLEGE = 'Semaine allégée';

/** La clé d'une activité : une de base, ou l'identifiant d'une activité à soi (1.4.1). @typedef {string} Activite */

/**
 * Un feu vert : un critère de cote (calculé sur les 4 dernières semaines) ou un texte coché à la main.
 * 0.3 : ou un objectif de Cap atteint (Q294 : feux verts reliés aux objectifs).
 * 1.6 : séances faites du cycle, douleur au plus, test qui atteint une valeur ; `obligatoire` : la règle du cycle ne s'en passe pas ;
 * une cote peut se compter depuis le début du cycle, et seulement en tête.
 * @typedef {{type: 'cote', discipline: Discipline, cote: string, blocs: number, lieu?: 'salle'|'falaise', taux?: number, inclinaison?: string, assurage?: 'tete', depuis?: 'cycle', obligatoire?: boolean}
 *  |{type: 'texte', texte: string, fait?: boolean, obligatoire?: boolean}|{type: 'objectif', objectif: string, obligatoire?: boolean}
 * |{type: 'seances', n: number, quoi?: 'grimpe', obligatoire?: boolean}|{type: 'douleur', zone: string, max: number, semaines: number, obligatoire?:
 * boolean}
 *  |{type: 'test', test: string, cible: number, unite?: string, sens: 'haut'|'bas', obligatoire?: boolean}} Feu
 */

/**
 * Ce que regardent les feux d'un cycle (1.6). Sans lui, une cote se compte sur les 4 dernières semaines, comme avant.
 * @typedef {{debut: number, fin: number, prevues: Element[], seances: Element[], douleurs: Element[], mesures: Element[]}} DuCycle
 */

/**
 * Ce que l'assistant construit (Q252b). Tout est facultatif.
 * @typedef {Object} Brouillon
 * @property {string} nom
 * @property {'moi'|'coach'} source
 * @property {string} coach        identifiant d'un élément coach, ou ''
 * @property {string} texteCoach   le programme du coach, tel quel
 * @property {'zero'|'modele'|'precedent'|'coach'} depart
 * @property {string} modele       modèle de départ, ou ''
 * @property {number} debut        lundi de la première semaine
 * @property {number} semaines
 * @property {Phase[]} phases
 * @property {Record<string, Activite[]>} jours
 * @property {Record<string, string>} [moments] 1.12 : matin, apresmidi ou soir, par « jour|clé »
 * @property {string} objectif     ce que le cycle sert, en mots
 * @property {string[]} objectifs  0.3 : les objectifs de Cap qu'il sert
 * @property {string} filRouge
 * @property {Record<string, Gabarit>} seances
 * @property {Record<string, Gabarit>} exceptions
 * @property {Feu[]} feux
 * @property {string[]} absentes  1.9 (PR19) : « semaine|jour|activité » : cette séance n'existe pas cette semaine-là
 * @property {boolean} vides  1.9 (PR12) : l'app ne propose pas les séances de ce cycle
 * @property {boolean} enParties  1.6 : les séances proposées sont en parties (un cycle d'avant garde les siennes en texte)
 * @property {string} theme  1.6 : le frein travaillé, ou ''
 * @property {Record<string, string>} roles  1.6 : le rôle de chaque séance de la semaine proposée, « jour|activité »
 * @property {{facultatifs: number}|null} regle  1.6 : combien de feux facultatifs suffisent (null : tous)
 * @property {{actif: boolean, debut: number, fin: number}} tests  1.6 : journées tests, jours (0 = lundi) de la première et de la
 * dernière semaine
 */

/** Phases, de la plus légère à la plus intense (sable, D11). */
export const PHASES = /** @type {const} */ (['decharge', 'respiration', 'base', 'construction', 'realisation']);

/** Activités de grimpe « dures » : deux jours collés sont signalés (alerte, jamais bloquante). */
const GRIMPE = new Set(['bloc', 'voie', 'competition']);

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

/**
 * Phases par défaut : base au début, construction, une semaine de réalisation, une de décharge à la fin.
 * @param {number} n
 * @returns {Phase[]}
 */
export function phasesParDefaut(n) {
  if (n <= 0) return [];
  if (n === 1) return ['construction'];
  if (n === 2) return ['construction', 'decharge'];
  if (n === 3) return ['base', 'construction', 'decharge'];
  const base = Math.max(1, Math.round(n * 0.25));
  const constr = Math.max(0, n - base - 2);
  return [...Array(base).fill('base'), ...Array(constr).fill('construction'), 'realisation', 'decharge'];
}

/**
 * Ajuste la liste des phases à un nouveau nombre de semaines (on garde ce qui a été choisi).
 * @param {Phase[]} ph
 * @param {number} n
 */
export function ajusterPhases(ph, n) {
  if (ph.length === n) return ph;
  if (ph.length > n) return ph.slice(0, n);
  const d = phasesParDefaut(n);
  return [...ph, ...d.slice(ph.length)];
}

/**
 * Étapes d'une séance prévue (ou d'un gabarit) : une par ligne, lignes vides ignorées.
 * @param {Element|{etapes?: unknown}} x
 * @returns {string[]}
 */
export function etapesDe(x) {
  const e = 'champs' in x ? lire(/** @type {Element} */ (x), 'etapes', /** @type {unknown} */ ([])) : x.etapes;
  return (Array.isArray(e) ? e : String(e ?? '').split('\n')).map(v => String(v).trim()).filter(Boolean);
}

/**
 * La séance faite pour une séance prévue (la plus récente si plusieurs).
 * @param {Element} prevue @param {Element[]} seances
 */
export function seanceDe(prevue, seances) {
  return vivants(seances)
    .filter(s => lire(s, 'prevue', '') === prevue.id)
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))[0];
}

/**
 * Statut d'une séance prévue.
 * @param {Element} prevue @param {Element[]} seances @param {number} [maintenant]
 * @returns {'faite'|'en-cours'|'aujourdhui'|'sautee'|'avenir'|'passee'}
 * « sautee » : marquée à la main ; « passee » : jour passé sans séance (rien n'est demandé).
 */
export function statut(prevue, seances, maintenant = Date.now()) {
  const s = seanceDe(prevue, seances);
  if (s) return lire(s, 'fin', 0) ? 'faite' : 'en-cours';
  if (lire(prevue, 'sautee', false)) return 'sautee';
  const jour = minuit(Number(lire(prevue, 'jour', 0)));
  const auj = minuit(maintenant);
  if (jour === auj) return 'aujourdhui';
  return jour < auj ? 'passee' : 'avenir';
}

/**
 * Prévues entre deux instants, triées par jour.
 * @param {Element[]} prevues
 * @param {number} de
 * @param {number} a
 */
export function prevuesEntre(prevues, de, a) {
  return vivants(prevues)
    .filter(p => {
      const j = Number(lire(p, 'jour', 0));
      return j >= de && j < a;
    })
    .sort((x, y) => Number(lire(x, 'jour', 0)) - Number(lire(y, 'jour', 0)) || rangMoment(x) - rangMoment(y));
}

/** 1.9 (PR10) : matin, après-midi, soir ; pas dit : après ceux qui le disent. */
const rangMoment = (/** @type {Element} */ p) => ordreMoment(lire(p, 'moment', ''));

/** Fin d'un cycle (lundi qui suit sa dernière semaine). @param {Element} c */
export function finCycle(c) {
  return plusJours(Number(lire(c, 'debut', 0)), 7 * Math.max(0, Number(lire(c, 'semaines', 0))));
}

/**
 * Genre d'un cycle par rapport à aujourd'hui.
 * @param {Element} c @param {number} [maintenant]
 * @returns {'encours'|'avenir'|'passe'}
 */
export function genreCycle(c, maintenant = Date.now()) {
  if (Number(lire(c, 'termine', 0))) return 'passe';
  const d = Number(lire(c, 'debut', 0));
  if (maintenant < d) return 'avenir';
  return maintenant < finCycle(c) ? 'encours' : 'passe';
}

/**
 * Où en est un cycle : semaine en cours (index), sa phase, séances faites sur prévues.
 * @param {Element} c @param {Element[]} prevues (de ce cycle) @param {Element[]} seances @param {number} [maintenant]
 */
export function etatCycle(c, prevues, seances, maintenant = Date.now()) {
  const n = Math.max(0, Number(lire(c, 'semaines', 0)));
  /** @type {Phase[]} */
  const phases = lire(c, 'phases', []);
  const debut = Number(lire(c, 'debut', 0));
  const k = semainesEntre(debut, maintenant);
  const semaine = Math.max(0, Math.min(n - 1, k));
  const ps = vivants(prevues).filter(p => !(lire(p, 'sautee', false) && String(lire(p, 'raisonSaut', '')) === ALLEGE));
  const st = ps.map(p => statut(p, seances, maintenant));
  const faites = st.filter(s => s === 'faite').length;
  const dues = st.filter(s => s !== 'avenir' && s !== 'aujourdhui' && s !== 'en-cours').length;
  return {
    semaines: n,
    semaine,
    phase: phases[semaine] ?? '',
    phases,
    faites,
    total: ps.length,
    dues,
    sautees: st.filter(s => s === 'sautee').length
  };
}

/** Clé d'un gabarit par phase. @param {string} phase @param {number} j @param {string} act */
export const cleGabarit = (phase, j, act) => `${phase}|${j}|${act}`;

/** Clé d'une exception (une semaine). @param {number} w @param {number} j @param {string} act */
export const cleException = (w, j, act) => `${w}|${j}|${act}`;

/** 1.6 : une séance écrite une seule fois, pour toutes les semaines du cycle. */
export const TOUTES = 'toutes';

/**
 * Le gabarit d'une séance d'un cycle : l'exception de la semaine, sinon celui de tout le cycle (1.6), sinon celui de la phase,
 * sinon un gabarit vide au nom de l'activité.
 * @param {Pick<Brouillon, 'phases'|'seances'|'exceptions'>} b @param {number} w @param {number} j @param {string} act
 * @param {(act: string, phase: string, jour: number) => Gabarit} [defaut]
 * @returns {Gabarit}
 */
export function gabaritDe(b, w, j, act, defaut) {
  const ex = b.exceptions?.[cleException(w, j, act)];
  if (ex) return ex;
  const ph = b.phases[w] ?? '';
  return (
    b.seances?.[cleGabarit(TOUTES, j, act)] ??
    b.seances?.[cleGabarit(ph, j, act)] ??
    (defaut ? defaut(act, ph, j) : { titre: '', etapes: [] })
  );
}

/**
 * Un gabarit tel qu'il sera la semaine `w` : ses parties avec leur nombre, redites en étapes.
 * @param {Gabarit} g
 * @param {number} w
 * @returns {Gabarit}
 */
export function pourLaSemaine(g, w) {
  if (!g.parties?.length) return g;
  const parties = pourSemaine(g.parties, w);
  return { ...g, parties, etapes: enEtapes(parties) };
}

/**
 * Premier jour sans séance, d'abord avant la première séance de la semaine (1.6, tests au début).
 * @param {Record<string, string[]>} jours
 */
export const jourTestsDebut = jours => {
  const l = [0, 1, 2, 3, 4, 5, 6].find(j => !(jours[String(j)] ?? []).length);
  return l ?? 0;
};

/** Dernier jour sans séance (1.6, tests à la fin). @param {Record<string, string[]>} jours */
export const jourTestsFin = jours => {
  const l = [6, 5, 4, 3, 2, 1, 0].find(j => !(jours[String(j)] ?? []).length);
  return l ?? 6;
};

/**
 * Ce qu'une séance prend de la prévue qu'elle a remplie (1.12, CV1, CV3) : le lien, et ses étapes si elle n'en a pas.
 * @param {Element} prevue
 * @param {boolean} [aDesEtapes]
 * @returns {Record<string, unknown>}
 */
export function reprendrePrevue(prevue, aDesEtapes = false) {
  const parties = /** @type {unknown[]} */ (lire(prevue, 'parties', []));
  return {
    prevue: prevue.id,
    ...(aDesEtapes ? {} : { etapes: etapesDe(prevue), etapesFaites: [], ...(parties.length ? { parties } : {}) })
  };
}

/** Le moment du cycle, sauf si la séance de cette semaine a le sien. @param {Gabarit} g @param {string} m @returns {Gabarit} */
const avecMoment = (g, m) => (g.moment !== undefined || !m ? g : { ...g, moment: m });

/**
 * Les séances prévues d'un brouillon de cycle : une par semaine, jour et activité choisis.
 * @param {Brouillon} b
 * @param {(act: string, phase: string, jour: number) => Gabarit} [defaut]
 * @returns {Array<{semaine: number, jour: number, activite: string, cle: string, gabarit: Gabarit}>}
 */
export function seancesDuBrouillon(b, defaut) {
  const out = [];
  for (let w = 0; w < b.semaines; w++) {
    for (let j = 0; j < 7; j++) {
      for (const act of b.jours[String(j)] ?? []) {
        if (b.absentes?.includes(cleException(w, j, act))) continue;
        out.push({
          semaine: w,
          jour: plusJours(b.debut, 7 * w + j),
          activite: seul(act),
          cle: cleException(w, j, act),
          gabarit: avecMoment(pourLaSemaine(gabaritDe(b, w, j, act, defaut), w), momentDuCycle(b, j, act))
        });
      }
      if (b.tests?.actif && ((w === 0 && j === b.tests.debut) || (b.semaines > 1 && w === b.semaines - 1 && j === b.tests.fin)))
        out.push({
          semaine: w,
          jour: plusJours(b.debut, 7 * w + j),
          activite: 'tests',
          cle: cleException(w, j, 'tests'),
          gabarit: gabaritDe({ ...b, seances: {} }, w, j, 'tests', defaut)
        });
    }
  }
  return out;
}

/** Ce qu'une séance changée à part garde pour elle. */
const CONTENU = ['titre', 'consigne', 'etapes', 'planB', 'duree', 'parties', 'moment', 'activite', 'source', 'coach'];

/**
 * Ce qu'il faut écrire pour (re)poser les séances prévues d'un cycle (Q51) : on ne touche
 * jamais au passé ni à ce qui est fait ou commencé ; une séance déplacée à la main garde son jour.
 * @param {Brouillon} b
 * @param {Element[]} existantes prévues de ce cycle
 * @param {Element[]} seances
 * @param {number} [maintenant]
 * @param {(act: string, phase: string, jour: number) => Gabarit} [defaut]
 * @param {(Pick<Brouillon, 'debut'|'semaines'|'phases'|'jours'> & {absentes?: string[]})|null} [avant] 1.5.1 (AU4) : le cycle tel qu'il
 * était ; une séance qu'il demandait
 *   et qui n'existe plus a été supprimée par l'athlète, elle ne revient pas
 * @returns {{creer: Array<Record<string, unknown>>, changer: Array<{el: Element, valeurs: Record<string, unknown>}>,
 *   retirer: Element[], gardees: Element[]}} gardees : changées à part, leur contenu reste (Q528)
 */
export function planifier(b, existantes, seances, maintenant = Date.now(), defaut, avant = null) {
  const auj = minuit(maintenant);
  const voulues = seancesDuBrouillon(b, defaut);
  const parCle = new Map(vivants(existantes).map(p => [String(lire(p, 'cle', '')), p]));
  /** @type {Array<Record<string, unknown>>} */ const creer = [];
  /** @type {Array<{el: Element, valeurs: Record<string, unknown>}>} */ const changer = [];
  /** @type {Element[]} */ const retirer = [];
  /** @type {Element[]} */ const gardees = [];
  const intouchable = (/** @type {Element} */ p) => {
    const s = statut(p, seances, maintenant);
    return s === 'faite' || s === 'en-cours' || Number(lire(p, 'jour', 0)) < auj || Boolean(lire(p, 'allegee', false));
  };
  const supprimees = new Set(
    avant
      ? seancesDuBrouillon(/** @type {Brouillon} */ ({ seances: {}, exceptions: {}, ...avant }))
          .map(v => v.cle)
          .filter(k => !parCle.has(k))
      : []
  );
  const vues = new Set();
  for (const v of voulues) {
    vues.add(v.cle);
    const valeurs = {
      jour: v.jour,
      activite: v.activite,
      semaine: v.semaine,
      cle: v.cle,
      source: b.source,
      coach: b.source === 'coach' ? b.coach : '',
      titre: v.gabarit.titre ?? '',
      consigne: v.gabarit.consigne ?? '',
      etapes: etapesDe(v.gabarit),
      planB: v.gabarit.planB ?? '',
      duree: v.gabarit.duree ?? 0
    };
    const deja = parCle.get(v.cle);
    if (v.gabarit.moment || (deja && lire(deja, 'moment', ''))) Object.assign(valeurs, { moment: v.gabarit.moment ?? '' });
    // 1.6 : une séance en texte n'a pas de parties ; le champ ne s'écrit que s'il sert, pour ne pas toucher aux autres
    if (v.gabarit.parties?.length || (deja && /** @type {unknown[]} */ (lire(deja, 'parties', [])).length))
      Object.assign(valeurs, { parties: v.gabarit.parties ?? [] });
    if (deja) {
      if (intouchable(deja)) continue;
      const { jour, ...reste } = valeurs;
      /** @type {Record<string, unknown>} */
      const diff = {};
      for (const [k, x] of Object.entries(lire(deja, 'deplacee', false) ? reste : valeurs))
        if (JSON.stringify(lire(deja, k)) !== JSON.stringify(x)) diff[k] = x;
      // Q528 : une séance changée à part garde son contenu ; seuls son jour et sa semaine suivent le cycle
      if (lire(deja, 'aPart', false)) {
        for (const k of CONTENU) delete diff[k];
        gardees.push(deja);
      }
      if (Object.keys(diff).length) changer.push({ el: deja, valeurs: diff });
    } else if (v.jour >= auj && !supprimees.has(v.cle)) creer.push(valeurs);
  }
  for (const [cle, p] of parCle) if (!vues.has(cle) && !intouchable(p)) retirer.push(p);
  return { creer, changer, retirer, gardees };
}

/**
 * Un feu vert « cote » : où on en est sur les 4 dernières semaines (blocs différents réussis
 * à cette cote commune ou plus dure). B17 (audit) : une cote inconnue n'est jamais atteinte,
 * et un passage sans bloc précis ne compte pas comme un bloc différent.
 * 1.6 : ou depuis le début du cycle, dans une inclinaison, seulement en tête.
 * @param {{discipline: Discipline, cote: string, blocs: number, lieu?: 'salle'|'falaise', taux?: number, inclinaison?: string, assurage?:
 * 'tete', depuis?: 'cycle'}} c
 * @param {Element[]} passages
 * @param {Trouver} trouver
 * @param {number} [maintenant]
 * @param {number} [debutCycle]
 */
export function avancementCritere(c, passages, trouver, maintenant = Date.now(), debutCycle = 0) {
  const depuis = c.depuis === 'cycle' && debutCycle ? debutCycle : maintenant - SEMAINES_CONSOLIDE * 7 * JOUR;
  const garde = (/** @type {Element} */ p) =>
    (!c.assurage || String(lire(p, 'assurage', '')) === c.assurage) &&
    (!c.inclinaison || String(lire(trouver(String(lire(p, 'bloc', ''))) ?? p, 'inclinaison', '')) === c.inclinaison);
  const seuil = rang(c.discipline, c.cote);
  const reussis = new Set();
  if (seuil < 0) return { blocs: 0, requis: c.blocs, atteint: false, pct: null };
  for (const p of vivants(passages)) {
    const t = Number(lire(p, 'heure', 0));
    if (t < depuis || t > maintenant || lire(p, 'resultat') !== 'ok') continue;
    const idBloc = cleVoie(p);
    if (!idBloc || !garde(p)) continue;
    const cc = coteCommune(p, trouver);
    if (
      !cc ||
      cc.discipline !== c.discipline ||
      Boolean(cc.falaise) !== (c.lieu === 'falaise') ||
      !compte(p, cc) ||
      rang(c.discipline, cc.eq) < seuil
    )
      continue;
    reussis.add(idBloc);
  }
  // 1.5.1 : un taux de réussite à cette cote, si on en a demandé un
  const e = c.taux
    ? essaisParRang(passages, trouver, { discipline: c.discipline, lieu: c.lieu ?? 'salle', de: depuis, a: maintenant, garder: garde }).get(
        seuil
      )
    : undefined;
  return {
    blocs: reussis.size,
    requis: c.blocs,
    atteint: c.blocs > 0 && reussis.size >= c.blocs && tauxTenu(e, c.taux ?? 0),
    pct: c.taux ? enPourcent(e) : null
  };
}

/**
 * Un feu vert, calculé (cote) ou coché (texte).
 * @param {Feu} f
 * @param {Element[]} passages
 * @param {Trouver} trouver
 * @param {number} [maintenant]
 * @param {DuCycle} [cy] 1.6 : le cycle du feu
 * @returns {{atteint: boolean, texte: string, compte: string, fait?: number, requis?: number, pct?: number|null}} fait sur requis (1.17) :
 * pour les feux qui se comptent
 */
export function etatFeu(f, passages, trouver, maintenant = Date.now(), cy) {
  if (f.type === 'seances') {
    const n = cy
      ? vivants(cy.prevues).filter(p => {
          const a = String(lire(p, 'activite', ''));
          // 1.14 (Q539) : toutes, ou la grimpe seulement
          return (f.quoi === 'grimpe' ? a === 'bloc' || a === 'voie' : a !== 'tests') && statut(p, cy.seances, maintenant) === 'faite';
        }).length
      : 0;
    return { atteint: n >= f.n, texte: '', compte: `${Math.min(n, f.n)}/${f.n}`, fait: n, requis: f.n };
  }
  if (f.type === 'douleur') {
    // la dernière partie du cycle, ou les dernières semaines s'il est en cours ; tant que rien n'est commencé, rien n'est vert
    const a = cy ? Math.min(maintenant, cy.fin) : maintenant,
      de = Math.max(cy?.debut ?? 0, a - f.semaines * 7 * JOUR);
    const pires = cy
      ? vivants(cy.douleurs)
          .filter(d => (!f.zone || lire(d, 'zone', '') === f.zone) && Number(lire(d, 'heure', 0)) >= de && Number(lire(d, 'heure', 0)) <= a)
          .map(d => Number(lire(d, 'intensite', 0)))
      : [];
    const pire = pires.length ? Math.max(...pires) : 0,
      assez = Boolean(cy) && a - (cy?.debut ?? 0) >= Math.min(f.semaines * 7, 7) * JOUR;
    return { atteint: assez && pire <= f.max, texte: '', compte: cy && maintenant >= cy.debut ? `${pire}/10` : '' };
  }
  if (f.type === 'test') {
    const nom = f.test.trim().toLowerCase();
    const m = cy
      ? vivants(cy.mesures)
          .filter(
            x =>
              String(lire(x, 'test', ''))
                .trim()
                .toLowerCase() === nom &&
              Number(lire(x, 'date', 0)) >= cy.debut &&
              Number(lire(x, 'date', 0)) <= maintenant
          )
          .sort((x, y) => Number(lire(y, 'date', 0)) - Number(lire(x, 'date', 0)))[0]
      : undefined;
    const v = m ? (valeurPour(m, f.unite) ?? NaN) : NaN;
    return {
      atteint: Number.isFinite(v) && (f.sens === 'bas' ? v <= f.cible : v >= f.cible),
      texte: '',
      compte: Number.isFinite(v) ? String(v).replace('.', ',') : '—'
    };
  }
  if (f.type === 'texte') return { atteint: Boolean(f.fait), texte: f.texte, compte: f.fait ? '✓' : '' };
  if (f.type === 'objectif') {
    const o = trouver(f.objectif);
    const ok = Boolean(o && !estSupprime(o) && Number(lire(o, 'atteintLe', 0)));
    return { atteint: ok, texte: o ? String(lire(o, 'titre', '')) : '', compte: ok ? '✓' : '' };
  }
  const a = avancementCritere(f, passages, trouver, maintenant, cy?.debut ?? 0);
  return {
    atteint: a.atteint,
    texte: '',
    compte: `${Math.min(a.blocs, a.requis)}/${a.requis}${a.pct !== null ? ` · ${a.pct} %` : ''}`,
    fait: a.blocs,
    requis: a.requis,
    pct: a.pct
  };
}

/**
 * La règle du cycle (1.6, W12) : tous les feux obligatoires, plus assez de facultatifs. Sans règle écrite, tous les feux comptent.
 * @param {Feu[]} feux @param {boolean[]} verts @param {{facultatifs: number}|null|undefined} regle
 */
export function regleTenue(feux, verts, regle) {
  if (!feux.length) return false;
  const fac = feux.map((f, i) => (f.obligatoire ? null : verts[i])).filter(x => x !== null),
    besoin = regle ? Math.min(fac.length, Math.max(0, regle.facultatifs)) : fac.length;
  return feux.every((f, i) => !f.obligatoire || verts[i]) && fac.filter(Boolean).length >= besoin;
}

/**
 * Alertes sur l'ensemble des plans (Q251) : jamais bloquantes, seulement des conseils.
 * - deux jours de grimpe collés (bloc ou voie, quel que soit le plan) ;
 * - plus de deux séances le même jour ;
 * - une semaine de plus de 6 séances ;
 * - un cycle de plus de 6 semaines sans semaine de décharge.
 * @param {Array<{jour: number, activite: string}>} seances prévues (de tous les plans)
 * @param {{phases?: string[]}} [cycle]
 * @param {{suite: number, semaine: number, parJour: number}} [lim] 1.9 (PR4) : les limites du moment, d'après l'habitude
 * @returns {Array<{code: 'colles'|'jour'|'semaine'|'decharge', jour?: number, n?: number}>}
 */
export function alertesPlan(seances, cycle, lim = { suite: 1, semaine: 6, parJour: 2 }) {
  /** @type {Array<{code: 'colles'|'jour'|'semaine'|'decharge', jour?: number, n?: number}>} */
  const out = [];
  /** @type {Map<number, string[]>} */
  const parJour = new Map();
  for (const s of seances) {
    const j = minuit(s.jour);
    parJour.set(j, [...(parJour.get(j) ?? []), s.activite]);
  }
  const jours = [...parJour.keys()].sort((a, b) => a - b);
  for (const j of jours) {
    const acts = parJour.get(j) ?? [];
    if (acts.length > lim.parJour) out.push({ code: 'jour', jour: j, n: acts.length });
    let n = 0;
    for (let k = j; (parJour.get(k) ?? []).some(a => GRIMPE.has(a)); k = plusJours(k, -1)) n++;
    if (n > lim.suite) out.push({ code: 'colles', jour: j, n });
  }
  /** @type {Map<number, number>} */
  const parSemaine = new Map();
  for (const s of seances) {
    const l = lundi(s.jour);
    parSemaine.set(l, (parSemaine.get(l) ?? 0) + 1);
  }
  for (const [l, n] of parSemaine) if (n > lim.semaine) out.push({ code: 'semaine', jour: l, n });
  if (cycle?.phases && cycle.phases.length > 6 && !cycle.phases.includes('decharge')) out.push({ code: 'decharge' });
  return out;
}

/**
 * Où déplacer une séance (1.6, W16) : les jours libres de la même semaine qui ont un jour de repos à côté ; sinon ceux de la
 * semaine d'après. Des conseils : tous les jours restent permis.
 * @param {number} jour minuit du jour où elle est @param {Set<number>} occupes minuits des autres séances @param {number} auj minuit
 */
export function joursConseilles(jour, occupes, auj) {
  const l = plusJours(jour, -jourSemaine(jour)),
    bons = (/** @type {number} */ l0) =>
      [0, 1, 2, 3, 4, 5, 6]
        .map(k => plusJours(l0, k))
        .filter(j => j !== jour && j >= auj && !occupes.has(j) && (!occupes.has(plusJours(j, -1)) || !occupes.has(plusJours(j, 1))));
  const ici = bons(l);
  return ici.length ? ici : bons(plusJours(l, 7));
}

/**
 * Durée habituelle d'une activité : la médiane des 10 dernières séances finies (au moins 3), en ms ; sinon null.
 * @param {Element[]} seances @param {string} activite
 */
export function dureeHabituelle(seances, activite) {
  const ds = vivants(seances)
    .filter(s => lire(s, 'activite') === activite && lire(s, 'fin', 0) && !lire(s, 'falaise', false))
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))
    .slice(0, 10)
    .map(s => duree(s))
    .filter(d => d > 0)
    .sort((a, b) => a - b);
  return ds.length >= 3 ? ds[Math.floor(ds.length / 2)] : null;
}

/**
 * Jours habituels (pour un cycle « de zéro ») : l'activité la plus fréquente de chaque jour
 * sur les 8 dernières semaines (au moins 2 fois). Sans historique : aucun jour (rien en dur).
 * @param {Element[]} seances
 * @param {number} [maintenant]
 * @param {(cle: string) => boolean} [permis] les activités proposées (1.4.1 : pas les masquées)
 * @returns {Record<string, Activite[]>}
 */
export function joursHabituels(seances, maintenant = Date.now(), permis = () => true) {
  const depuis = maintenant - 56 * JOUR;
  /** @type {Record<string, Record<string, number>>} */
  const compte = {};
  for (const s of vivants(seances)) {
    if (
      !lire(s, 'fin', 0) ||
      ['competition', 'tests'].includes(String(lire(s, 'activite', ''))) ||
      !permis(String(lire(s, 'activite', 'bloc')))
    )
      continue;
    const t = Number(lire(s, 'debut', 0));
    if (t < depuis || t > maintenant) continue;
    const j = String(jourSemaine(t));
    compte[j] ??= {};
    const a = String(lire(s, 'activite', 'bloc'));
    compte[j][a] = (compte[j][a] ?? 0) + 1;
  }
  /** @type {Record<string, Activite[]>} */
  const jours = {};
  for (let j = 0; j < 7; j++) {
    const c = Object.entries(compte[String(j)] ?? {}).sort((a, b) => b[1] - a[1])[0];
    jours[String(j)] = c && c[1] >= 2 ? [/** @type {Activite} */ (c[0])] : [];
  }
  return jours;
}

/** Nombre de séances par semaine d'un brouillon. @param {Record<string, string[]>} jours */
export const seancesParSemaine = jours => Object.values(jours).reduce((n, l) => n + l.length, 0);

/**
 * Toutes les séances d'un cycle, sans celles qui manquent certaines semaines (1.9.1, la grille).
 * @param {{jours?: Record<string, string[]>, semaines?: number, absentes?: string[]}} b
 */
export const seancesEnTout = b => {
  const s = Number(b.semaines) || 0;
  return (
    seancesParSemaine(b.jours ?? {}) * s -
    new Set(
      (b.absentes ?? []).filter(k => {
        const [w, j, a] = k.split('|');
        return Number(w) < s && (b.jours?.[j] ?? []).includes(a);
      })
    ).size
  );
};

/** Combien par semaine, en moyenne. @param {Parameters<typeof seancesEnTout>[0]} b */
export const parSemaine = b => Math.round(seancesEnTout(b) / Math.max(1, Number(b.semaines) || 1));

/**
 * Un brouillon tiré d'un cycle ou d'un modèle (Du cycle précédent, D'un modèle, ✎ d'une fiche).
 * @param {Element|Record<string, unknown>} x @param {Partial<Brouillon>} [par]
 * @returns {Brouillon}
 */
export function brouillonDe(x, par = {}) {
  const v = (/** @type {string} */ k, /** @type {unknown} */ d) =>
    'champs' in x ? lire(/** @type {Element} */ (x), k, d) : (/** @type {Record<string, unknown>} */ (x)[k] ?? d);
  const semaines = Number(v('semaines', 6)) || 6;
  return {
    nom: String(v('nom', '')),
    source: /** @type {'moi'|'coach'} */ (v('source', 'moi')),
    coach: String(v('coach', '')),
    texteCoach: String(v('texteCoach', '')),
    depart: /** @type {Brouillon['depart']} */ (v('depart', 'zero')),
    modele: '',
    debut: Number(v('debut', 0)) || prochainLundi(),
    semaines,
    phases: ajusterPhases(/** @type {Phase[]} */ (v('phases', [])), semaines),
    jours: /** @type {Record<string, Activite[]>} */ (structuredClone(v('jours', {}))),
    objectif: String(v('objectif', '')),
    objectifs: /** @type {string[]} */ ([.../** @type {string[]} */ (v('objectifs', []))]),
    filRouge: String(v('filRouge', '')),
    seances: /** @type {Record<string, Gabarit>} */ (structuredClone(v('seances', {}))),
    exceptions: /** @type {Record<string, Gabarit>} */ (structuredClone(v('exceptions', {}))),
    feux: /** @type {Feu[]} */ (structuredClone(v('feux', []))).map(f => (f.type === 'texte' ? { ...f, fait: false } : f)),
    absentes: [.../** @type {string[]} */ (v('absentes', []))],
    moments: /** @type {Record<string, string>} */ (structuredClone(v('moments', {}))),
    vides: Boolean(v('vides', false)),
    enParties: Boolean(v('enParties', false)),
    theme: String(v('theme', '')),
    roles: /** @type {Record<string, string>} */ (structuredClone(v('roles', {}))),
    regle: /** @type {Brouillon['regle']} */ (structuredClone(v('regle', null))),
    tests: /** @type {Brouillon['tests']} */ ({ actif: false, debut: 0, fin: 5, .../** @type {object} */ (v('tests', {})) }),
    ...par
  };
}

/**
 * Les valeurs d'un modèle tirées d'un brouillon (sans dates, sans coach, sans rien de la santé).
 * @param {Brouillon} b
 */
export function modeleDe(b) {
  // 0.3 : les feux reliés à un objectif de Cap ne quittent pas le cycle (ils pointent vers tes objectifs)
  const feux = /** @type {Feu[]} */ (
    b.feux
      .filter(f => f.type !== 'objectif')
      .map(f => (f.type === 'texte' ? { type: 'texte', texte: f.texte, ...(f.obligatoire ? { obligatoire: true } : {}) } : f))
  );
  return {
    nom: b.nom,
    semaines: b.semaines,
    phases: b.phases,
    jours: b.jours,
    seances: b.seances,
    exceptions: b.exceptions,
    feux,
    objectif: b.objectif,
    filRouge: b.filRouge,
    texteCoach: b.texteCoach,
    ...(b.enParties ? { enParties: true } : {}),
    ...(b.absentes.length ? { absentes: b.absentes } : {}),
    ...(Object.keys(b.moments ?? {}).length ? { moments: b.moments } : {}),
    ...(b.vides ? { vides: true } : {}),
    ...(b.theme ? { theme: b.theme } : {}),
    ...(b.regle ? { regle: b.regle } : {}),
    ...(b.tests?.actif ? { tests: b.tests } : {})
  };
}

// ---- Fichier de programme (Q235 : recevoir un programme ou un modèle par fichier, en clair) ----
export const FORMAT_PROGRAMME = 'gr-programme';

const TEXTE_MAX = 4000;

/**
 * 1.4.1 (Q413.5) : les activités à soi partent avec leur nom et leur couleur, rien d'autre ; `trouver` les nomme.
 * @param {Brouillon} b @param {string} [auteur] @param {Trouver} [trouver]
 */
export function exporterProgramme(b, auteur = '', trouver = () => undefined) {
  const { modele, activites } = versFichier(modeleDe(b), trouver);
  return JSON.stringify(
    { format: FORMAT_PROGRAMME, version: 1, auteur, ...(Object.keys(activites).length ? { activites } : {}), modele },
    null,
    1
  );
}

/**
 * Lit un fichier de programme reçu (il peut venir de n'importe qui) : seuls les champs connus
 * sont gardés, textes tronqués, nombres bornés. Renvoie null si ce n'en est pas un.
 * 1.4.1 : `activitesRecues` nomme les activités à soi du fichier ; l'écran les rapproche de celles de l'athlète.
 * @param {string} texte
 * @returns {Record<string, unknown>|null}
 */
export function lireProgramme(texte) {
  /** @type {any} */
  let d;
  try {
    d = JSON.parse(texte);
  } catch {
    return null;
  }
  if (!d || d.format !== FORMAT_PROGRAMME || typeof d.modele !== 'object' || !d.modele) return null;
  const m = d.modele;
  const txt = (/** @type {unknown} */ x, n = 200) => String(x ?? '').slice(0, n);
  const semaines = Math.max(1, Math.min(52, Math.round(Number(m.semaines) || 1)));
  const phases = (Array.isArray(m.phases) ? m.phases : [])
    .slice(0, semaines)
    .map((/** @type {unknown} */ p) => (PHASES.includes(/** @type {any} */ (p)) ? p : 'base'));
  const recues = lireActivites(d.activites);
  const connue = (/** @type {unknown} */ a) =>
    typeof a === 'string' && /^[^#]+(#[2-9])?$/.test(a) && (BASE.includes(/** @type {any} */ (seul(a))) || Object.hasOwn(recues, seul(a)));
  /** @type {Record<string, string[]>} */
  const jours = {};
  // 1.9.1 : avec la grille, un jour réunit les activités de toutes les semaines
  for (let j = 0; j < 7; j++)
    jours[String(j)] = (Array.isArray(m.jours?.[String(j)]) ? m.jours[String(j)] : []).filter(connue).slice(0, 12);
  /** @param {any} g @returns {Gabarit} */
  const gab = g => ({
    titre: txt(g?.titre, 80),
    consigne: txt(g?.consigne, 600),
    etapes: (Array.isArray(g?.etapes) ? g.etapes : []).slice(0, 30).map((/** @type {unknown} */ e) => txt(e, 200)),
    planB: txt(g?.planB, 300),
    duree: Math.max(0, Math.min(600, Math.round(Number(g?.duree) || 0))),
    ...(MOMENTS.includes(g?.moment) || g?.moment === '' ? { moment: g.moment } : {}),
    ...(lireParties(g?.parties).length ? { parties: lireParties(g.parties) } : {})
  });
  /** @param {any} o */
  const gabs = o =>
    Object.fromEntries(
      Object.entries(o && typeof o === 'object' ? o : {})
        .slice(0, 400)
        .filter(([k]) => /^[a-z0-9]+\|\d\|[a-z]+\d{0,2}(#[2-9])?$/.test(k) && connue(k.slice(k.lastIndexOf('|') + 1)))
        .map(([k, g]) => [k, gab(g)])
    );
  const entier = (/** @type {unknown} */ v, /** @type {number} */ de, /** @type {number} */ a) =>
    Math.max(de, Math.min(a, Math.round(Number(v) || 0)));
  /** @param {any} f @returns {Feu|null} */
  const lireFeu = f => {
    const o = f?.obligatoire ? { obligatoire: true } : {};
    if (f?.type === 'cote' && ['bloc', 'voie'].includes(f.discipline))
      return {
        type: 'cote',
        discipline: f.discipline,
        cote: txt(f.cote, 6),
        blocs: entier(f.blocs || 1, 1, 20),
        ...(f.lieu === 'falaise' ? { lieu: 'falaise' } : {}),
        ...(lireTaux(f.taux) ? { taux: lireTaux(f.taux) } : {}),
        ...(Object.hasOwn(INCLINAISONS, String(f.inclinaison)) ? { inclinaison: String(f.inclinaison) } : {}),
        ...(f.assurage === 'tete' ? { assurage: 'tete' } : {}),
        ...(f.depuis === 'cycle' ? { depuis: 'cycle' } : {}),
        ...o
      };
    if (f?.type === 'seances') return { type: 'seances', n: entier(f.n, 1, 400), ...(f.quoi === 'grimpe' ? { quoi: 'grimpe' } : {}), ...o };
    if (f?.type === 'douleur')
      return { type: 'douleur', zone: txt(f.zone, 20), max: entier(f.max, 0, 10), semaines: entier(f.semaines, 1, 12), ...o };
    if (f?.type === 'test' && txt(f.test, 60) && Number.isFinite(Number(f.cible)))
      return {
        type: 'test',
        test: txt(f.test, 60),
        cible: Number(f.cible),
        unite: txt(f.unite, 12),
        sens: f.sens === 'bas' ? 'bas' : 'haut',
        ...o
      };
    return txt(f?.texte) ? { type: 'texte', texte: txt(f.texte), ...o } : null;
  };
  const feux = /** @type {Feu[]} */ ((Array.isArray(m.feux) ? m.feux : []).slice(0, 12).map(lireFeu).filter(Boolean));
  return {
    nom: txt(m.nom, 80) || 'Programme reçu',
    semaines,
    phases: ajusterPhases(phases, semaines),
    jours,
    seances: gabs(m.seances),
    exceptions: gabs(m.exceptions),
    feux,
    objectif: txt(m.objectif, 300),
    filRouge: txt(m.filRouge, 200),
    texteCoach: txt(m.texteCoach, TEXTE_MAX),
    ...(m.enParties ? { enParties: true } : {}),
    ...(m.vides ? { vides: true } : {}),
    ...(Array.isArray(m.absentes) && m.absentes.length
      ? {
          absentes: m.absentes
            .slice(0, 2000)
            .filter(
              (/** @type {unknown} */ k) =>
                typeof k === 'string' && /^\d{1,2}\|[0-6]\|[a-z]+\d{0,2}(#[2-9])?$/.test(k) && connue(k.slice(k.lastIndexOf('|') + 1))
            )
        }
      : {}),
    ...(m.moments && typeof m.moments === 'object' ? { moments: lireMoments(m.moments, connue) } : {}),
    ...(m.theme ? { theme: txt(m.theme, 20) } : {}),
    ...(m.regle ? { regle: { facultatifs: entier(m.regle.facultatifs, 0, 12) } } : {}),
    ...(m.tests?.actif ? { tests: { actif: true, debut: entier(m.tests.debut, 0, 6), fin: entier(m.tests.fin, 0, 6) } } : {}),
    auteur: txt(d.auteur, 60),
    recu: true,
    ...(Object.keys(recues).length ? { activitesRecues: recues } : {})
  };
}

// ---- Terminer et rouvrir un cycle (1.5.3, R38) ----
/**
 * Les séances qui partent du plan quand on arrête un cycle : celles d'aujourd'hui et après, pas encore faites.
 * @param {Element[]} prevues celles du cycle
 * @param {Element[]} seances
 * @param {number} [t]
 */
export function quiPartent(prevues, seances, t = Date.now()) {
  const auj = minuit(t);
  return prevues
    .filter(p => Number(lire(p, 'jour', 0)) >= auj && !['faite', 'en-cours'].includes(statut(p, seances, t)))
    .sort((a, b) => Number(lire(a, 'jour', 0)) - Number(lire(b, 'jour', 0)));
}

/**
 * Une séance retirée par la fin d'un cycle l'est dans les secondes qui suivent ; celles que l'athlète a supprimées lui-même ne reviennent
 * pas.
 */
const MARGE_FIN = 15_000;

/**
 * Rouvrir un cycle terminé avant sa fin : null si ce n'est pas possible (pas terminé, ou ses semaines sont passées).
 * Reviennent les séances parties avec lui, d'aujourd'hui et après, et rien d'autre. Marche aussi pour un cycle terminé avant la 1.5.3.
 * @param {Element} c @param {Element[]} tous tous les éléments, supprimés compris @param {number} [t]
 * @returns {{valeurs: Record<string, unknown>, reviennent: Element[]}|null}
 */
export function rouvrirCycle(c, tous, t = Date.now()) {
  const fin = Number(lire(c, 'termine', 0));
  if (!fin || t >= finCycle(c)) return null;
  const auj = minuit(t),
    siennes = tous.filter(e => e.type === 'prevue' && lire(e, 'cycle', '') === c.id);
  const vivantes = new Set(
    siennes
      .filter(p => !lire(p, 'supprime', false))
      .map(p => String(lire(p, 'cle', '')))
      .filter(Boolean)
  );
  const reviennent = siennes.filter(p => {
    const s = p.champs.supprime;
    return (
      s?.v === true && s.t >= fin && s.t < fin + MARGE_FIN && Number(lire(p, 'jour', 0)) >= auj && !vivantes.has(String(lire(p, 'cle', '')))
    );
  });
  const decisions = /** @type {Array<{date: number}>} */ (lire(c, 'decisions', []));
  return {
    valeurs: { termine: 0, ...(Array.isArray(decisions) ? { decisions: decisions.filter(d => Math.abs(d.date - fin) > MARGE_FIN) } : {}) },
    reviennent
  };
}

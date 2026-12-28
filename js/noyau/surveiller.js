// « À surveiller » (Gᴿ 1.1, Q269, D13, seuils de MESURES.md M1, M9, M10) : douleur, état, charge.
// Des conventions de l'app, jamais un diagnostic. Aucun DOM ; l'écran écrit les phrases.
// Seuils de douleur à faire relire par un professionnel (N25).

import { duree } from './calculs.js';
import { mediane } from './capacites.js';
import { JOUR } from './dates.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'important'|'surveiller'} Niveau */

/**
 * @typedef {{sujet: 'douleur'|'etat'|'charge', niveau: Niveau, code: string, codes: string[], douleur?: Element, jours?: number, n?: number, pct?: number, croise?: boolean}} Signal
 * @typedef {{douleurs: Element[], jours: Element[], seances: Element[], prevues: Element[], passages?: Element[], hors?: Set<string>, phaseDu?: (t: number) => string, maintenant?: number, minutes?: {voie: number, bloc: number}}} Donnees
 */

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

const heureDe = (/** @type {Element} */ d) => Number(lire(d, 'heure', 0));

const force = (/** @type {Element} */ d) => Number(lire(d, 'intensite', 0));

/** Une douleur sans nouvelle depuis 14 jours n'est plus « en cours » (M9). */
export const OUBLI = 14 * JOUR;

/** Une zone qui redevient douloureuse dans les 90 jours après « c'est passé » est une douleur qui revient. */
const RETOUR = 90 * JOUR;

/**
 * 1.9 (PR13) : la suite de chaque douleur. Un doigt précis se suit à part ; mais une ancienne douleur « Doigts » continue si l'athlète
 * dit quel doigt en répondant « encore mal ? », et les notes suivantes de ce doigt la prolongent.
 * @param {Element[]} l de la plus ancienne à la plus récente @returns {string[]} une clé par douleur
 */
function clesSuites(l) {
  /** @type {Map<string, string>} */ const parId = new Map(),
    /** @type {Map<string, string>} */ renvoi = new Map();
  return l.map(d => {
    const lieu = `${lire(d, 'zone', '')}|${lire(d, 'cote', '')}`,
      propre = `${lieu}|${lire(d, 'detail', '')}`,
      avant = parId.get(String(lire(d, 'suiviDe', '')));
    const cle = avant && avant.startsWith(`${lieu}|`) ? avant : (renvoi.get(propre) ?? propre);
    if (avant && cle !== propre && String(lire(d, 'detail', ''))) renvoi.set(propre, cle);
    parId.set(d.id, cle);
    return cle;
  });
}

/**
 * Les douleurs d'une zone et d'un côté, découpées en suites : une suite finit quand la douleur est dite
 * passée, ou après 14 jours sans mention.
 * @param {Element[]} douleurs
 * @param {number} [maintenant]
 * @returns {Array<{cle: string, zone: string, cote: string, detail: string, notes: Element[], passee: boolean}>} de la plus ancienne à la
 * plus récente
 */
export function suites(douleurs, maintenant = Date.now()) {
  /** @type {Map<string, Element[]>} */
  const par = new Map();
  const l0 = vivants(douleurs)
    .filter(d => heureDe(d) && heureDe(d) <= maintenant)
    .sort((a, b) => heureDe(a) - heureDe(b) || a.id.localeCompare(b.id));
  clesSuites(l0).forEach((c, i) => {
    const x = par.get(c);
    if (x) x.push(l0[i]);
    else par.set(c, [l0[i]]);
  });
  /** @type {ReturnType<typeof suites>} */
  const out = [];
  for (const [c, l] of par) {
    const [zone, cote] = c.split('|');
    /** @type {Element[]} */
    let s = [];
    const finir = () => {
      if (s.length)
        out.push({
          cle: c,
          zone,
          cote,
          detail: String(lire([...s].reverse().find(x => lire(x, 'detail', '')) ?? s[0], 'detail', '')),
          notes: s,
          passee: Boolean(lire(s[s.length - 1], 'passee', false))
        });
      s = [];
    };
    for (const d of l) {
      const p = s[s.length - 1];
      if (p && (lire(p, 'passee', false) || heureDe(d) - heureDe(p) > OUBLI)) finir();
      s.push(d);
    }
    finir();
  }
  return out.sort((a, b) => heureDe(a.notes[0]) - heureDe(b.notes[0]));
}

/** Les suites encore en cours. @param {Element[]} douleurs @param {number} [maintenant] */
export const suitesEnCours = (douleurs, maintenant = Date.now()) =>
  suites(douleurs, maintenant)
    .filter(s => !s.passee && maintenant - heureDe(s.notes[s.notes.length - 1]) <= OUBLI && force(s.notes[s.notes.length - 1]) > 0)
    .sort((a, b) => force(b.notes[b.notes.length - 1]) - force(a.notes[a.notes.length - 1]));

/**
 * Niveau d'une douleur en cours (M9) : important si 7 ou plus, si elle dure (« encore mal ? oui » deux fois, ou
 * toujours notée 14 jours après) ; à surveiller si 4 ou plus deux fois en 10 jours, si elle monte jusqu'à 4,
 * si elle touche doigts ou poignet à 5 ou plus, ou si elle revient.
 * @param {ReturnType<typeof suites>[number]} s @param {ReturnType<typeof suites>} toutes @param {number} [maintenant]
 * @returns {Signal|null}
 */
export function signalDouleur(s, toutes, maintenant = Date.now()) {
  const d = s.notes[s.notes.length - 1],
    debut = heureDe(s.notes[0]);
  const jours = Math.max(0, Math.round((maintenant - debut) / JOUR));
  const encore = s.notes.filter(x => lire(x, 'suiviDe', '')).length;
  /** @type {string[]} */
  const important = [],
    codes = [];
  if (force(d) >= 7) important.push('forte');
  if (encore >= 2 || heureDe(d) - debut >= 14 * JOUR) important.push('dure');
  const recentes = s.notes.filter(x => heureDe(x) > maintenant - 10 * JOUR && force(x) >= 4);
  const avant = s.notes[s.notes.length - 2];
  if (recentes.length >= 2) codes.push('repete');
  if (avant && force(d) >= 4 && force(d) > force(avant)) codes.push('monte');
  if (['doigts', 'poignet'].includes(s.zone) && force(d) >= 5) codes.push('doigts');
  if (
    toutes.some(
      x => x !== s && x.passee && x.cle === s.cle && heureDe(x.notes[0]) < debut && debut - heureDe(x.notes[x.notes.length - 1]) <= RETOUR
    )
  )
    codes.push('revient');
  const tous = [...important, ...codes];
  if (!tous.length) return null;
  return {
    sujet: 'douleur',
    niveau: important.length ? 'important' : 'surveiller',
    code: tous[0],
    codes: tous,
    douleur: d,
    jours,
    n: force(d)
  };
}

/** Midi d'un élément « jour ». @param {Element} j */
const midi = j => new Date(`${lire(j, 'date', '')}T12:00`).getTime();

/**
 * Ce que disent la forme, les nuits, les douleurs et les séances à un instant (M10).
 * @param {Donnees} x
 * @param {number} t
 * @returns {string[]}
 */
function codesEtat(x, t) {
  /** @type {string[]} */
  const codes = [];
  const js = vivants(x.jours)
    .filter(j => midi(j) <= t + JOUR / 2 && midi(j) > t - 42 * JOUR)
    .sort((a, b) => midi(b) - midi(a));
  /** Au moins 2 mauvaises sur les 3 dernières notes de moins de 10 jours. @param {string} k */
  const mauvais = k => {
    const l = js.filter(j => Number(lire(j, k, 0)) > 0 && midi(j) > t - 10 * JOUR).slice(0, 3);
    return l.filter(j => Number(lire(j, k, 0)) <= 2).length >= 2;
  };
  if (mauvais('forme')) codes.push('forme');
  if (mauvais('nuit')) codes.push('nuit');
  const formes = js.filter(j => Number(lire(j, 'forme', 0)) > 0);
  const partFatigue = (/** @type {Element[]} */ l) => l.filter(j => Number(lire(j, 'forme', 0)) <= 2).length / l.length;
  const deux = formes.filter(j => midi(j) > t - 14 * JOUR),
    avant = formes.filter(j => midi(j) <= t - 14 * JOUR);
  if (deux.length >= 5 && avant.length >= 10 && partFatigue(deux) - partFatigue(avant) >= 0.25) codes.push('habitude');
  const zones = new Set(
    vivants(x.douleurs)
      .filter(d => heureDe(d) <= t && heureDe(d) > t - 7 * JOUR && force(d) > 0 && !lire(d, 'passee', false))
      .map(d => lire(d, 'zone', ''))
  );
  if (zones.size >= 3) codes.push('zones');
  const sautees = vivants(x.prevues).filter(
    p =>
      lire(p, 'sautee', false) &&
      String(lire(p, 'raisonSaut', '')) === 'Fatigue' &&
      Number(lire(p, 'jour', 0)) <= t &&
      Number(lire(p, 'jour', 0)) > t - 14 * JOUR
  );
  if (sautees.length >= 2) codes.push('sautees');
  if (x.phaseDu) {
    const phase = x.phaseDu;
    const dures = vivants(x.seances)
      .filter(s => Number(lire(s, 'effort', 0)) > 0 && Number(lire(s, 'debut', 0)) <= t && Number(lire(s, 'debut', 0)) > t - 14 * JOUR)
      .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))
      .slice(0, 2);
    if (
      dures.length === 2 &&
      dures.every(
        s => Number(lire(s, 'effort', 0)) >= 8 && ['base', 'decharge', 'respiration'].includes(phase(Number(lire(s, 'debut', 0))))
      )
    )
      codes.push('effort');
  }
  return codes;
}

/**
 * L'état (M10) : un signal = à surveiller ; deux en même temps, ou un qui dure depuis plus de 7 jours = important.
 * @param {Donnees} x @returns {Signal|null}
 */
export function signalEtat(x) {
  const t = x.maintenant ?? Date.now();
  const codes = codesEtat(x, t);
  if (!codes.length) return null;
  const avant = codesEtat(x, t - 7 * JOUR);
  const dure = codes.some(c => avant.includes(c));
  return {
    sujet: 'etat',
    niveau: codes.length >= 2 || dure ? 'important' : 'surveiller',
    code: codes[0],
    codes: dure ? [...codes, 'dure'] : codes
  };
}

/** Q384 (1.3) : temps de grimpe compté par essai en falaise, en minutes. Valeurs de départ ; 1.9 (PR24) : réglables. */
export const MIN_PAR_ESSAI = /** @type {const} */ ({ voie: 15, bloc: 8 });

/**
 * Minutes qui comptent dans la charge : la durée ; en falaise (Q364), un temps par essai, jamais plus que la durée
 * réelle, et la durée entière si aucun essai n'est noté ; en compétition, la durée des tours (Q377).
 * @param {Element} s @param {number} essais essais notés pendant la séance @param {{voie: number, bloc: number}} [min] par essai
 */
export function minutesCharge(s, essais, min = MIN_PAR_ESSAI) {
  const m = duree(s) / 60_000;
  if (!lire(s, 'falaise', false) || !essais) return m;
  return Math.min(m, essais * min[String(lire(s, 'activite', '')) === 'bloc' ? 'bloc' : 'voie']);
}

/**
 * La charge de chaque séance finie : minutes × effort ; un effort manquant est estimé (l'effort habituel de
 * l'activité, sinon 5) et le dit. Sert à « À surveiller » et aux Stats (1.4).
 * @param {Element[]} seances finies @param {Element[]} [passages]
 * @param {Set<string>} [hors] les activités qui ne comptent pas dans la charge (1.4.1, Q410) : passé compris
 * @param {{voie: number, bloc: number}} [min] minutes par essai en falaise
 * @returns {(s: Element) => {v: number, estimee: boolean, hors?: boolean}}
 */
export function chargeur(seances, passages = [], hors = new Set(), min = MIN_PAR_ESSAI) {
  /** @type {Map<string, number>} */
  const essais = new Map();
  for (const p of vivants(passages)) {
    const i = String(lire(p, 'seance', ''));
    if (i) essais.set(i, (essais.get(i) ?? 0) + 1);
  }
  /** @type {Map<string, number>} */
  const habituels = new Map();
  const habituel = (/** @type {string} */ a) => {
    if (!habituels.has(a))
      habituels.set(
        a,
        mediane(
          seances.filter(s => lire(s, 'activite', '') === a && Number(lire(s, 'effort', 0)) > 0).map(s => Number(lire(s, 'effort', 0)))
        ) || 5
      );
    return /** @type {number} */ (habituels.get(a));
  };
  return s => {
    if (hors.has(String(lire(s, 'activite', '')))) return { v: 0, estimee: false, hors: true };
    const e = Number(lire(s, 'effort', 0));
    return { v: minutesCharge(s, essais.get(s.id) ?? 0, min) * (e || habituel(String(lire(s, 'activite', '')))), estimee: !e };
  };
}

/**
 * La charge (M1) : durée sans les pauses (min) × effort, toutes activités ; un effort manquant est estimé
 * (l'effort habituel de l'activité, sinon 5). 7 derniers jours contre la moyenne des 4 semaines d'avant.
 * En falaise et en compétition, la durée est celle de `minutesCharge`.
 * @param {Element[]} seances
 * @param {number} [maintenant]
 * @param {Element[]} [passages]
 * @param {Set<string>} [hors] activités hors charge : leurs séances ne sont pas regardées
 * @param {{voie: number, bloc: number}} [min] minutes par essai en falaise
 * @returns {{etat: 'historique'|'estimee'|'reprise'|'ok', pct: number, jours: number}}
 */
export function charge(seances, maintenant = Date.now(), passages = [], hors = new Set(), min = MIN_PAR_ESSAI) {
  const l = vivants(seances)
    .filter(
      s => !hors.has(String(lire(s, 'activite', ''))) && lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) <= maintenant && duree(s) > 0
    )
    .sort((a, b) => Number(lire(a, 'debut', 0)) - Number(lire(b, 'debut', 0)));
  const debutDe = (/** @type {Element} */ s) => Number(lire(s, 'debut', 0));
  const vide = { pct: 0, jours: 0 };
  if (!l.length || debutDe(l[0]) > maintenant - 28 * JOUR) return { etat: 'historique', ...vide };
  const recentes = l.filter(s => debutDe(s) > maintenant - 7 * JOUR);
  if (recentes.length) {
    const precedente = l[l.length - recentes.length - 1];
    const trou = precedente ? (debutDe(recentes[0]) - debutDe(precedente)) / JOUR : 0;
    if (trou >= 14) return { etat: 'reprise', pct: 0, jours: Math.floor(trou) };
  }
  const base = l.filter(s => debutDe(s) > maintenant - 35 * JOUR && debutDe(s) <= maintenant - 7 * JOUR);
  const c = chargeur(l, passages, new Set(), min);
  const somme = (/** @type {Element[]} */ x) => x.reduce((n, s) => n + c(s).v, 0);
  const moyenne = somme(base) / 4;
  if (!moyenne) return { etat: 'historique', ...vide };
  const regardees = [...base, ...recentes];
  const pct = Math.round((somme(recentes) / moyenne - 1) * 100);
  if (regardees.filter(s => !Number(lire(s, 'effort', 0))).length > regardees.length / 3) return { etat: 'estimee', pct, jours: 0 };
  return { etat: 'ok', pct, jours: 0 };
}

/**
 * Tout ce qui est à surveiller, le plus important d'abord ; la douleur passe toujours en premier.
 * @param {Donnees} x @returns {Signal[]}
 */
export function aSurveiller(x) {
  const t = x.maintenant ?? Date.now();
  const toutes = suites(x.douleurs, t);
  /** @type {Signal[]} */
  const out = [];
  for (const s of suitesEnCours(x.douleurs, t)) {
    // la même suite, dans la liste complète (pour voir si elle revient)
    const m = toutes.find(y => y.notes[0].id === s.notes[0].id) ?? s;
    const g = signalDouleur(m, toutes, t);
    if (g) out.push(g);
  }
  const etat = signalEtat(x);
  if (etat) out.push(etat);
  const c = charge(x.seances, t, x.passages, x.hors, x.minutes);
  // une seule fois « allège » : si l'état le dit déjà, la charge ne le répète pas (M10)
  const croise = out.length > 0 && !etat;
  if (c.etat === 'reprise') out.push({ sujet: 'charge', niveau: 'surveiller', code: 'reprise', codes: ['reprise'], jours: c.jours });
  else if (c.etat === 'ok' && c.pct >= 30)
    out.push({ sujet: 'charge', niveau: c.pct >= 50 ? 'important' : 'surveiller', code: 'hausse', codes: ['hausse'], pct: c.pct, croise });
  const ordre = { douleur: 0, etat: 1, charge: 2 };
  return out.sort((a, b) => (a.niveau === 'important' ? 0 : 1) - (b.niveau === 'important' ? 0 : 1) || ordre[a.sujet] - ordre[b.sujet]);
}

/**
 * Le mot d'un sujet : le plus haut niveau, ou ''.
 * @param {Signal[]} l
 * @param {Signal['sujet'][]} sujets
 */
export const motDe = (l, sujets) => l.find(s => sujets.includes(s.sujet))?.niveau ?? '';

/**
 * Par zone, depuis le début : combien de fois elle a fait mal (suites) et combien d'épisodes.
 * @param {Element[]} douleurs @param {Element[]} episodes @param {number} [maintenant]
 */
export function parZone(douleurs, episodes, maintenant = Date.now()) {
  /** @type {Map<string, {zone: string, n: number, episodes: number}>} */
  const m = new Map();
  const de = (/** @type {string} */ z) => {
    const x = m.get(z) ?? { zone: z, n: 0, episodes: 0 };
    m.set(z, x);
    return x;
  };
  for (const s of suites(douleurs, maintenant)) de(s.zone).n++;
  for (const e of vivants(episodes)) de(String(lire(e, 'zone', 'autre'))).episodes++;
  return [...m.values()].sort((a, b) => b.n + b.episodes - a.n - a.episodes);
}

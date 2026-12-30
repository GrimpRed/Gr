// Le cap (Gᴿ 0.3, D15, toile page 23) : objectifs, critères selon leur sorte (Q264),
// horizons déduits de l'échéance (Q236), carte des liens (Q236b), saisons et
// « Construire la saison » (Q265). Aucun DOM ; rien n'est écrit ici.
//
// Éléments :
// - objectif (famille plan, ne date pas) : {titre, sorte, criteres: Critere[], echeance (minuit local ou 0),
//   horizon ('' = déduit de l'échéance), sert: id[], debut (instant d'où l'on compte), atteintLe (0 ou instant),
//   abandonne (bool), auto (1 à 5, apprentissage), acquis (bool), note}
// - mesure (journal, santé : D3 modifiée) : {date, test, valeur, unite}
// - bilan (journal) : {horizon: 'saison', saison (année de fin), date, texte}
// Le cycle (0.2) gagne : objectifs (id[] des objectifs qu'il sert), aConstruire, bilan.

import { compte, coteCommune, enPourcent, essaisParRang, tauxTenu } from './calculs.js';
import { estCompetition } from './competition.js';
import { JOUR, lundi, minuit, plusJours, semainesEntre } from './dates.js';
import { rang } from './echelles.js';
import { cleVoie } from './falaise.js';
import { valeurPour } from './mesures.js';
import { estSupprime, lire } from './modele.js';
import { finCycle, genreCycle } from './plan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {(id: string) => Element|undefined} Trouver */
/** @typedef {'resultat'|'performance'|'processus'|'apprentissage'} Sorte */
/** @typedef {'nonevalue'|'avenir'|'encours'|'aconfirmer'|'atteint'|'nonatteint'|'abandonne'} EtatObjectif */
/** @typedef {{nom: string, phase: string, semaines: number}} LigneSaison */

/** 1.6 (Q474) : « annees », entre la saison et la vision. @typedef {'vision'|'annees'|'saison'|'cycle'|'semaine'} Horizon */

/**
 * Un critère (Q264, toujours facultatif) :
 * - cote : n blocs ou voies différents réussis à une cote commune ou plus dure, sur les `semaines` dernières
 *   semaines (4 glissantes par défaut, comme les feux verts ; 0 = depuis le début de l'objectif) (1.0, Q306) ;
 * - coche : un critère écrit, coché à la main (classement, croix en falaise… en attendant leurs versions) ;
 * - test : un test qui atteint une valeur (dernière mesure) ;
 * - regularite : au moins n séances par semaine, sur les `semaines` dernières semaines finies ;
 * - auto : auto-évaluation de 1 à 5 qui atteint `cible` ; acquis : case cochée ;
 * - classement (1.4.1, Q412) : dans les n premiers, à une compétition précise (prévue ou faite) ou à n'importe laquelle
 *   depuis le début de l'objectif ; c'est la meilleure place notée qui compte, toutes catégories confondues (Q413.6).
 * @typedef {{type: 'cote', discipline: Discipline, cote: string, n: number, inclinaison?: string, semaines?: number, lieu?: 'salle'|'falaise', taux?: number, assurage?: 'tete'}
 *  | {type: 'coche', texte: string, fait?: boolean}
 *  | {type: 'test', test: string, cible: number, unite?: string, sens: 'haut'|'bas'}
 *  | {type: 'regularite', n: number, activite?: string, semaines?: number}
 *  | {type: 'auto', cible: number}
 *  | {type: 'classement', n: number, competition?: string}
 *  | {type: 'acquis'}} Critere
 */

/**
 * Ce que les critères regardent.
 * @typedef {{passages: Element[], seances: Element[], mesures: Element[], trouver: Trouver, maintenant?: number}} Contexte
 */

export const SORTES = /** @type {const} */ (['resultat', 'performance', 'processus', 'apprentissage']);

export const HORIZONS = /** @type {const} */ (['vision', 'annees', 'saison', 'cycle', 'semaine']);

/** Critères proposés selon la sorte (Q264). */
export const CRITERES_DE = /** @type {const} */ ({
  resultat: ['cote', 'classement', 'coche'],
  performance: ['test'],
  processus: ['regularite', 'coche'],
  apprentissage: ['auto', 'acquis']
});

/** Semaines regardées par un critère de régularité (Q264 : 4 semaines). */
export const SEMAINES_REGULARITE = 4;

/** Fenêtre par défaut d'un critère de résultat (1.0, Q306 : 4 semaines glissantes, comme les feux verts). */
export const SEMAINES_RESULTAT = 4;

/** Fenêtres proposées pour un critère de résultat (0 = depuis le début de l'objectif). */
export const FENETRES_RESULTAT = /** @type {const} */ ([1, 2, 3, 4, 6, 8, 12, 26, 52, 0]);

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

/**
 * Les durées des groupes de Cap (1.6, Q474 ; Red : « les durées doivent être modifiables ») : `cycle` en mois ; `saison` en mois,
 * 0 = jusqu'à la fin de la saison ; `de` à `a` en années.
 * @typedef {{cycle: number, saison: number, de: number, a: number}} Durees
 */

export const DUREES = /** @type {Durees} */ ({ cycle: 3, saison: 0, de: 3, a: 5 });

/** Celles du profil, bornées. @param {unknown} x @returns {Durees} */
export function lireDurees(x) {
  const v = /** @type {any} */ (x ?? {}),
    n = (/** @type {unknown} */ y, /** @type {number} */ d, /** @type {number} */ min, /** @type {number} */ max) => {
      const k = Math.round(Number(y));
      return y !== undefined && y !== null && Number.isFinite(k) ? Math.max(min, Math.min(max, k)) : d;
    };
  const de = n(v.de, DUREES.de, 1, 19);
  return {
    cycle: n(v.cycle, DUREES.cycle, 1, 6),
    saison: n(v.saison, DUREES.saison, 0, 24),
    de,
    a: Math.max(de + 1, n(v.a, DUREES.a, 2, 20))
  };
}

/**
 * Jusqu'où va chaque groupe (instants exclus). La saison dépasse toujours le cycle : si elle finit avant, c'est la suivante.
 * @param {Durees} [d] @param {number} [moisDebut] début de saison, 1 à 12 @param {number} [maintenant]
 */
export function bornes(d = DUREES, moisDebut = 9, maintenant = Date.now()) {
  const t = new Date(maintenant),
    dans = (/** @type {number} */ mois) => new Date(t.getFullYear(), t.getMonth() + mois, t.getDate()).getTime();
  const cycle = dans(d.cycle),
    s = saisonDe(maintenant, moisDebut);
  const saison = Math.max(plusJours(cycle, 1), d.saison ? dans(d.saison) : s.fin > cycle ? s.fin : saisonDe(s.fin, moisDebut).fin);
  return { cycle, saison, annees: Math.max(plusJours(saison, 1), dans(12 * d.a)) };
}

/**
 * Horizon déduit de l'échéance (Q236, Q474) : le premier groupe où elle tient ; au-delà, ou sans date : vision.
 * @param {number} echeance @param {number} [maintenant] @param {{cycle: number, saison: number, annees: number}} [b]
 * @returns {Horizon}
 */
export function horizonDeduit(echeance, maintenant = Date.now(), b = bornes(DUREES, 9, maintenant)) {
  if (!echeance) return 'vision';
  return echeance < b.cycle ? 'cycle' : echeance < b.saison ? 'saison' : echeance < b.annees ? 'annees' : 'vision';
}

/**
 * Horizon d'un objectif : choisi, sinon déduit.
 * @param {Element} o
 * @param {number} [maintenant]
 * @param {{cycle: number, saison: number, annees: number}} [b]
 * @returns {Horizon}
 */
export function horizonDe(o, maintenant = Date.now(), b) {
  const h = String(lire(o, 'horizon', ''));
  return /** @type {Horizon} */ (
    HORIZONS.includes(/** @type {any} */ (h)) ? h : horizonDeduit(Number(lire(o, 'echeance', 0)), maintenant, b)
  );
}

/**
 * Blocs (ou voies) différents réussis à une cote commune ou plus dure, entre deux instants.
 * Un passage sans bloc précis ne compte pas (B17) ; une cote inconnue n'est jamais atteinte.
 * @param {{discipline: Discipline, cote: string, inclinaison?: string, lieu?: 'salle'|'falaise', assurage?: 'tete'}} c lieu : la salle si
 * absent (Q352)
 * @param {Element[]} passages
 * @param {Trouver} trouver
 * @param {number} de
 * @param {number} a
 */
export function blocsReussis(c, passages, trouver, de, a) {
  const seuil = rang(c.discipline, c.cote);
  /** @type {Set<string>} */
  const ids = new Set();
  if (seuil < 0) return ids;
  for (const p of vivants(passages)) {
    const t = Number(lire(p, 'heure', 0));
    if (!t || t < de || t > a || lire(p, 'resultat') !== 'ok') continue;
    const idBloc = String(lire(p, 'bloc', ''));
    if (!cleVoie(p)) continue;
    const bloc = trouver(idBloc);
    if (c.assurage && String(lire(p, 'assurage', '')) !== c.assurage) continue; // 1.6 (Q475)
    if (c.inclinaison && (!bloc || lire(bloc, 'inclinaison', '') !== c.inclinaison)) continue;
    const cc = coteCommune(p, trouver);
    if (
      !cc ||
      cc.discipline !== c.discipline ||
      Boolean(cc.falaise) !== (c.lieu === 'falaise') ||
      !compte(p, cc) ||
      rang(c.discipline, cc.eq) < seuil
    )
      continue;
    ids.add(cleVoie(p));
  }
  return ids;
}

/**
 * La dernière mesure d'un test (par nom, sans tenir compte des majuscules).
 * @param {string} test @param {Element[]} mesures
 */
export function derniereMesure(test, mesures) {
  const n = test.trim().toLowerCase();
  return vivants(mesures)
    .filter(
      m =>
        String(lire(m, 'test', ''))
          .trim()
          .toLowerCase() === n && Number.isFinite(Number(lire(m, 'valeur', NaN)))
    )
    .sort((a, b) => Number(lire(b, 'date', 0)) - Number(lire(a, 'date', 0)))[0];
}

/** Noms des tests déjà notés (pour les proposer), du plus récent au plus ancien. @param {Element[]} mesures */
export function testsConnus(mesures) {
  /** @type {Map<string, {test: string, unite: string}>} */
  const vus = new Map();
  for (const m of vivants(mesures).sort((a, b) => Number(lire(b, 'date', 0)) - Number(lire(a, 'date', 0)))) {
    const t = String(lire(m, 'test', '')).trim();
    if (t && !vus.has(t.toLowerCase())) vus.set(t.toLowerCase(), { test: t, unite: String(lire(m, 'unite', '')) });
  }
  return [...vus.values()];
}

/**
 * Une compétition est-elle celle que vise un critère ? Prévue, puis faite : la séance garde l'identifiant de sa prévue.
 * @param {{competition?: string}} c
 * @param {Element} e
 */
export const viseCompetition = (c, e) =>
  Boolean(c.competition) && (e.id === c.competition || String(lire(e, 'prevue', '')) === c.competition);

/**
 * La meilleure place notée pour un critère « classement », 0 si aucune.
 * @param {{competition?: string}} c @param {Element} o @param {Element[]} seances @param {number} maintenant
 */
export function meilleurePlace(c, o, seances, maintenant) {
  const debut = Number(lire(o, 'debut', 0)),
    fin = Number(lire(o, 'echeance', 0)),
    a = fin ? Math.min(maintenant, plusJours(fin, 1)) : maintenant;
  const places = vivants(seances)
    .filter(s => estCompetition(s) && lire(s, 'fin', 0))
    .filter(s => {
      if (c.competition) return viseCompetition(c, s);
      const t = Number(lire(s, 'debut', 0));
      return t >= debut && t < a;
    })
    .map(s => Math.round(Number(lire(s, 'rang', 0))))
    .filter(r => r > 0);
  return places.length ? Math.min(...places) : 0;
}

/**
 * Séances finies par semaine, sur les `n` dernières semaines finies (la semaine en cours ne compte pas).
 * @param {Element[]} seances @param {string} activite '' = toutes @param {number} n @param {number} maintenant
 * @returns {number[]} de la plus ancienne à la plus récente
 */
export function seancesParSemaine(seances, activite, n, maintenant) {
  const l0 = lundi(maintenant);
  const out = Array(n).fill(0);
  for (const s of vivants(seances)) {
    if (!lire(s, 'fin', 0)) continue;
    if (activite && lire(s, 'activite', '') !== activite) continue;
    const t = Number(lire(s, 'debut', 0));
    const k = semainesEntre(lundi(t), l0); // 1 = semaine dernière
    if (k >= 1 && k <= n) out[n - k]++;
  }
  return out;
}

/**
 * Fenêtre d'un critère de résultat (1.0, Q306) : elle finit maintenant, ou à la fin du jour de l'échéance
 * quand elle est passée ; elle couvre les `semaines` dernières semaines (4 par défaut), ou tout depuis
 * le début de l'objectif quand `semaines` vaut 0. Une fenêtre glissante ne regarde pas « Commence » :
 * c'est le niveau qui tient sur ces semaines qui compte.
 * @param {{semaines?: number}} c @param {Element} o @param {number} maintenant
 * @returns {{de: number, a: number, depuisDebut: boolean}}
 */
export function fenetreCote(c, o, maintenant) {
  const fin = Number(lire(o, 'echeance', 0));
  const a = fin ? Math.min(maintenant, plusJours(fin, 1)) : maintenant;
  const n = semainesCote(c);
  if (n === 0) return { de: Number(lire(o, 'debut', 0)) || 0, a, depuisDebut: true };
  return { de: a - n * 7 * JOUR, a, depuisDebut: false };
}

/** Semaines regardées par un critère de résultat (0 = depuis le début). @param {{semaines?: number}} c */
export function semainesCote(c) {
  const n = Number(c.semaines ?? SEMAINES_RESULTAT);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : SEMAINES_RESULTAT;
}

/**
 * Où en est un critère.
 * @param {Critere} c @param {Element} o l'objectif @param {Contexte} x
 * @returns {{atteint: boolean, part: number, compte: string, calcule: boolean, valeur?: number}}
 *   part de 0 à 1 ; calcule : l'app le mesure (sinon, il se coche)
 */
export function etatCritere(c, o, x) {
  const maintenant = x.maintenant ?? Date.now();
  if (c.type === 'cote') {
    const f = fenetreCote(c, o, maintenant);
    const n = blocsReussis(c, x.passages, x.trouver, f.de, f.a).size;
    const req = Math.max(1, c.n);
    if (!c.taux) return { atteint: n >= req, part: Math.min(1, n / req), compte: `${Math.min(n, req)} / ${req}`, calcule: true };
    // 1.5.1 (Red, 25/12) : « 5 blocs différents en 7, à 50 % »
    const e = essaisParRang(x.passages, x.trouver, {
        discipline: c.discipline,
        lieu: c.lieu ?? 'salle',
        de: f.de,
        a: f.a,
        garder:
          c.inclinaison || c.assurage
            ? p =>
                (!c.inclinaison ||
                  String(lire(/** @type {any} */ (x.trouver(String(lire(p, 'bloc', ''))) ?? { champs: {} }), 'inclinaison', '')) ===
                    c.inclinaison) &&
                (!c.assurage || String(lire(p, 'assurage', '')) === c.assurage)
            : undefined
      }).get(rang(c.discipline, c.cote)),
      pct = enPourcent(e),
      tenu = tauxTenu(e, c.taux);
    return {
      atteint: n >= req && tenu,
      part: (Math.min(1, n / req) + (tenu && n ? 1 : Math.min(1, (pct ?? 0) / c.taux))) / 2,
      compte: `${Math.min(n, req)} / ${req}${pct !== null ? ` · ${pct} %` : ''}`,
      calcule: true
    };
  }
  if (c.type === 'coche') return { atteint: Boolean(c.fait), part: c.fait ? 1 : 0, compte: c.fait ? '✓' : '', calcule: false };
  if (c.type === 'test') {
    const m = derniereMesure(c.test, x.mesures);
    const v = m ? valeurPour(m, c.unite) : null;
    if (v === null || !Number.isFinite(v)) return { atteint: false, part: 0, compte: '—', calcule: true };
    const ok = c.sens === 'bas' ? v <= c.cible : v >= c.cible;
    const part = ok
      ? 1
      : c.sens === 'bas'
        ? v > 0
          ? Math.min(1, c.cible / v)
          : 0
        : c.cible > 0
          ? Math.max(0, Math.min(1, v / c.cible))
          : 0;
    return { atteint: ok, part, compte: String(v).replace('.', ','), calcule: true, valeur: v };
  }
  if (c.type === 'regularite') {
    const n = Math.max(1, c.semaines ?? SEMAINES_REGULARITE);
    const parSem = seancesParSemaine(x.seances, c.activite ?? '', n, maintenant);
    const tenues = parSem.filter(k => k >= c.n).length;
    return { atteint: tenues >= n, part: tenues / n, compte: `${tenues} / ${n}`, calcule: true };
  }
  if (c.type === 'classement') {
    const p = meilleurePlace(c, o, x.seances, maintenant),
      n = Math.max(1, c.n);
    return { atteint: p > 0 && p <= n, part: p ? Math.min(1, n / p) : 0, compte: p ? `${p}${p === 1 ? 're' : 'e'}` : '—', calcule: true };
  }
  if (c.type === 'auto') {
    const v = Number(lire(o, 'auto', 0));
    const cible = Math.max(1, Math.min(5, c.cible));
    return { atteint: v >= cible, part: Math.min(1, v / cible), compte: v ? `${v} / 5` : '—', calcule: false };
  }
  const ok = Boolean(lire(o, 'acquis', false));
  return { atteint: ok, part: ok ? 1 : 0, compte: ok ? '✓' : '', calcule: false };
}

/**
 * Avancement d'un objectif : tous ses critères ; la barre est la moyenne des parts.
 * @param {Element} o @param {Contexte} x
 */
export function avancement(o, x) {
  /** @type {Critere[]} */
  const cr = lire(o, 'criteres', []);
  const etats = cr.map(c => ({ critere: c, ...etatCritere(c, o, x) }));
  const part = etats.length ? etats.reduce((n, e) => n + e.part, 0) / etats.length : 0;
  return { criteres: etats, part, atteint: etats.length > 0 && etats.every(e => e.atteint), evalue: etats.length > 0 };
}

/**
 * État d'un objectif. L'app ne marque jamais un objectif atteint seule (1.0, Q307) : quand tous ses
 * critères sont remplis, il est « à confirmer » ; il devient « atteint » quand l'athlète le confirme
 * (atteintLe), et il le reste. « Non atteint » quand l'échéance est passée sans l'avoir atteint ;
 * « à venir » quand son début est plus tard.
 * @param {Element} o @param {Contexte} x
 * @returns {EtatObjectif}
 */
export function etatObjectif(o, x) {
  const maintenant = x.maintenant ?? Date.now();
  if (lire(o, 'abandonne', false)) return 'abandonne';
  if (Number(lire(o, 'atteintLe', 0))) return 'atteint';
  if (Number(lire(o, 'debut', 0)) > maintenant) return 'avenir';
  const a = avancement(o, x);
  if (a.atteint) return 'aconfirmer';
  const fin = Number(lire(o, 'echeance', 0));
  if (fin && plusJours(fin, 1) <= maintenant) return 'nonatteint';
  return a.evalue ? 'encours' : 'nonevalue';
}

/**
 * Les objectifs dont tous les critères sont remplis et qui attendent la confirmation de l'athlète
 * (1.0, Q307 : « Atteint ? Confirmer » dans Cap, sur la fiche et dans Plan).
 * @param {Element[]} objectifs @param {Contexte} x
 */
export function aConfirmer(objectifs, x) {
  return vivants(objectifs).filter(o => etatObjectif(o, x) === 'aconfirmer');
}

/**
 * Les objectifs qui servent `o` (ses « jalons »).
 * @param {Element} o
 * @param {Element[]} objectifs
 */
export function servants(o, objectifs) {
  return vivants(objectifs).filter(x => /** @type {string[]} */ (lire(x, 'sert', [])).includes(o.id));
}

/**
 * Relier `de` à `vers` (« de » sert « vers ») ferait-il une boucle ? Une carte, pas un arbre (Q236b),
 * mais sans boucle : un objectif ne peut pas se servir lui-même, même de loin.
 * @param {string} de @param {string} vers @param {Element[]} objectifs
 */
export function feraitBoucle(de, vers, objectifs) {
  if (de === vers) return true;
  const parId = new Map(vivants(objectifs).map(o => [o.id, o]));
  const pile = [vers],
    vus = new Set();
  while (pile.length) {
    const id = /** @type {string} */ (pile.pop());
    if (id === de) return true;
    if (vus.has(id)) continue;
    vus.add(id);
    const o = parId.get(id);
    if (o) pile.push(.../** @type {string[]} */ (lire(o, 'sert', [])));
  }
  return false;
}

/** Les cycles qui servent un objectif. @param {Element} o @param {Element[]} cycles */
export function cyclesDe(o, cycles) {
  return vivants(cycles)
    .filter(c => /** @type {string[]} */ (lire(c, 'objectifs', [])).includes(o.id))
    .sort((a, b) => Number(lire(a, 'debut', 0)) - Number(lire(b, 'debut', 0)));
}

// ---- Saisons (Q267.4 : de septembre à août par défaut, réglable) ----
/**
 * La saison qui contient `t`. Elle porte le nom de l'année où elle se termine (« saison 2027 » :
 * sept. 2026 → août 2027) ; si elle commence en janvier, c'est l'année civile.
 * @param {number} t @param {number} [moisDebut] 1 à 12
 * @returns {{nom: number, debut: number, fin: number}} fin = premier jour de la saison suivante
 */
export function saisonDe(t, moisDebut = 9) {
  const d = new Date(t);
  const m0 = Math.max(1, Math.min(12, Math.round(moisDebut))) - 1;
  const an = d.getMonth() >= m0 ? d.getFullYear() : d.getFullYear() - 1;
  const debut = new Date(an, m0, 1).getTime();
  const fin = new Date(an + 1, m0, 1).getTime();
  return { nom: m0 === 0 ? an : an + 1, debut, fin };
}

/** La saison de nom `nom`. @param {number} nom @param {number} [moisDebut] */
export function saisonNommee(nom, moisDebut = 9) {
  return saisonDe(new Date(moisDebut === 1 ? nom : nom - 1, Math.max(1, Math.min(12, moisDebut)) - 1, 15).getTime(), moisDebut);
}

/**
 * Les cycles d'une saison (ceux qui la touchent), dans l'ordre.
 * @param {Element[]} cycles @param {{debut: number, fin: number}} s
 */
export function cyclesDeSaison(cycles, s) {
  return vivants(cycles)
    .filter(c => Number(lire(c, 'debut', 0)) < s.fin && finCycle(c) > s.debut)
    .sort((a, b) => Number(lire(a, 'debut', 0)) - Number(lire(b, 'debut', 0)));
}

// ---- Construire la saison (Q265, Cap5) ----
/**
 * D'où part la saison (Q267.3) : après le cycle en cours ou à venir le plus tardif, sans le toucher ;
 * sinon le prochain lundi.
 * @param {Element[]} cycles @param {number} [maintenant]
 */
export function departSaison(cycles, maintenant = Date.now()) {
  const auj = minuit(maintenant);
  const l = lundi(auj);
  let depart = l === auj ? auj : plusJours(l, 7);
  for (const c of vivants(cycles)) if (genreCycle(c, maintenant) !== 'passe') depart = Math.max(depart, finCycle(c));
  return depart;
}

/**
 * Proposition à rebours (Q265) : base ~25 %, construction, réalisation ~25 %, une semaine de décharge
 * qui finit la semaine de l'échéance. Tout se change ensuite.
 * @param {number} semaines nombre de semaines disponibles
 * @param {{base: string, construction: string, realisation: string, decharge: string}} noms
 * @param {number} [leger] semaines allégées juste avant (1.9 : réglable) @returns {LigneSaison[]}
 */
export function proposerSaison(semaines, noms, leger = 1) {
  const n = Math.max(0, Math.floor(semaines));
  if (n <= 0) return [];
  if (n === 1) return [{ nom: noms.decharge, phase: 'decharge', semaines: 1 }];
  if (leger > 1 && n > leger + 2) {
    const l = proposerSaison(n - leger + 1, noms);
    l[l.length - 1].semaines = leger;
    return l;
  }
  if (n <= 3)
    return [
      { nom: noms.construction, phase: 'construction', semaines: n - 1 },
      { nom: noms.decharge, phase: 'decharge', semaines: 1 }
    ];
  const reste = n - 1;
  const base = Math.max(1, Math.round(reste * 0.25));
  const real = Math.max(1, Math.round(reste * 0.25));
  const constr = Math.max(1, reste - base - real);
  /** @type {LigneSaison[]} */
  const l = [
    { nom: noms.base, phase: 'base', semaines: base },
    { nom: noms.construction, phase: 'construction', semaines: constr },
    { nom: noms.realisation, phase: 'realisation', semaines: real },
    { nom: noms.decharge, phase: 'decharge', semaines: 1 }
  ];
  // si les arrondis dépassent, on reprend sur la construction
  const total = l.reduce((k, x) => k + x.semaines, 0);
  if (total > n) l[1].semaines = Math.max(1, l[1].semaines - (total - n));
  return l;
}

/**
 * Semaines entre le départ (lundi) et l'échéance (la semaine de l'échéance comprise).
 * @param {number} depart
 * @param {number} echeance
 */
export function semainesJusqua(depart, echeance) {
  if (!echeance || echeance < depart) return 0;
  return semainesEntre(depart, lundi(echeance)) + 1;
}

/**
 * Les lignes posées sur le calendrier : début et fin de chacune.
 * @param {LigneSaison[]} lignes @param {number} depart
 */
export function poserSaison(lignes, depart) {
  let d = depart;
  return lignes.map(x => {
    const debut = d;
    d = plusJours(d, 7 * x.semaines);
    return { ...x, debut, fin: d };
  });
}

/**
 * Conseils (jamais bloquants) : un autre objectif daté qui tombe dans la saison construite,
 * avec la semaine et la phase où il tombe ; et le total qui dépasse l'échéance.
 * @param {LigneSaison[]} lignes
 * @param {number} depart
 * @param {number} echeance
 * @param {Element[]} autres objectifs datés
 * @returns {Array<{code: 'objectif', objectif: Element, semaine: number, phase: string}|{code: 'depasse', n: number}|{code: 'manque', n:
 * number}>}
 */
export function conseilsSaison(lignes, depart, echeance, autres) {
  /** @type {Array<any>} */
  const out = [];
  const poses = poserSaison(lignes, depart);
  for (const o of vivants(autres)) {
    const e = Number(lire(o, 'echeance', 0));
    const x = poses.find(p => e >= p.debut && e < p.fin);
    if (!x || (echeance && minuit(e) === minuit(echeance))) continue;
    out.push({ code: 'objectif', objectif: o, semaine: semainesEntre(x.debut, e) + 1, phase: x.phase });
  }
  const total = lignes.reduce((k, x) => k + x.semaines, 0);
  const dispo = semainesJusqua(depart, echeance);
  if (dispo && total > dispo) out.push({ code: 'depasse', n: total - dispo });
  if (dispo && total < dispo) out.push({ code: 'manque', n: dispo - total });
  return out;
}

// Les recommandations (Gᴿ 1.5, Q425 à Q427, Q432, toile page 29, Rec1 à Rec5). Des règles écrites, pas une
// intelligence : chacune part d'un fait du carnet, dit pourquoi, et ne change rien sans « Enregistrer ». Aucun DOM.
//
// Élément « reco » : {date, code, cle, titre, raison, choix ('appliquee'|'repoussee'|'vue'), gravite, rouverte}. Une
// proposition à laquelle on a répondu ne revient que si la situation empire, ou si on la rouvre.
// Douleur : jamais de proposition, un message seulement (Q432.1). Rien qui ajoute du travail pendant une douleur ou une
// fatigue importante. Les seuils sont des conventions de l'app, à faire relire par un professionnel (N25).

import { ficheAdaptee } from './entrainement.js';
import { T } from '../textes.js';
import { lire, estSupprime } from './modele.js';
import { JOUR, lundi } from './calculs.js';
import { ALLEGE, etapesDe, finCycle, genreCycle, jourSemaine, minuit, plusJours, statut } from './plan.js';
import { memeNom, valeurs } from './capacites.js';
import { respect } from './stats.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./surveiller.js').Signal} Signal */
/** @typedef {import('./stats.js').Fait} Fait */
/** @typedef {'alleger'|'reprise'|'collees'|'temps'|'retard'|'filrouge'|'negligee'|'test'} Code */
/**
 * @typedef {{code: Code, cle: string, gravite: number, signal?: Signal, prevues?: Element[], vers?: number, jours?: number, n?: number, sur?: number, de?: number,
 *   cycle?: Element, objectif?: Element, discipline?: 'bloc'|'voie', cote?: string, vise?: string, semaines?: number, incl?: string, test?: string, fiche?: string}} Reco
 */
/** Où en est le niveau d'une discipline : plateau et point faible, déjà calculés par Stats. @typedef {{d: 'bloc'|'voie', plateau: {cote: string, vise: string, semaines: number}|null, faible: string}} Niveau */
/**
 * @typedef {{signaux: Signal[], prevues: Element[], seances: Element[], cycles: Element[], faits: Fait[], objectifs: Element[], niveaux: Niveau[], mesures: Element[],
 *   tests: Array<{nom: string, sens: 'haut'|'bas', doigts?: boolean, qualite: string, actif: boolean}>, fiches: Array<{id: string, tests: string[], qualites: string[], niveau?: number}>,
 *   atteint?: (o: Element) => boolean, maintenant?: number, dures?: number, rang?: number}} Donnees  1.9 : dures, jours durs de suite sans rien dire ; rang, où en est le grimpeur (1 à 3)
 */

/** Pendant ce temps, la même sorte de proposition ne revient pas, sauf si c'est plus grave. En jours. @type {Partial<Record<string, number>>} */
export const SILENCE = { alleger: 14, reprise: 14, temps: 14, negligee: 56 };
/** Deux propositions au plus à la fois (Q427). */
export const MAX = 2;
const DUR = 7, GRIMPE = ['bloc', 'voie'];

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));
const num = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;
const act = (/** @type {Element} */ e) => String(lire(e, 'activite', ''));

/** Les situations du moment, sans regarder ce qui a déjà été répondu ; de la plus pressante à la moins pressante. @param {Donnees} x @returns {Reco[]} */
export function situations(x) {
  const t = x.maintenant ?? Date.now(), auj = minuit(t);
  /** @type {Reco[]} */
  const out = [];
  const avenir = vivants(x.prevues).filter(p => ['avenir', 'aujourdhui'].includes(statut(p, x.seances, t)) && !['tests', 'competition'].includes(act(p))).sort((a, b) => num(a, 'jour') - num(b, 'jour') || a.id.localeCompare(b.id));
  const libres = avenir.filter(p => !lire(p, 'allegee', false));
  const etat = x.signaux.find(s => s.sujet === 'etat'), hausse = x.signaux.find(s => s.sujet === 'charge' && s.code === 'hausse');
  const douleur = x.signaux.some(s => s.sujet === 'douleur' && s.niveau === 'important');
  const calme = !douleur && etat?.niveau !== 'important';   // rien qui ajoute du travail sinon
  const cycles = vivants(x.cycles).sort((a, b) => num(a, 'debut') - num(b, 'debut'));
  const enCours = cycles.find(c => genreCycle(c, t) === 'encours'), suivant = cycles.find(c => genreCycle(c, t) === 'avenir');
  const f = x.faits.filter(y => y.t <= t);

  // 1. la fatigue ou la charge : alléger la prochaine séance
  const signal = etat ?? hausse;
  const proche = libres.find(p => num(p, 'jour') < plusJours(auj, 8));
  if (signal && proche) out.push({ code: 'alleger', cle: `${signal.sujet}|${signal.code}`, gravite: signal.niveau === 'important' ? 2 : 1, signal, prevues: [proche] });

  // 2. le retour après une pause : les deux premières séances
  if (f.length) {
    let i = f.length - 1, faites = 0;
    while (i > 0 && f[i].t > t - 10 * JOUR && f[i].t - f[i - 1].t < 14 * JOUR) { i--; faites++; }
    const debutTrou = i > 0 && f[i].t > t - 10 * JOUR ? f[i - 1].t : f[f.length - 1].t;
    const finTrou = debutTrou === f[f.length - 1].t ? t : f[i].t, trou = Math.floor((finTrou - debutTrou) / JOUR);
    const depuis = finTrou === t ? 0 : faites + 1;
    const cibles = libres.filter(p => num(p, 'jour') < plusJours(auj, 11)).slice(0, Math.max(0, 2 - depuis));
    if (trou >= 14 && cibles.length) out.push({ code: 'reprise', cle: String(minuit(debutTrou)), gravite: 1, prevues: cibles, jours: trou });
  }

  // 3. deux jours durs collés, et de la grimpe juste après : décaler d'un jour ou plus
  const durs = [...new Set(f.filter(y => y.effort >= DUR && y.t > t - 14 * JOUR).map(y => minuit(y.t)))].sort((a, b) => b - a);
  const paire = durs.find(j => j > t - 4 * JOUR && durs.includes(plusJours(j, -1)));
  // 1.9 (PR4) : seulement si c'est plus que d'habitude
  let durSuite = 0; for (let j = paire ?? 0; durs.includes(j); j = plusJours(j, -1)) durSuite++;
  if (paire && durSuite > (x.dures ?? 1) && !out.some(r => r.code === 'reprise')) {
    const c = libres.find(p => GRIMPE.includes(act(p)) && num(p, 'jour') >= auj && minuit(num(p, 'jour')) === plusJours(paire, 1));
    const pris = new Set(avenir.map(p => minuit(num(p, 'jour'))));
    const vers = c ? [2, 3, 4].map(k => plusJours(paire, k)).find(j => !pris.has(j)) ?? 0 : 0;
    if (c && vers) out.push({ code: 'collees', cle: String(paire), gravite: 1, prevues: [c], vers });
  }

  // 4. le manque de temps : moins de séances par semaine dans le cycle en cours
  if (enCours) {
    const r = respect(x.prevues, x.faits, plusJours(auj, -14), t, t);
    if (r.total >= 3 && r.faites / r.total < 2 / 3 && r.raisons[0]?.[0] === 'Temps') {
      const de = Object.values(/** @type {Record<string, string[]>} */ (lire(enCours, 'jours', {}))).reduce((n, l) => n + l.length, 0), n = Math.max(1, Math.min(de - 1, Math.round(r.faites / 2)));
      if (de >= 2 && finCycle(enCours) > plusJours(auj, 7)) out.push({ code: 'temps', cle: enCours.id, gravite: 1, cycle: enCours, n, de, jours: r.faites, sur: r.total });
    }
  }

  // 5. un objectif dont la date est passée depuis moins de deux mois : la revoir
  for (const o of vivants(x.objectifs)) {
    const e = num(o, 'echeance');
    if (!e || lire(o, 'abandonne', false) || num(o, 'atteintLe') || x.atteint?.(o) || plusJours(e, 1) > t || e < t - 60 * JOUR) continue;
    out.push({ code: 'retard', cle: `${o.id}|${minuit(e)}`, gravite: 1, objectif: o, jours: Math.round((auj - minuit(e)) / JOUR) });
  }

  // 6. un point faible, ou un niveau qui ne bouge plus : le fil rouge du prochain cycle
  const filDeja = (/** @type {string} */ mot) => [enCours, suivant].some(c => c && String(lire(c, 'filRouge', '')).toLocaleLowerCase('fr').includes(mot.toLocaleLowerCase('fr')));
  if (calme && (enCours || suivant)) for (const n of x.niveaux) {   // 1.5.1 (AU28) : rien qui ajoute du travail pendant une douleur ou une grande fatigue
    if (n.faible && !filDeja(T.recos.incl[/** @type {'dalle'} */ (n.faible)] ?? n.faible)) { out.push({ code: 'filrouge', cle: `${n.d}|${n.faible}`, gravite: 1, discipline: n.d, incl: n.faible, cycle: suivant }); continue; }
    if (n.plateau && !filDeja(n.plateau.vise)) out.push({ code: 'filrouge', cle: `${n.d}|${n.plateau.vise}`, gravite: 1, discipline: n.d, cote: n.plateau.cote, vise: n.plateau.vise, semaines: n.plateau.semaines, cycle: suivant });
  }

  // 7. un objectif dont la discipline est presque absente depuis 4 semaines
  const mois = f.filter(y => y.t > t - 28 * JOUR && !y.hors), temps = mois.reduce((n, y) => n + y.temps, 0);
  if (calme && enCours && mois.length >= 4 && temps > 0) for (const o of vivants(x.objectifs)) {
    if (lire(o, 'abandonne', false) || num(o, 'atteintLe') || (num(o, 'echeance') && num(o, 'echeance') < t)) continue;
    const c = (/** @type {any[]} */ (lire(o, 'criteres', []))).find(y => y?.type === 'cote' && GRIMPE.includes(y.discipline));
    if (!c || out.some(r => r.code === 'negligee')) continue;
    const part = mois.filter(y => y.act === c.discipline).reduce((n, y) => n + y.temps, 0) / temps;
    if (part < .2) out.push({ code: 'negligee', cle: `${o.id}|${c.discipline}`, gravite: 1, objectif: o, discipline: c.discipline, n: Math.round(part * 100), cycle: suivant });
  }

  // 8. un test sans progrès 3 fois de suite, avec un exercice relié ; jamais un test de doigts
  if (calme) for (const y of x.tests.filter(z => z.actif && !z.doigts && z.qualite !== 'doigts')) {
    const vs = valeurs(y.nom, x.mesures).slice(-3), fiche = x.fiches.find(z => !z.qualites.includes('doigts') && z.tests.some(n => memeNom(n, y.nom)) && ficheAdaptee(z.niveau ?? 3, x.rang ?? 1));   // 1.9 (PR12) : sans fiche à son niveau, l'app se tait
    if (vs.length < 3 || !fiche || vs[2].date < t - 60 * JOUR) continue;
    const mieux = vs.slice(1).some(v => y.sens === 'bas' ? v.v < vs[0].v : v.v > vs[0].v);
    if (!mieux) out.push({ code: 'test', cle: `${y.nom}|${minuit(vs[2].date)}`, gravite: 1, test: y.nom, fiche: fiche.id, prevues: libres.filter(p => act(p) === 'maison' && num(p, 'jour') < plusJours(auj, 15)).slice(0, 1) });
  }
  // une séance ne reçoit qu'une proposition à la fois : la première, la plus pressante
  const prises = new Set();
  return out.filter(r => { if (!r.prevues?.length) return true; if (r.prevues.some(p => prises.has(p.id))) return false; r.prevues.forEach(p => prises.add(p.id)); return true; });
}

const dernieres = (/** @type {Element[]} */ journal) => vivants(journal).sort((a, b) => num(b, 'date') - num(a, 'date') || b.id.localeCompare(a.id));
/**
 * Cette réponse vaut-elle pour cette situation ? Celle du lundi sur « alléger la semaine » vaut 7 jours pour « alléger la séance ».
 * @param {Element} e @param {{code: string, cle: string}} r @param {number} t
 */
const parleDe = (e, r, t) => (r.code === 'alleger' && String(lire(e, 'code', '')) === 'lundi' && num(e, 'gravite') > 0 && num(e, 'date') > t - 7 * JOUR) || String(lire(e, 'code', '')) === r.code && (String(lire(e, 'cle', '')) === r.cle || num(e, 'date') > t - (SILENCE[r.code] ?? 0) * JOUR);

/**
 * Ce qu'on propose : les situations auxquelles on n'a pas répondu, ou qui ont empiré depuis (Q427).
 * @param {Donnees} x @param {Element[]} journal
 */
export function recommandations(x, journal) {
  const t = x.maintenant ?? Date.now(), j = dernieres(journal);
  return situations(x).filter(r => { const e = j.find(y => parleDe(y, r, t)); return !e || lire(e, 'rouverte', false) || r.gravite > num(e, 'gravite'); });
}

/** Les repoussées qu'on peut rouvrir : la situation est toujours là. @param {Donnees} x @param {Element[]} journal @returns {Set<string>} */
export function rouvrables(x, journal) {
  const t = x.maintenant ?? Date.now(), j = dernieres(journal), s = situations(x);
  return new Set(s.map(r => j.find(y => parleDe(y, r, t))).filter(e => e && String(lire(e, 'choix', '')) === 'repoussee' && !lire(e, 'rouverte', false)).map(e => /** @type {Element} */ (e).id));
}

// ---- Alléger une séance ----

// 1.5.1 (AU8) : des mots entiers. « Renforcement » n'est pas « force », « Durée » n'est pas « dur ». Un mot fort suffit
// (« Projet, pieds doux ») ; un mot moyen se laisse adoucir (« essais faciles »). Une étape qui commence par
// l'échauffement ou le retour au calme reste, sauf si le mot dur vient avant (« Blocs durs après échauffement »).
const mots = (/** @type {string} */ l) => new RegExp(`(^|[^\\p{L}])(${l})(?![\\p{L}])`, 'iu');
const FORT = mots('limites?|maxi|max|maximum|maximal|maximale|projets?|durs?|dures?|force|puissance|campus|pan güllich|poutre|suspensions?|lest|lestée?s?|lestées|niveau visé|au-dessus');
const MOYEN = mots('essais?|ton niveau|intense|intenses|intensité|intensif|intensive|accélérations?|accélérer|accélère|variations?|fractions?|fractionnée?s?');
const DOUX = mots('facile|faciles|doux|douce|douces|doucement|sous ton niveau|sous ton|léger|légère|légers|légères|moitié|sans forcer');
const CALME = /^[^\p{L}]*(échauffement|s'échauffer|retour au calme|étirements?|mobilité)(?![\p{L}])/iu;
/** Une étape dure, et par quoi la remplacer ; null si elle peut rester. @param {string} etape @param {string} activite @returns {string|null} */
export function plusDoux(etape, activite) {
  const e = etape.replace(/sans forcer|sans force/giu, 'sans-forcer').replace(/sous (ton|le) (niveau|maximum|max)(?![\p{L}])/giu, 'facile');
  if (CALME.test(e) || !(FORT.test(e) || (MOYEN.test(e) && !DOUX.test(e)))) return null;
  return T.recos.doux[/** @type {'bloc'} */ (activite)] ?? T.recos.doux.autre;
}

/**
 * Une séance prévue, allégée : durée et effort en moins, étapes dures remplacées. Tout se change avant d'enregistrer.
 * @param {Element} p @param {'alleger'|'reprise'} code @param {number} [dureeParDefaut] minutes, si la séance n'en dit pas
 */
export function allegee(p, code, dureeParDefaut = 0) {
  const avant = num(p, 'duree') || dureeParDefaut, d = avant ? Math.max(15, Math.round(avant * (code === 'reprise' ? .6 : .7) / 5) * 5) : 0;
  const effort = num(p, 'effort');
  const etapes = etapesDe(p).map(e => { const r = plusDoux(e, act(p)); return r ? { avant: e, texte: r } : { avant: e, texte: e }; });
  return { duree: { avant, apres: Math.min(d, avant) }, effort: { avant: effort, apres: effort ? Math.min(effort, 5) : 5 }, etapes };
}

// ---- Le point du lundi (Q426.1) ----

/**
 * Le point de la semaine : du lundi au mercredi soir, sauf si on y a répondu. null s'il n'y a rien à dire.
 * @param {{prevues: Element[], seances: Element[], jours: Element[], douleurs: Element[], cycles: Element[], signaux: Signal[], journal: Element[], maintenant?: number}} x
 */
export function pointDuLundi(x) {
  const t = x.maintenant ?? Date.now(), l = lundi(t), avant = plusJours(l, -7), cle = String(l);
  if (jourSemaine(t) > 2 || vivants(x.journal).some(e => String(lire(e, 'code', '')) === 'lundi' && String(lire(e, 'cle', '')) === cle)) return null;
  const faites = vivants(x.seances).filter(s => num(s, 'fin') && num(s, 'debut') >= avant && num(s, 'debut') < l);
  const prevues = vivants(x.prevues).filter(p => num(p, 'jour') >= avant && num(p, 'jour') < l && !(lire(p, 'sautee', false) && String(lire(p, 'raisonSaut', '')) === ALLEGE));
  if (!faites.length && !prevues.length) return null;
  const efforts = faites.map(s => num(s, 'effort')).filter(Boolean);
  const js = vivants(x.jours).filter(j => { const d = new Date(`${lire(j, 'date', '')}T12:00`).getTime(); return d >= avant && d < l; }).map(j => num(j, 'forme')).filter(Boolean).sort((a, b) => a - b);
  const sautees = prevues.filter(p => statut(p, x.seances, t) === 'sautee');
  const c = vivants(x.cycles).find(y => genreCycle(y, t) === 'encours');
  const k = c ? Math.round((l - num(c, 'debut')) / (7 * JOUR)) : -1;
  const phases = c ? /** @type {string[]} */ (lire(c, 'phases', [])) : [];
  // cette semaine : ce qui reste, et s'il faut l'alléger
  const cette = vivants(x.prevues).filter(p => num(p, 'jour') >= l && num(p, 'jour') < plusJours(l, 7) && !['tests', 'competition'].includes(act(p)));
  const reste = cette.filter(p => ['avenir', 'aujourdhui'].includes(statut(p, x.seances, t))), n = cette.filter(p => statut(p, x.seances, t) !== 'sautee').length;
  const signal = x.signaux.find(s => s.sujet === 'etat') ?? x.signaux.find(s => s.sujet === 'charge' && s.code === 'hausse');
  return {
    cle, faites: faites.length, sur: prevues.length, faitesPrevues: prevues.filter(p => ['faite', 'en-cours'].includes(statut(p, x.seances, t))).length,
    effort: efforts.length ? efforts.reduce((a, b) => a + b, 0) / efforts.length : 0, forme: js.length ? js[Math.floor(js.length / 2)] : 0,
    douleurs: new Set(vivants(x.douleurs).filter(d => num(d, 'heure') >= avant && num(d, 'heure') < l && num(d, 'intensite') > 0 && !lire(d, 'passee', false)).map(d => `${lire(d, 'zone', '')}|${lire(d, 'cote', '')}`)).size,
    sautees: sautees.map(p => String(lire(p, 'raisonSaut', ''))), semaine: k, semaines: c ? num(c, 'semaines') : 0, phase: k > 0 ? phases[k - 1] ?? '' : '',
    alleger: signal && reste.length >= 2 && n >= 2 ? { n, reste, signal, gravite: signal.niveau === 'important' ? 2 : 1 } : null
  };
}

// ---- La fin d'un cycle (Q426.2) ----

/** @typedef {'continuer'|'prolonger'|'terminer'|'pause'} ChoixFin */
/** @typedef {{choix: ChoixFin, semaines: number, raison: string, date: number}} Decision */
export const CHOIX_FIN = /** @type {ChoixFin[]} */ (['continuer', 'prolonger', 'terminer', 'pause']);
/** @param {Element} c @returns {Decision[]} */
export const decisionsDe = (c) => { const l = lire(c, 'decisions', /** @type {any} */ ([])); return Array.isArray(l) ? l.filter(d => CHOIX_FIN.includes(d?.choix)) : []; };

/**
 * Faut-il demander ce qu'on fait de ce cycle ? Dernière semaine, fini depuis moins de 14 jours, ou tous les feux au vert
 * avant la fin ; plus une fois qu'on a répondu.
 * @param {Element} c @param {boolean} tousVerts @param {number} [t]
 */
export function finADecider(c, tousVerts, t = Date.now()) {
  if (num(c, 'termine') || !num(c, 'semaines') || lire(c, 'aConstruire', false) || num(c, 'debut') > t) return false;
  const fin = finCycle(c), l = decisionsDe(c);
  if (t >= plusJours(fin, 14)) return false;
  if (t >= plusJours(fin, -7)) return !l.some(d => d.date >= plusJours(fin, -7));
  return tousVerts && !l.length;
}

/**
 * Ce que l'app propose à la fin d'un cycle ; null si rien ne se dégage.
 * @param {{feux: boolean[], faites: number, dues: number, fatigue: boolean, douleur: boolean, forme: boolean}} x fatigue et douleur : importantes
 * @returns {{choix: ChoixFin, semaines: number, raison: 'fatigue'|'verts'|'presque'|'suivi'}|null}
 */
export function propositionFin(x) {
  const manque = x.feux.filter(f => !f).length;
  if (x.fatigue) return { choix: 'pause', semaines: 1, raison: 'fatigue' };
  if (x.douleur) return null;   // un message seulement, jamais « continue »
  if (x.feux.length && !manque) return { choix: 'continuer', semaines: 0, raison: 'verts' };
  if (x.feux.length > 1 && manque === 1 && x.forme) return { choix: 'prolonger', semaines: 1, raison: 'presque' };
  if (!x.feux.length && x.dues >= 3 && x.faites / x.dues >= 2 / 3) return { choix: 'continuer', semaines: 0, raison: 'suivi' };
  return null;
}

/** Les phases d'un cycle prolongé de n semaines : la dernière qui n'est pas une décharge. @param {string[]} phases @param {number} n */
export function phasesProlongees(phases, n) {
  const p = [...phases].reverse().find(y => y !== 'decharge' && y !== 'respiration') ?? 'base';
  return [...phases, ...Array(n).fill(p)];
}

/** Les pauses choisies qui durent encore. @param {Element[]} cycles @param {number} [t] @returns {number} dernier jour (minuit), ou 0 */
export function pauseJusqua(cycles, t = Date.now()) {
  const d = vivants(cycles).map(c => decisionsDe(c).at(-1)).filter(y => y?.choix === 'pause').map(y => plusJours(/** @type {Decision} */ (y).date, 7 * (Number(/** @type {Decision} */ (y).semaines) || 1)));
  const fin = Math.max(0, ...d);
  return fin >= minuit(t) ? fin : 0;
}

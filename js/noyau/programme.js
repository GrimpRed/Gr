// Construire son programme seul (Gᴿ 1.6, N31, toile page 32, W8 à W12) : ce que dit le carnet, ce qui freine, trois niveaux
// d'objectif, une semaine proposée avec ses raisons, et des séances en parties dosées sur le cycle.
// Des règles écrites ici, rien d'autre : tout reste sur le téléphone, tout se change, rien ne bloque. Aucun DOM ; rien n'est écrit.

import { COMMUNE } from './echelles.js';
import { seul } from './memejour.js';
import { exercice, grimper } from './parties.js';

/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {import('./parties.js').Partie} Partie */
/** @typedef {import('./parties.js').Ligne} Ligne */
/** @typedef {import('./plan.js').Gabarit} Gabarit */
/** @typedef {'devers'|'bras'|'doigts'|'repos'|'lecture'|'peur'|'souplesse'|'temps'} Frein */
/** @typedef {{cle: 'prudent'|'ambitieux'|'tres', n: number, cote: string, devers: boolean}} Niveau3 */
/** @typedef {{jour: number, role: Role, activite: string}} Pose */

/** Le rôle d'une séance dans la semaine. @typedef {'dur'|'volume'|'facile'|'prepa'|'course'} Role */

export const FREINS = /** @type {const} */ (['devers', 'bras', 'doigts', 'repos', 'lecture', 'peur', 'souplesse', 'temps']);

/**
 * Ce que chaque frein fait travailler : des noms de fiches de la bibliothèque. `fil` : le fil rouge du cycle ; `bloc`, `voie` : dans la
 * grimpe ;
 * `renfo`, `souple` : hors du mur. Rien sur poutre : les doigts se préservent, ils ne se chargent pas ici.
 * @type {Record<Frein, {fil: string, bloc: string[], voie: string[], renfo: string[], souple: string[]}>}
 */
export const THEMES = {
  devers: {
    fil: 'Hanches collées',
    bloc: ['Hanches collées', 'Pieds qui tirent'],
    voie: ['Hanches collées'],
    renfo: ['Hollow body'],
    souple: []
  },
  bras: {
    fil: 'Bras tendus',
    bloc: ['Bras tendus', 'Pieds qui tirent'],
    voie: ['Bras tendus', 'Grimpe fluide'],
    renfo: ['Rowing inversé'],
    souple: []
  },
  doigts: {
    fil: 'Mains ouvertes uniquement',
    bloc: ['Pieds silencieux'],
    voie: ['Mains ouvertes uniquement'],
    renfo: ['Extensions des doigts'],
    souple: ['Étirement des avant-bras']
  },
  repos: {
    fil: 'Repos bras tendu',
    bloc: ['Respiration'],
    voie: ['Repos bras tendu', 'Changement de main'],
    renfo: ['Suspension active'],
    souple: []
  },
  lecture: {
    fil: 'Lecture avant de grimper',
    bloc: ['Lire le bloc en mimant', 'Aucun repositionnement'],
    voie: ['Lecture avant de grimper', 'Les trois prises'],
    renfo: [],
    souple: []
  },
  peur: {
    fil: 'Respiration',
    bloc: ['Tomber en bloc (réception)', "S'habituer à la hauteur"],
    voie: ["S'habituer à la hauteur", 'Respiration'],
    renfo: [],
    souple: []
  },
  souplesse: {
    fil: 'Pied haut / pied-main',
    bloc: ['Pied haut / pied-main'],
    voie: ['Pied haut / pied-main'],
    renfo: [],
    souple: ['Fente basse', 'Cossack squat']
  },
  temps: { fil: 'Pyramide', bloc: ['Circuit'], voie: ['Grimpe fluide'], renfo: [], souple: [] }
};

/** Le frein que dit une cause d'échec ; les anciennes causes (1.11 et avant) comptent aussi. */
const FREIN_DE = /** @type {const} */ ({
  bras: 'bras',
  force: 'bras',
  lecture: 'lecture',
  technique: 'lecture',
  endurance: 'repos',
  tete: 'peur',
  peur: 'peur'
});

/**
 * Les freins que montre le carnet, au plus deux : le dévers moins réussi que le reste, puis la cause d'échec la plus notée.
 * @param {{faible: string, causes: Array<[string, number]>, causesAssez: boolean}} x @returns {Frein[]}
 */
export function freinsVus(x) {
  /** @type {Frein[]} */
  const out = [];
  if (x.faible === 'devers' || x.faible === 'toit') out.push('devers');
  const c = x.causesAssez ? x.causes[0]?.[0] : '';
  const f = FREIN_DE[/** @type {keyof typeof FREIN_DE} */ (c)];
  if (f && !out.includes(f)) out.push(f);
  return out.slice(0, 2);
}

/** @param {Discipline} d @param {number} i */
const cote = (d, i) => COMMUNE[d][Math.max(0, Math.min(COMMUNE[d].length - 1, i))];

/**
 * Sans niveau connu, on part d'une cote facile.
 * @param {Discipline} d
 * @param {string|null|undefined} niveau
 */
const rangDepart = (d, niveau) => {
  const i = niveau ? COMMUNE[d].indexOf(niveau) : -1;
  return i >= 0 ? i : COMMUNE[d].indexOf(d === 'voie' ? '5a' : '5');
};

/**
 * Trois niveaux d'objectif (W10) : des repères, d'après la cote tenue et le temps qui reste. Moins de 6 semaines : un cran plus doux.
 * @param {Discipline} d @param {string|null} niveau @param {number} semaines @param {boolean} [devers] le dévers est le thème
 * @returns {Niveau3[]}
 */
export function troisNiveaux(d, niveau, semaines, devers = false) {
  const i = rangDepart(d, niveau),
    court = semaines < 6,
    long = semaines >= 20,
    plus = court ? 0 : 1;
  return [
    { cle: 'prudent', n: court ? 5 : 3, cote: cote(d, i + plus), devers: false },
    { cle: 'ambitieux', n: court ? 2 : 5, cote: cote(d, i + 1), devers },
    { cle: 'tres', n: long ? 2 : 1, cote: cote(d, i + (court ? 1 : 2)), devers: court && devers }
  ];
}

// ---- La semaine proposée (W11) ----
const DURS = /** @type {const} */ (['dur']);

/** Les séances d'une semaine selon le nombre de jours. @type {Record<number, Role[]>} */
const PAR_SEMAINE = {
  1: ['dur'],
  2: ['dur', 'volume'],
  3: ['dur', 'volume', 'prepa'],
  4: ['dur', 'volume', 'facile', 'prepa'],
  5: ['dur', 'volume', 'facile', 'prepa', 'course']
};

const GRIMPE = new Set(['dur', 'volume', 'facile']);

/** @template T @param {T[]} l @returns {T[][]} */
const permutations = l =>
  l.length < 2 ? [l] : l.flatMap((x, i) => permutations([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r]));

/**
 * Une semaine avec du repos autour de la séance dure. Les jours en trop (au-delà de 5 séances) restent libres.
 * @param {{jours: number[], pratique: 'bloc'|'voie'|'mixte', maison: boolean, course: boolean, variante?: number}} x jours : ceux où on
 * peut (0 = lundi)
 * @returns {{poses: Pose[], repos: number[], raisons: Array<'avant'|'apres'|'colles'|'jours'>}}
 */
export function proposerSemaine(x) {
  const jours = [...new Set(x.jours)].filter(j => j >= 0 && j < 7).sort((a, b) => a - b);
  if (!jours.length) return { poses: [], repos: [0, 1, 2, 3, 4, 5, 6], raisons: [] };
  let roles = [...PAR_SEMAINE[Math.min(5, jours.length)]].map(r => (r === 'course' && !x.course ? 'prepa' : r));
  if (!x.maison) roles = roles.filter(r => r !== 'prepa' || x.course).map(r => (r === 'prepa' ? 'course' : r));
  if (roles.filter(r => r === 'course').length > 1) roles.splice(roles.lastIndexOf('course'), 1);
  if (roles.filter(r => r === 'prepa').length > 1) roles.splice(roles.lastIndexOf('prepa'), 1);
  /** Des places : les rôles, et des jours libres s'il en reste. @type {Array<Role|''>} */
  const places = [...roles, ...Array(Math.max(0, jours.length - roles.length)).fill('')].slice(0, 7);
  const a = (/** @type {Array<Role|''>} */ p, /** @type {number} */ j) => p[jours.indexOf(((j % 7) + 7) % 7)] ?? '';
  const note = (/** @type {Array<Role|''>} */ p) => {
    let s = 0;
    jours.forEach((j, i) => {
      const r = p[i],
        hier = a(p, j - 1),
        demain = a(p, j + 1);
      if (r === 'dur') {
        if (hier) s -= GRIMPE.has(hier) ? 6 : 3;
        if (demain) s -= GRIMPE.has(demain) ? 4 : 1;
        if (j >= 5) s -= 0.5;
      } else if (r && GRIMPE.has(r) && demain && GRIMPE.has(demain)) s -= 2;
      if (r === 'facile' && a(p, j - 2) === 'dur') s += 0.5; // la séance facile deux jours après la dure
    });
    return s;
  };
  const vus = new Map();
  for (const p of permutations(places)) {
    const k = p.join('|');
    if (!vus.has(k)) vus.set(k, { p, s: note(p) });
  }
  const rangees = [...vus.values()]
    .sort((p, q) => q.s - p.s || p.p.join().localeCompare(q.p.join()))
    .filter((y, _, l) => y.s >= l[0].s - 3);
  const choix = rangees[(x.variante ?? 0) % rangees.length].p;
  const act = (/** @type {Role} */ r) =>
    r === 'prepa'
      ? 'maison'
      : r === 'course'
        ? 'course'
        : x.pratique === 'voie'
          ? 'voie'
          : x.pratique === 'mixte' && r === 'volume'
            ? 'voie'
            : 'bloc';
  /** @type {Pose[]} */
  const poses = [];
  jours.forEach((j, i) => {
    const r = choix[i];
    if (r) poses.push({ jour: j, role: r, activite: act(r) });
  });
  const dur = poses.find(p => /** @type {readonly string[]} */ (DURS).includes(p.role)),
    pris = new Set(poses.map(p => p.jour));
  /** @type {Array<'avant'|'apres'|'colles'|'jours'>} */
  const raisons = [];
  if (dur && !pris.has((dur.jour + 6) % 7)) raisons.push('avant');
  if (dur && !pris.has((dur.jour + 1) % 7)) raisons.push('apres');
  if (dur && !raisons.length) raisons.push('colles');
  if (jours.length > poses.length) raisons.push('jours');
  return { poses, repos: [0, 1, 2, 3, 4, 5, 6].filter(j => !pris.has(j)), raisons };
}

/**
 * Le rôle de chaque séance d'une semaine déjà choisie : la séance de grimpe qui a le plus de repos avant elle est la dure.
 * @param {Record<string, string[]>} jours @param {Record<string, string>} [connus] ceux de la semaine proposée, « jour|activité »
 * @returns {Record<string, Role>}
 */
export function rolesDe(jours, connus = {}) {
  /** @type {Record<string, Role>} */
  const out = {};
  const grimpe = [];
  for (let j = 0; j < 7; j++)
    for (const cle of jours[String(j)] ?? []) {
      const k = `${j}|${cle}`,
        a = seul(cle);
      if (a === 'bloc' || a === 'voie') {
        grimpe.push({ j, k });
        out[k] = 'volume';
      } else out[k] = a === 'course' ? 'course' : 'prepa';
    }
  const pris = (/** @type {number} */ j) => (jours[String(((j % 7) + 7) % 7)] ?? []).length > 0;
  const avant = (/** @type {number} */ j) => {
    let n = 0;
    while (n < 6 && !pris(j - n - 1)) n++;
    return n;
  };
  const choisis = grimpe.filter(g => connus[g.k] === 'dur');
  const dur = choisis[0] ?? [...grimpe].sort((a, b) => avant(b.j) - avant(a.j) || a.j - b.j)[0];
  if (dur) out[dur.k] = 'dur';
  const autres = grimpe.filter(g => g !== dur);
  if (autres.length > 1 && !autres.some(g => connus[g.k])) out[autres[autres.length - 1].k] = 'facile';
  for (const g of autres) if (connus[g.k] === 'facile' || connus[g.k] === 'volume') out[g.k] = /** @type {Role} */ (connus[g.k]);
  return out;
}

// ---- Les séances proposées ----
/** Ce que vaut chaque phase, par rapport à la semaine de base. @type {Record<string, {dur: number, volume: number}>} */
const FOIS = {
  base: { dur: 1, volume: 1 },
  construction: { dur: 1.35, volume: 1.2 },
  realisation: { dur: 1.65, volume: 1.2 },
  decharge: { dur: 0, volume: 0.5 },
  respiration: { dur: 0, volume: 0.5 }
};

/**
 * Un nombre par semaine, d'après les phases.
 * @param {string[]} phases
 * @param {number} base
 * @param {'dur'|'volume'} quoi
 * @param {number} [mini]
 */
export const doser = (phases, base, quoi, mini = 1) =>
  (phases.length ? phases : ['base']).map(p => {
    const k = base * (FOIS[p] ?? FOIS.base)[quoi];
    return k <= 0 ? 0 : Math.max(mini, Math.round(k));
  });

/**
 * Une dose de fiche pour les deux disciplines (« 4 à 6 blocs, ou 2 voies. ») : seulement celle qui convient.
 * @param {string} dose
 * @param {string} act
 */
export function dosePour(dose, act) {
  const l = dose.replace(/\.$/, '').split(/,? ou /);
  if (l.length < 2 || (act !== 'bloc' && act !== 'voie')) return dose;
  return l.find(x => (act === 'voie' ? /voie/ : /bloc/).test(x)) ?? dose;
}

const TITRES = /** @type {Record<string, Record<string, string>>} */ ({
  bloc: { dur: 'Bloc dur', volume: 'Bloc volume', facile: 'Bloc facile et gainage' },
  voie: { dur: 'Voies à ton niveau', volume: 'Endurance', facile: 'Voies faciles et gainage' },
  maison: { prepa: 'Condition physique' },
  course: { course: 'Course facile' }
});

/**
 * La séance proposée pour un rôle : des parties, un dosage par semaine. Au plus deux exercices du thème par séance.
 * @param {string} act
 * @param {Role} role
 * @param {{phases: string[], niveaux: {bloc?: string|null, voie?: string|null}, theme?: Frein|'', dose?: (nom: string) => string,
 * minutes?: number, maison?: string[], adapte?: (nom: string) => boolean}} x
 * adapte : 1.9 (PR12), l'exercice est-il à son niveau (sans réponse : oui) ; dose : celle de la fiche ; minutes : la séance la plus
 * longue possible ; maison : le matériel (« elastique », « barre »)
 * @returns {Gabarit}
 */
export function seanceProposee(act, role, x) {
  const t = x.theme ? THEMES[x.theme] : null,
    dose = x.dose ?? (() => ''),
    courte = Boolean(x.minutes && x.minutes < 80);
  const ex = (/** @type {string} */ nom, /** @type {'volume'|''} */ quoi = '') => {
    const l = exercice(nom, dosePour(dose(nom), act));
    if (quoi && l.n.length && !(l.type === 'exercice' && l.sansSerie)) l.n = doser(x.phases, l.n[0], 'volume');
    return l;
  };
  const titre = TITRES[act]?.[role] ?? '';
  /**
   * @param {Discipline} d
   * @param {number} i rang
   * @param {number[]} n
   * @param {Partial<import('./parties.js').Grimper>} [o]
   */
  const g = (d, i, n, o = {}) => ({ ...grimper(d, cote(d, i)), n, ...o });
  const materiel = x.maison ?? ['elastique'],
    a = (/** @type {string} */ m) => materiel.includes(m);
  if (act === 'bloc' || act === 'voie') {
    const d = act,
      i = rangDepart(d, x.niveaux[d]),
      ph = x.phases;
    /** @type {Ligne[]} */
    let l;
    if (d === 'bloc' && role === 'dur')
      l = [
        g(d, i - 3, doser(ph, courte ? 3 : 4, 'volume')),
        g(d, i + 1, doser(ph, courte ? 4 : 6, 'dur'), { mode: 'essais', note: '3 au plus par bloc, 3 min de repos' })
      ];
    else if (d === 'bloc' && role === 'facile')
      l = [g(d, i - 5, doser(ph, courte ? 8 : 10, 'volume'), { jusqua: cote(d, i - 3), note: 'pieds précis' })];
    else if (d === 'bloc') l = [g(d, i - 3, doser(ph, courte ? 6 : 10, 'volume'), { jusqua: cote(d, i - 1), note: 'sans te presser' })];
    else if (role === 'dur')
      l = [g(d, i - 3, doser(ph, 2, 'volume')), g(d, i, doser(ph, 2, 'dur'), { mode: 'essais', note: '10 min de repos' })];
    else
      l = [
        g(d, i - 3, doser(ph, role === 'facile' ? 3 : courte ? 3 : 4, 'volume'), { note: "sans t'arrêter, 5 min de repos" }),
        ...(role === 'volume' ? [g(d, i - 1, doser(ph, 1, 'dur'), { mode: 'essais' })] : [])
      ];
    if (l[0].type === 'grimper' && l[1]?.type === 'grimper' && l[0].cote === l[1].cote && l[0].mode === l[1].mode) l.pop();
    if (x.theme === 'devers' && d === 'bloc') l.push(g(d, i - 4, doser(ph, 2, 'volume'), { inclinaison: 'devers', note: 'proprement' }));
    for (const nom of (t?.[d] ?? ['Pieds silencieux']).filter(n => x.adapte?.(n) ?? true).slice(0, role === 'dur' ? 1 : 2)) l.push(ex(nom));
    /** @type {Partie[]} */
    const parties = [
      {
        sorte: 'echauffement',
        minutes: 20,
        lignes: [{ type: 'routine', nom: d === 'bloc' ? 'Échauffement bloc' : 'Échauffement voie', n: [] }]
      },
      { sorte: 'grimpe', minutes: courte ? 45 : role === 'dur' ? 80 : 70, lignes: l }
    ];
    if (role === 'facile')
      parties.push({
        sorte: 'renfo',
        minutes: 10,
        lignes: [ex('Planche latérale', 'volume'), ex('Pompes', 'volume'), ...(t?.renfo ?? []).slice(0, 1).map(n => ex(n, 'volume'))]
      });
    parties.push({
      sorte: 'souplesse',
      minutes: 10,
      lignes:
        role === 'facile'
          ? [...(t?.souple.length ? t.souple : ['90/90 des hanches', 'Grenouille'])].slice(0, 2).map(n => ex(n))
          : [ex('Open book'), ex('Étirement des avant-bras')]
    });
    return fini({
      titre,
      consigne: role === 'dur' ? 'Arrête les essais dès que tu grimpes moins bien.' : role === 'facile' ? "Rien de dur aujourd'hui." : '',
      etapes: [],
      planB: act === 'voie' ? 'Sans partenaire : du bloc facile, même durée.' : '',
      parties
    });
  }
  if (act === 'maison') {
    const renfo = [
      'Planche',
      'Dead bug',
      ...(a('barre') ? ['Tractions assistées'] : ['Pompes']),
      ...(a('elastique') ? ['Face pull', "Rotations externes à l'élastique"] : ['Scapular push-up', 'Élévations en Y'])
    ];
    for (const n of t?.renfo ?? [])
      if (!renfo.includes(n) && ((n !== 'Rowing inversé' && n !== 'Suspension active') || a('barre'))) renfo.splice(2, 1, n);
    return fini({
      titre,
      consigne: '',
      etapes: [],
      planB: '',
      parties: [
        { sorte: 'echauffement', minutes: 5, lignes: [{ type: 'routine', nom: 'Échauffement prépa', n: [] }] },
        { sorte: 'renfo', minutes: 30, lignes: renfo.map(n => ex(n, 'volume')) },
        {
          sorte: 'souplesse',
          minutes: 10,
          lignes: [...(t?.souple ?? []), 'Étirement des ischio-jambiers', "Étirement des mollets et du tendon d'Achille"]
            .slice(0, 2)
            .map(n => ex(n))
        }
      ]
    });
  }
  if (act === 'course')
    return fini({
      titre,
      consigne: 'À une allure où tu peux parler.',
      etapes: [],
      planB: '',
      parties: [
        { sorte: 'echauffement', minutes: 5, lignes: [{ type: 'texte', texte: 'Marche rapide, 5 min', unite: '', n: [] }] },
        {
          sorte: 'renfo',
          minutes: 30,
          lignes: [
            { type: 'texte', texte: 'Marche et course', unite: 'min', n: doser(x.phases, 25, 'volume').map(v => Math.round(v / 5) * 5) }
          ]
        },
        { sorte: 'souplesse', minutes: 5, lignes: [ex("Étirement des mollets et du tendon d'Achille")] }
      ]
    });
  return { titre: '', etapes: [] };
}

/**
 * La durée d'une séance proposée est celle de ses parties, au quart d'heure.
 * @param {Gabarit} g
 * @returns {Gabarit}
 */
const fini = g => ({ ...g, duree: Math.round((g.parties ?? []).reduce((t, p) => t + p.minutes, 0) / 15) * 15 });

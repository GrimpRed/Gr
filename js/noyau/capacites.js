// Capacités (Gᴿ 1.1, D15, Q237, Q273, toile pages 24 et 25) : la batterie de tests, ses valeurs,
// leur tendance et le profil comparé à soi-même. Aucun DOM ; rien n'est écrit ici.
//
// - Une valeur est une « mesure » (0.3) : {date, test (nom), valeur, unite, seance}. Le lien se fait par le
//   nom du test : les mesures reprises de Grimpe et les critères de Cap s'y retrouvent d'eux-mêmes.
// - Un « test » du carnet n'existe que s'il est à soi, ou s'il change un test de l'app (champ base).

import { JOUR, lundi } from './dates.js';
import { creer, estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {'doigts'|'tirage'|'gainage'|'souplesse'|'endurance'|'puissance'|'condition'|'technique'|'mental'} Qualite */

/**
 * @typedef {{cle: string, nom: string, qualite: Qualite, unite: string, sens: 'haut'|'bas', protocole: string, essais: number, repos: number,
 * actif: boolean, amoi: boolean, change: boolean, doigts?: boolean, id?: string, uniteSaisie: string, cotes: boolean, relatif: boolean,
 * prise: number, tenue: number}} Test
 * 1.9 (PR3) : cotes, un côté après l'autre ; relatif, rapporté au poids (unite se lit alors « % », uniteSaisie reste kg) ; prise en mm,
 * tenue en secondes.
 *   cle : celle de l'app, ou l'identifiant de l'élément pour un test à soi ; repos en secondes entre deux essais.
 * @typedef {'gris'|'hausse'|'stable'|'surveiller'} Tendance
 */

/** Les 9 qualités, dans l'ordre du radar. */
export const QUALITES = /** @type {const} */ ([
  'doigts',
  'tirage',
  'gainage',
  'souplesse',
  'endurance',
  'puissance',
  'condition',
  'technique',
  'mental'
]);

/**
 * La batterie proposée (Q273 : entièrement modifiable). Doigts et puissance sont décochés au départ
 * (Red, 24/12/2026 : pas de poutre pour l'instant). Protocoles à relire avec un professionnel (N25).
 * « Genou contre le mur » : plus = mieux (Red, 24/12/2026, corrige D3 du 15/12).
 * @type {Array<Omit<Test, 'amoi'|'change'|'id'|'uniteSaisie'|'cotes'|'relatif'|'prise'|'tenue'> & {prise?: number, tenue?: number}>}
 */
export const BATTERIE = [
  {
    cle: 'suspension',
    nom: 'Suspension 20 mm',
    qualite: 'doigts',
    unite: 's',
    sens: 'haut',
    essais: 3,
    repos: 180,
    actif: false,
    doigts: true,
    prise: 20,
    protocole:
      "Après 15 min d'échauffement, doigts compris. Deux mains, sur la prise notée, doigts tendus ou semi-arqués, épaules engagées. On note le meilleur temps. Arrête à la moindre gêne."
  },
  {
    cle: 'suspension-max',
    nom: 'Suspension max 10 s',
    qualite: 'doigts',
    unite: 'kg',
    sens: 'haut',
    essais: 3,
    repos: 180,
    actif: false,
    doigts: true,
    prise: 20,
    tenue: 10,
    protocole:
      "Charge ajoutée, tenue la durée notée, deux mains (une seule si tu notes un côté après l'autre). Seulement après plusieurs années de grimpe, et jamais avec une douleur aux doigts."
  },
  {
    cle: 'tractions',
    nom: 'Tractions',
    qualite: 'tirage',
    unite: '',
    sens: 'haut',
    essais: 1,
    repos: 180,
    actif: true,
    protocole:
      'Mains un peu plus larges que les épaules, bras tendus en bas, menton au-dessus de la barre, sans élan. On compte les tractions complètes.'
  },
  {
    cle: 'planche',
    nom: 'Planche',
    qualite: 'gainage',
    unite: 's',
    sens: 'haut',
    essais: 1,
    repos: 120,
    actif: true,
    protocole: 'Sur les avant-bras, corps droit, ventre serré. Arrête dès que le bassin monte ou descend.'
  },
  {
    cle: 'genou',
    nom: 'Genou contre le mur',
    qualite: 'souplesse',
    unite: 'cm',
    sens: 'haut',
    essais: 1,
    repos: 60,
    actif: true,
    protocole:
      'Pieds nus, face au mur. Recule le pied tant que le genou touche encore le mur, talon au sol. Note la distance entre le gros orteil et le mur, du côté le plus raide.'
  },
  {
    cle: 'ecart',
    nom: 'Grand écart facial',
    qualite: 'souplesse',
    unite: 'cm',
    sens: 'bas',
    essais: 1,
    repos: 60,
    actif: true,
    protocole: 'Échauffé, descends lentement sans forcer, mains au sol. Note la distance entre le bassin et le sol.'
  },
  {
    cle: 'squat',
    nom: 'Squat profond',
    qualite: 'souplesse',
    unite: 's',
    sens: 'haut',
    essais: 1,
    repos: 60,
    actif: true,
    protocole: 'En bas, talons au sol, dos long. Note le temps tenu sans gêne.'
  },
  {
    cle: 'pan',
    nom: 'Temps sur pan',
    qualite: 'endurance',
    unite: 'min',
    sens: 'haut',
    essais: 1,
    repos: 300,
    actif: true,
    protocole: 'Traversée facile, sans toucher le sol ni se reposer. Garde toujours le même mur pour pouvoir comparer.'
  },
  {
    cle: 'saut',
    nom: 'Saut en hauteur',
    qualite: 'puissance',
    unite: 'cm',
    sens: 'haut',
    essais: 3,
    repos: 60,
    actif: false,
    protocole: "Sans élan, à côté d'un mur : note l'écart entre la marque bras levé et la marque en sautant. Réception souple."
  },
  {
    cle: 'course',
    nom: 'Course continue',
    qualite: 'condition',
    unite: 'min',
    sens: 'haut',
    essais: 1,
    repos: 300,
    actif: true,
    protocole: 'À une allure où tu peux parler. Note le temps couru sans marcher.'
  },
  {
    cle: 'fc',
    nom: 'FC au repos',
    qualite: 'condition',
    unite: 'bpm',
    sens: 'bas',
    essais: 1,
    repos: 0,
    actif: true,
    protocole:
      'Au réveil, encore allongé, compte 1 minute. Si tu la notes dans Mon jour, elle arrive ici toute seule (médiane de la semaine).'
  },
  {
    cle: 'course12',
    nom: 'Course 12 min',
    qualite: 'condition',
    unite: 'm',
    sens: 'haut',
    essais: 1,
    repos: 300,
    actif: false,
    protocole:
      'La plus grande distance en 12 minutes, après un échauffement. Demande un avis médical avant un effort maximal si tu as un doute.'
  }
];

/** L'auto-évaluation de 1 à 5 (Q237) : technique et mental. Une valeur par ligne, notée comme une mesure. */
export const AUTO = /** @type {const} */ ([
  { nom: 'Lecture · auto-évaluation', qualite: 'technique' },
  { nom: 'Pieds · auto-évaluation', qualite: 'technique' },
  { nom: 'Chute · auto-évaluation', qualite: 'mental' },
  { nom: 'Échec · auto-évaluation', qualite: 'mental' }
]);

export const CLE_AUTO = 'auto';

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

export const memeNom = (/** @type {string} */ a, /** @type {string} */ b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Un champ d'un élément « test », ou celui de l'app.
 * @param {Element|undefined} e
 * @param {string} k
 * @param {any} d
 */
const val = (e, k, d) => (e && e.champs[k] !== undefined ? e.champs[k].v : d);

/**
 * Une version changée d'un test de l'app (la plus ancienne gagne en cas de double).
 * @param {Element[]} tests
 * @param {string} base
 */
export const versionDe = (tests, base) =>
  vivants(tests)
    .filter(t => lire(t, 'base', '') === base)
    .sort((a, b) => a.id.localeCompare(b.id))[0];

/**
 * La batterie de l'athlète : celle de l'app avec ses changements, puis ses tests à soi, rangés par qualité.
 * @param {Element[]} tests @returns {Test[]}
 */
export function batterie(tests) {
  /** @param {Element|undefined} e @param {any} b */
  const fusion = (e, b) => {
    const uniteSaisie = String(val(e, 'unite', b.unite)),
      relatif = uniteSaisie === 'kg' && Boolean(val(e, 'relatif', false));
    return {
      cle: b.cle,
      nom: String(val(e, 'nom', b.nom)),
      qualite: val(e, 'qualite', b.qualite),
      unite: relatif ? '%' : uniteSaisie,
      uniteSaisie,
      relatif,
      cotes: Boolean(val(e, 'cotes', false)),
      prise: Math.max(0, Number(val(e, 'prise', b.prise ?? 0)) || 0),
      tenue: Math.max(0, Number(val(e, 'tenue', b.tenue ?? 0)) || 0),
      sens: val(e, 'sens', b.sens) === 'bas' ? 'bas' : 'haut',
      protocole: String(val(e, 'protocole', b.protocole)),
      essais: Math.max(1, Number(val(e, 'essais', b.essais)) || 1),
      repos: Math.max(0, Number(val(e, 'repos', b.repos)) || 0),
      actif: Boolean(val(e, 'actif', b.actif)),
      doigts: b.doigts,
      id: e?.id
    };
  };
  const app = BATTERIE.map(b => {
    const e = versionDe(tests, b.cle);
    return {
      ...fusion(e, b),
      amoi: false,
      change:
        !!e && ['nom', 'qualite', 'unite', 'sens', 'protocole', 'essais', 'repos', 'prise', 'tenue'].some(k => e.champs[k] !== undefined)
    };
  });
  const amoi = vivants(tests)
    .filter(t => !lire(t, 'base', ''))
    .map(t => ({
      ...fusion(t, {
        cle: t.id,
        nom: '',
        qualite: 'condition',
        unite: '',
        sens: 'haut',
        protocole: '',
        essais: 1,
        repos: 120,
        actif: true
      }),
      amoi: true,
      change: false
    }));
  return /** @type {Test[]} */ ([...app, ...amoi]).sort((a, b) => QUALITES.indexOf(a.qualite) - QUALITES.indexOf(b.qualite));
}

/** L'auto-évaluation fait-elle partie des journées tests ? @param {Element[]} tests */
export const autoActive = tests => Boolean(val(versionDe(tests, CLE_AUTO), 'actif', true));

/**
 * Les valeurs d'un test, de la plus ancienne à la plus récente (une par jour : la dernière notée).
 * @param {string} nom @param {Element[]} mesures
 * @returns {Array<{date: number, v: number, id: string, g?: number, d?: number, ids?: string[]}>}
 */
export function valeurs(nom, mesures) {
  /** @type {Map<string, {date: number, v: number, id: string, g?: number, d?: number, ids?: string[]}>} */
  const parJour = new Map();
  for (const m of vivants(mesures)) {
    if (!memeNom(String(lire(m, 'test', '')), nom)) continue;
    const v = Number(lire(m, 'valeur', NaN)),
      date = Number(lire(m, 'date', 0));
    if (!Number.isFinite(v) || !date) continue;
    const j = new Date(date).toDateString();
    const deja = parJour.get(j);
    if (!deja || deja.date <= date)
      parJour.set(j, {
        date,
        v,
        id: m.id,
        ...(m.champs.g ? { g: Number(m.champs.g.v) } : {}),
        ...(m.champs.d ? { d: Number(m.champs.d.v) } : {}),
        ...(m.champs.ids ? { ids: /** @type {string[]} */ (m.champs.ids.v) } : {})
      });
  }
  return [...parJour.values()].sort((a, b) => a.date - b.date);
}

/**
 * La FC notée dans Mon jour, en mesures (médiane de chaque semaine) : elle a une seule place, Mon jour, et
 * se lit aussi dans Capacités et dans Cap. Éléments calculés, jamais enregistrés.
 * @param {Element[]} jours @param {string} nom nom du test FC de l'athlète
 */
export function mesuresFc(jours, nom) {
  /** @type {Map<number, number[]>} */
  const parSemaine = new Map();
  for (const j of vivants(jours)) {
    const fc = Number(lire(j, 'fc', 0));
    if (!fc) continue;
    const l = lundi(new Date(`${lire(j, 'date', '')}T12:00`).getTime());
    parSemaine.set(l, [...(parSemaine.get(l) ?? []), fc]);
  }
  return [...parSemaine].map(([l, fcs]) =>
    creer(
      'mesure',
      { date: l + 3 * JOUR, test: nom, valeur: mediane(fcs), unite: 'bpm' },
      { carnet: '', auteur: '', id: `calcul-fc-${l}`, maintenant: l }
    )
  );
}

/** @param {number[]} l */
export const mediane = l => {
  const s = [...l].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** Le mieux d'une liste selon le sens. @param {number[]} l @param {'haut'|'bas'} sens */
export const meilleur = (l, sens) => (sens === 'bas' ? Math.min(...l) : Math.max(...l));

/**
 * Tendance d'un test (M8) sur ses 4 dernières valeurs : moins de 3 valeurs → gris ; au moins 3 % de mieux → en
 * hausse ; 10 % de moins ou plus → à surveiller ; sinon stable.
 * @param {Array<{v: number}>} vs @param {'haut'|'bas'} sens
 * @returns {{mot: Tendance, pct: number}}
 */
export function tendance(vs, sens) {
  const l = vs.slice(-4).map(x => x.v);
  if (l.length < 2) return { mot: 'gris', pct: 0 };
  const a = l[0],
    b = l[l.length - 1];
  const pct = Math.round(((b - a) / (Math.abs(a) || Math.max(1, ...l.map(Math.abs)))) * 100) * (sens === 'bas' ? -1 : 1);
  if (l.length < 3) return { mot: 'gris', pct };
  return { mot: pct >= 3 ? 'hausse' : pct <= -10 ? 'surveiller' : 'stable', pct };
}

/**
 * Part d'une valeur par rapport à soi (0 à 1) : 1 = son meilleur. Quand moins = mieux, l'échelle va de sa
 * plus haute valeur (0) à sa plus basse (1), rapportée à la plus haute.
 * @param {number} v @param {number[]} toutes @param {'haut'|'bas'} sens
 */
export function part(v, toutes, sens) {
  const max = Math.max(...toutes),
    min = Math.min(...toutes);
  const p = sens === 'bas' ? (max > 0 ? 1 - (v - min) / max : 1) : max > 0 ? v / max : 1;
  return Math.max(0, Math.min(1, p));
}

/**
 * Le profil (radar) : par qualité, la moyenne des parts des tests cochés qui ont une valeur ; technique et
 * mental viennent de l'auto-évaluation (sur 5). « avant » : la dernière valeur d'il y a un an, sinon la première.
 * @param {Test[]} tests @param {Element[]} mesures @param {number} [maintenant]
 * @returns {Array<{qualite: Qualite, part: number|null, avant: number|null}>}
 */
export function profil(tests, mesures, maintenant = Date.now()) {
  const ilYaUnAn = maintenant - 365 * JOUR;
  const avantDe = (/** @type {Array<{date: number, v: number}>} */ vs) =>
    vs.length < 2 ? null : (vs.filter(x => x.date <= ilYaUnAn).at(-1) ?? vs[0]).v;
  return QUALITES.map(q => {
    /** @type {number[]} */ const p = [],
      a = [];
    for (const t of tests.filter(x => x.qualite === q && x.actif)) {
      const vs = valeurs(t.nom, mesures);
      if (!vs.length) continue;
      const l = vs.map(x => x.v);
      p.push(part(l[l.length - 1], l, t.sens));
      const av = avantDe(vs);
      if (av !== null) a.push(part(av, l, t.sens));
    }
    for (const x of AUTO.filter(y => y.qualite === q)) {
      const vs = valeurs(x.nom, mesures);
      if (!vs.length) continue;
      p.push(vs[vs.length - 1].v / 5);
      const av = avantDe(vs);
      if (av !== null) a.push(av / 5);
    }
    const moy = (/** @type {number[]} */ l) => (l.length ? l.reduce((x, y) => x + y, 0) / l.length : null);
    return { qualite: q, part: moy(p), avant: moy(a) };
  });
}

/**
 * Une valeur écrite avec son unité : « 12,9 s », « 2:05 », « 11 ».
 * @param {number} v
 * @param {string} unite
 */
export function ecrire(v, unite) {
  const arrondi = Math.round(v * 10) / 10;
  if (unite === 's' && arrondi >= 60) {
    const s = Math.round(arrondi);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  return `${String(arrondi).replace('.', ',')}${unite ? ' ' + unite : ''}`;
}

/**
 * Lit une saisie : « 12,9 », « 2:05 » (minutes:secondes, en secondes ou en minutes selon l'unité).
 * @param {string} t
 * @param {string} unite
 * @returns {number|null}
 */
export function lireValeur(t, unite) {
  const s = t.trim().replace(',', '.');
  const m = /^(\d{1,3}):([0-5]\d)$/.exec(s);
  if (m) {
    const sec = Number(m[1]) * 60 + Number(m[2]);
    return unite === 's' ? sec : unite === 'min' ? Math.round(sec / 6) / 10 : null;
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) < 100000 ? n : null;
}

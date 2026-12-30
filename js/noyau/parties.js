// Une séance en parties (Gᴿ 1.6, Q467, Q468, toile page 32, W1 à W7) : échauffement, grimpe, renforcement, souplesse ;
// chaque partie a des lignes, et une ligne peut avoir un nombre par semaine du cycle. Aucun DOM ; rien n'est écrit ici.
//
// Une séance écrite en texte reste une liste d'étapes. Une séance en parties garde en plus la même liste d'étapes, écrite
// depuis ses lignes : le Carnet, les stats, les exports et le suivi des exercices la lisent comme avant. Une étape = une ligne.

import { coteCommune } from './calculs.js';
import { COMMUNE, INCLINAISONS, rang } from './echelles.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {(id: string) => Element|undefined} Trouver */
/** @typedef {'echauffement'|'grimpe'|'renfo'|'souplesse'} Sorte */

/**
 * `n` : un nombre par semaine du cycle (0 = pas cette semaine-là), ou un seul hors cycle ; vide = toujours, sans nombre.
 * grimper : `jusqua` '' (cette cote), 'plus' (ou plus dure), ou une cote plus dure. `assurage` '' ou 'tete'.
 * texte : sans `unite`, un nombre dit seulement les semaines où la ligne est là (0 ou 1).
 * exercice : `dose` sans les séries quand `n` les compte (« 30 s, 30 s de repos »).
 * @typedef {{type: 'grimper', mode: 'reussir'|'essais'|'duree', discipline: Discipline, cote: string, jusqua: string, inclinaison: string, assurage: string, note: string, n: number[]}} Grimper
 * `sansSerie` (1.14) : `n` dit seulement les semaines où l'exercice est là (0 ou 1), pas des séries.
 * @typedef {{type: 'exercice', nom: string, dose: string, n: number[], sansSerie?: boolean}} Exercice
 * @typedef {{type: 'routine'|'test', nom: string, n: number[]}} Nomme
 * @typedef {{type: 'texte', texte: string, unite: string, n: number[]}} Texte
 * @typedef {Grimper|Exercice|Nomme|Texte} Ligne
 * @typedef {{sorte: Sorte, minutes: number, lignes: Ligne[]}} Partie
 */

export const SORTES = /** @type {const} */ (['echauffement', 'grimpe', 'renfo', 'souplesse']);

export const MODES = /** @type {const} */ (['reussir', 'essais', 'duree']);

const MAX_PARTIES = 8;

const MAX_LIGNES = 30;

const MAX_N = 300;

/**
 * Le nombre d'une ligne la semaine `w` ; au-delà de ce qui est écrit, la dernière valeur continue. null : pas de nombre.
 * @param {{n: number[]}} l
 * @param {number} w
 */
export const nombreDe = (l, w) => (l.n.length ? l.n[Math.min(Math.max(0, w), l.n.length - 1)] : null);

/** Le nombre change-t-il d'une semaine à l'autre ? @param {{n: number[]}} l */
export const varie = l => l.n.some(x => x !== l.n[0]);

/** Le même dosage sur `semaines` semaines. @param {number[]} n @param {number} semaines */
export const etendre = (n, semaines) =>
  n.length ? Array.from({ length: Math.max(1, semaines) }, (_, i) => n[Math.min(i, n.length - 1)]) : [];

/**
 * Une ligne neuve pour grimper.
 * @param {Discipline} d
 * @param {string} cote
 * @param {number} [k]
 * @returns {Grimper}
 */
export const grimper = (d, cote, k = 4) => ({
  type: 'grimper',
  mode: 'reussir',
  discipline: d,
  cote,
  jusqua: '',
  inclinaison: '',
  assurage: '',
  note: '',
  n: [k]
});

/**
 * Une ligne pour un exercice de la bibliothèque : « 3 × 30 s, 30 s de repos » donne 3 séries de « 30 s, 30 s de repos ».
 * @param {string} nom @param {string} [dose] @returns {Exercice}
 */
export function exercice(nom, dose = '') {
  const m = /^\s*(\d{1,2})\s*[×x]\s*(?=\S)(.+?)\.?\s*$/.exec(dose);
  return m
    ? { type: 'exercice', nom, dose: m[2], n: [Number(m[1])] }
    : { type: 'exercice', nom, dose: dose.trim().replace(/\.$/, ''), n: [] };
}

/** « 6A », « 6A à 6C », « 6A ou plus ». @param {Grimper} l */
export const coteEcrite = l =>
  !l.jusqua || l.jusqua === l.cote ? l.cote : l.jusqua === 'plus' ? `${l.cote} ou plus` : `${l.cote} à ${l.jusqua}`;

/**
 * Le titre d'une ligne, sans son nombre quand `w` est absent.
 * @param {Ligne} l
 * @param {number} [w]
 */
export function titreLigne(l, w) {
  const k = w === undefined || (l.type === 'exercice' && l.sansSerie) ? null : nombreDe(l, w),
    x = k === null ? '' : `${k} `;
  if (l.type === 'texte') return k === null || !l.unite ? l.texte : `${l.texte} : ${k} ${l.unite}`;
  if (l.type === 'exercice')
    return `« ${l.nom} »${k === null ? (l.dose ? ` ${l.dose}` : '') : ` ${k} ${l.dose ? `× ${l.dose}` : k > 1 ? 'séries' : 'série'}`}`;
  if (l.type !== 'grimper') return `« ${l.nom} »${k !== null && k > 1 ? ` ${k} fois` : ''}`;
  const voie = l.discipline === 'voie',
    quoi = voie ? 'voie' : 'bloc',
    s = k === null || k > 1 ? 's' : '';
  const incl = l.inclinaison ? `, en ${(INCLINAISONS[/** @type {'dalle'} */ (l.inclinaison)]?.nom ?? '').toLowerCase()}` : '',
    tete = l.assurage === 'tete' ? ', en tête' : '';
  const t =
    l.mode === 'essais'
      ? `${x}essai${s} en ${coteEcrite(l)}${incl}${tete}`
      : l.mode === 'duree'
        ? `${x}min de ${quoi} en ${coteEcrite(l)}${incl}${tete}`
        : `${x}${quoi}${s} en ${coteEcrite(l)}${incl}${tete}`;
  return t.charAt(0).toLocaleUpperCase('fr') + t.slice(1);
}

/** Une ligne en une étape de texte. @param {Ligne} l @param {number} [w] */
export const enEtape = (l, w = 0) => titreLigne(l, w) + (l.type === 'grimper' && l.note ? ` · ${l.note}` : '');

/**
 * Les parties telles qu'elles sont la semaine `w` : un nombre par ligne, les lignes à 0 et les parties vides enlevées.
 * @param {Partie[]} parties
 * @param {number} w
 * @returns {Partie[]}
 */
export const pourSemaine = (parties, w) =>
  parties
    .map(p => ({
      ...p,
      lignes: p.lignes
        .filter(l => nombreDe(l, w) !== 0)
        .map(l => /** @type {Ligne} */ ({ ...l, n: l.n.length ? [/** @type {number} */ (nombreDe(l, w))] : [] }))
    }))
    .filter(p => p.lignes.length);

/** Toutes les lignes, dans l'ordre des étapes. @param {Partie[]} parties */
export const lignesDe = parties => parties.flatMap(p => p.lignes);

/** Les étapes de texte d'une séance en parties. @param {Partie[]} parties @returns {string[]} */
export const enEtapes = parties => lignesDe(parties).map(l => enEtape(l));

/** Minutes de toutes les parties (0 si aucune n'en dit). @param {Partie[]} parties */
export const minutesDe = parties => parties.reduce((t, p) => t + (p.minutes || 0), 0);

/**
 * Lit des parties venues d'un fichier ou du coffre : seuls les champs connus, bornés. Une séance en texte donne [].
 * @param {unknown} x @returns {Partie[]}
 */
export function lireParties(x) {
  const txt = (/** @type {unknown} */ v, m = 160) => String(v ?? '').slice(0, m);
  const cotes = (/** @type {Discipline} */ d) => /** @type {readonly string[]} */ (COMMUNE[d]);
  /** @param {any} l @returns {Ligne|null} */
  const ligne = l => {
    const n = (Array.isArray(l?.n) ? l.n : [])
      .slice(0, 52)
      .map((/** @type {unknown} */ v) => Math.max(0, Math.min(MAX_N, Math.round(Number(v) || 0))));
    if (l?.type === 'grimper') {
      const d = /** @type {Discipline} */ (l.discipline === 'voie' ? 'voie' : 'bloc');
      if (!cotes(d).includes(l.cote)) return null;
      return {
        type: 'grimper',
        mode: MODES.includes(l.mode) ? l.mode : 'reussir',
        discipline: d,
        cote: l.cote,
        jusqua: l.jusqua === 'plus' || cotes(d).includes(l.jusqua) ? l.jusqua : '',
        inclinaison: Object.hasOwn(INCLINAISONS, String(l.inclinaison)) ? l.inclinaison : '',
        assurage: d === 'voie' && l.assurage === 'tete' ? 'tete' : '',
        note: txt(l.note),
        n: n.length ? n : [1]
      };
    }
    if (l?.type === 'exercice') 
      return txt(l.nom, 80)
        ? { type: 'exercice', nom: txt(l.nom, 80), dose: txt(l.dose), n, ...(l.sansSerie && n.length ? { sansSerie: true } : {}) }
        : null;
    if (l?.type === 'routine' || l?.type === 'test') return txt(l.nom, 80) ? { type: l.type, nom: txt(l.nom, 80), n } : null;
    return txt(l?.texte, 200) ? { type: 'texte', texte: txt(l.texte, 200), unite: txt(l.unite, 12), n } : null;
  };
  return (Array.isArray(x) ? x : [])
    .slice(0, MAX_PARTIES)
    .map((/** @type {any} */ p) => ({
      sorte: /** @type {Sorte} */ (SORTES.includes(p?.sorte) ? p.sorte : 'grimpe'),
      minutes: Math.max(0, Math.min(600, Math.round(Number(p?.minutes) || 0))),
      lignes: (Array.isArray(p?.lignes) ? p.lignes : [])
        .slice(0, MAX_LIGNES)
        .map(ligne)
        .filter((/** @type {Ligne|null} */ l) => l !== null)
    }))
    .filter(p => p.lignes.length);
}

/** Les parties d'une séance (prévue ou faite), [] si elle est écrite en texte. @param {Element} e */
export const partiesDe = e => lireParties(lire(e, 'parties', []));

// ---- Compter pendant la séance (W6) ----
/**
 * Une ligne accepte-t-elle ce passage ?
 * @param {Grimper} l
 * @param {Element} p
 * @param {Trouver} trouver
 */
function accepte(l, p, trouver) {
  const c = coteCommune(p, trouver);
  if (!c || c.discipline !== l.discipline) return false;
  const r = rang(l.discipline, c.eq),
    de = rang(l.discipline, l.cote),
    a = l.jusqua === 'plus' ? Infinity : l.jusqua ? Math.max(de, rang(l.discipline, l.jusqua)) : de;
  if (r < 0 || de < 0 || r < de || r > a) return false;
  if (l.inclinaison) {
    const b = trouver(String(lire(p, 'bloc', '')));
    if (!b || String(lire(b, 'inclinaison', '')) !== l.inclinaison) return false;
  }
  return !l.assurage || String(lire(p, 'assurage', '')) === l.assurage;
}

/** L'app sait-elle compter cette ligne ? @param {Ligne} l @returns {l is Grimper} */
export const seCompte = l => l.type === 'grimper' && l.mode !== 'duree' && l.n.length > 0;

/**
 * Où en est chaque ligne : la grimpe se compte avec les passages notés, le reste se coche. Un passage ne sert qu'une ligne :
 * d'abord la plus précise (inclinaison, tête, peu de cotes) qui n'est pas finie, puis, si toutes sont finies, la plus précise.
 * Une ligne « à réussir » compte des blocs ou voies différents ; « des essais » compte tous les essais.
 * @param {Partie[]} parties @param {Element[]} passages ceux de la séance @param {Trouver} trouver
 * @param {{faites?: number[], corrections?: Record<string, number>}} [o] ce qui est coché, et ce que l'athlète a ajouté ou retiré à la main
 * @returns {Array<{ligne: Ligne, compte: boolean, fait: number, prevu: number, ok: boolean}>}
 */
export function avancement(parties, passages, trouver, o = {}) {
  const l = lignesDe(parties),
    fait = l.map(() => 0),
    deja = l.map(() => /** @type {Set<string>} */ (new Set()));
  const etendue = (/** @type {Grimper} */ x) =>
    x.jusqua === 'plus' ? 99 : x.jusqua ? rang(x.discipline, x.jusqua) - rang(x.discipline, x.cote) : 0;
  const ordre = l
    .map((x, i) => ({ x, i }))
    .filter(y => seCompte(y.x))
    .map(y => ({ x: /** @type {Grimper} */ (y.x), i: y.i }))
    .sort(
      (a, b) =>
        Number(Boolean(b.x.inclinaison)) - Number(Boolean(a.x.inclinaison)) ||
        Number(Boolean(b.x.assurage)) - Number(Boolean(a.x.assurage)) ||
        etendue(a.x) - etendue(b.x) ||
        a.i - b.i
    );
  for (const p of passages.filter(q => !estSupprime(q)).sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)))) {
    const ok = String(lire(p, 'resultat', '')) === 'ok',
      bloc = String(lire(p, 'bloc', '')) || p.id;
    const peut = ordre.filter(y => (y.x.mode === 'essais' || (ok && !deja[y.i].has(bloc))) && accepte(y.x, p, trouver));
    const c = peut.find(y => fait[y.i] < y.x.n[0]) ?? peut[0];
    if (c) {
      fait[c.i]++;
      deja[c.i].add(bloc);
    }
  }
  return l.map((ligne, i) => {
    const compte = seCompte(ligne),
      prevu = ligne.n[0] ?? 0,
      k = compte ? Math.max(0, fait[i] + (Number(o.corrections?.[i]) || 0)) : 0,
      coche = Boolean(o.faites?.includes(i));
    return { ligne, compte, fait: k, prevu, ok: compte ? k >= prevu : coche };
  });
}

/**
 * Les étapes faites d'une séance en parties, prêtes à écrire (elles servent aux stats et aux exports).
 * @param {ReturnType<typeof avancement>} a
 */
export const indicesFaits = a => a.map((x, i) => (x.ok ? i : -1)).filter(i => i >= 0);

/**
 * De combien monte le total d'une ligne d'une semaine à l'autre, au plus : pour le repère du tableau (W5). null sous 20 %, ou sans hausse.
 * @param {number[]} n @returns {{semaine: number, pct: number}|null}
 */
export function plusForteHausse(n) {
  /** @type {{semaine: number, pct: number}|null} */
  let m = null;
  for (let i = 1; i < n.length; i++)
    if (n[i - 1] > 0 && n[i] - n[i - 1] >= 2) {
      const pct = Math.round((n[i] / n[i - 1] - 1) * 100);
      if (pct >= 20 && (!m || pct > m.pct)) m = { semaine: i, pct };
    }
  return m;
}

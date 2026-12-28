// La bibliothèque de l'athlète (Gᴿ 1.1, Q244, Q111, Q112) : les fiches de l'app, ses versions, ses
// exercices à soi, et son suivi (À découvrir · Essayé · Réussi · Maîtrisé). Aucun DOM ; rien n'est écrit ici.
//
// Élément « fiche » : {base (id de la fiche de l'app, ou ''), etat ('' · essaye · reussi · maitrise), favori,
// dates (AAAA-MM-JJ où elle a été faite), et les champs de contenu quand l'athlète les a changés}.

import { FICHES, ROUTINES } from './bibliotheque.js';
import { estSupprime, lire } from './modele.js';
import { etapesDe } from './plan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./bibliotheque.js').Fiche} Fiche */
/** @typedef {'decouvrir'|'essaye'|'reussi'|'maitrise'} Etat */
/**
 * @typedef {Fiche & {compter: unknown, amoi: boolean, changee: boolean, etat: Etat, choisi: string, favori: boolean, dates: string[],
 * elements: Element[]}} FicheSuivie
 */

export const ETATS = /** @type {const} */ (['decouvrir', 'essaye', 'reussi', 'maitrise']);

export const FAMILLES = /** @type {const} */ (['technique', 'force', 'methode', 'prevention', 'tests', 'amoi']);

/** Champs de contenu d'une fiche (ceux qu'on peut changer). */
export const CONTENU = /** @type {const} */ ([
  'nom',
  'disciplines',
  'niveau',
  'minutes',
  'depuis',
  'dose',
  'reussi',
  'but',
  'comment',
  'erreurs',
  'facile',
  'difficile',
  'securite',
  'qualites'
]);

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

export const normal = (/** @type {string} */ s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .trim();

const deux = (/** @type {number} */ n) => String(n).padStart(2, '0');

/** @param {number} t */
export const isoJour = t => {
  const d = new Date(t);
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
};

/**
 * Les noms cités par une étape : ce qui est entre « », ou l'étape entière (« 3 × Planche » → Planche).
 * @param {string} etape
 */
export function nomsCites(etape) {
  const cites = [...etape.matchAll(/«\s*([^»]+?)\s*»/g)].map(m => normal(m[1]));
  return cites.length ? cites : [normal(etape.replace(/^\s*\d+\s*[×x]\s*/i, ''))];
}

/**
 * Jours où chaque exercice a été fait en séance (étape cochée qui le cite) : calculé, jamais écrit.
 * @param {Element[]} seances @returns {Map<string, Set<string>>} nom normalisé → jours
 */
export function faitsEnSeance(seances) {
  /** @type {Map<string, Set<string>>} */
  const m = new Map();
  for (const s of vivants(seances)) {
    const etapes = etapesDe(s);
    const jour = isoJour(Number(lire(s, 'debut', 0)));
    for (const i of /** @type {number[]} */ (lire(s, 'etapesFaites', []))) {
      if (!etapes[i]) continue;
      // une routine cochée compte aussi les exercices qu'elle cite (règle de Grimpe)
      const r = routineCitee(etapes[i]);
      for (const n of [...nomsCites(etapes[i]), ...(r ? r.etapes.flatMap(x => [normal(x.nom), ...nomsCites(x.texte)]) : [])])
        m.set(n, (m.get(n) ?? new Set()).add(jour));
    }
  }
  return m;
}

/**
 * Toutes les fiches, avec le suivi de l'athlète.
 * @param {Element[]} elements les éléments « fiche » du carnet @param {Element[]} seances
 * @returns {FicheSuivie[]}
 */
export function mesFiches(elements, seances) {
  const faits = faitsEnSeance(seances);
  /** @type {Map<string, Element[]>} */
  const parBase = new Map();
  for (const e of vivants(elements)) {
    const b = String(lire(e, 'base', ''));
    if (b) parBase.set(b, [...(parBase.get(b) ?? []), e]);
  }
  /** @param {Fiche} f @param {Element[]} els @param {boolean} amoi @returns {FicheSuivie} */
  const suivre = (f, els, amoi) => {
    /** @type {any} */
    const x = { ...f };
    let changee = false;
    for (const e of els)
      for (const k of CONTENU)
        if (e.champs[k] !== undefined && e.champs[k].v !== null) {
          x[k] = e.champs[k].v;
          changee = true;
        }
    const choix = els.filter(e => e.champs.etat).sort((a, b) => b.champs.etat.t - a.champs.etat.t)[0];
    const choisi = choix ? String(lire(choix, 'etat', '')) : '';
    const dates = [
      ...new Set([
        ...els.flatMap(e => /** @type {string[]} */ (lire(e, 'dates', []))),
        ...(faits.get(normal(x.nom)) ?? []),
        ...(faits.get(normal(f.nom)) ?? [])
      ])
    ].sort();
    // 1.9 (PR2) : ce que l'exercice compte, choisi par l'athlète
    const compter = els.filter(e => e.champs.compter).sort((a, b) => b.champs.compter.t - a.champs.compter.t)[0]?.champs.compter.v ?? null;
    return {
      ...x,
      compter,
      amoi,
      changee: changee && !amoi,
      choisi,
      etat: ETATS.includes(/** @type {any} */ (choisi)) ? choisi : dates.length ? 'essaye' : 'decouvrir',
      favori: els.some(e => lire(e, 'favori', false)),
      dates,
      elements: els
    };
  };
  const vide = {
    famille: 'amoi',
    categorie: '',
    disciplines: ['maison'],
    niveau: 1,
    minutes: 10,
    depuis: '',
    dose: '',
    reussi: '',
    but: '',
    comment: '',
    erreurs: '',
    facile: '',
    difficile: '',
    securite: '',
    ensuite: '',
    qualites: [],
    tests: []
  };
  return [
    ...FICHES.map(f => suivre(f, parBase.get(f.id) ?? [], false)),
    ...vivants(elements)
      .filter(e => !lire(e, 'base', ''))
      .map(e => suivre(/** @type {Fiche} */ ({ ...vide, id: e.id, nom: '' }), [e], true))
  ];
}

/**
 * La fiche citée par une étape, ou undefined.
 * @param {string} etape
 * @param {FicheSuivie[]} fiches
 */
export function ficheCitee(etape, fiches) {
  const noms = nomsCites(etape);
  return fiches.find(f => noms.includes(normal(f.nom)));
}

/** La routine citée par une étape. @param {string} etape */
export const routineCitee = etape => {
  const noms = nomsCites(etape);
  return ROUTINES.find(r => noms.includes(normal(r.nom)));
};

/**
 * Combien de jours chaque qualité a été travaillée depuis un instant (jours × fiches).
 * @param {FicheSuivie[]} fiches
 * @param {number} depuis
 * @returns {Record<string, number>}
 */
export function parQualite(fiches, depuis) {
  const min = isoJour(depuis);
  /** @type {Record<string, number>} */
  const n = {};
  for (const f of fiches) {
    const k = f.dates.filter(d => d >= min).length;
    if (k) for (const q of f.qualites) n[q] = (n[q] ?? 0) + k;
  }
  return n;
}

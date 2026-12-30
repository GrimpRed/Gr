// Les activités de l'athlète (Gᴿ 1.4.1, Q410, Q411, Q413, toile page 28) : une seule source pour toute l'app.
// Quatre de base, puis celles à soi. Aucun DOM ; rien n'est écrit ici.
//
// Élément « activite » : {base ('bloc' · 'voie' · 'maison' · 'course', ou '' si elle est à soi), nom, couleur, distance,
// denivele, etapes (vrai · faux), nombre (le nom d'un nombre à soi, ou ''), unite, charge (vrai · faux), masquee,
// 1.5 : rang (la place choisie à la main, Q433), initiale (une ou deux lettres choisies, Q435 ; '' = proposée par l'app)}.
// Une activité de base n'a un élément que si on l'a masquée ou rangée. Une séance, une séance prévue, un cycle et un critère
// nomment leur activité par sa clé : celle de base, ou l'identifiant de l'élément.

import { rangCle, seul } from './memejour.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {(id: string) => Element|undefined} Trouver */

/**
 * @typedef {{cle: string, nom: string, initiale: string, couleur: string, distance: boolean, denivele: boolean, etapes: boolean,
 *  nombre: string, unite: string, charge: boolean, masquee: boolean, amoi: boolean, id: string}} Activite
 */

export const BASE = /** @type {const} */ (['bloc', 'voie', 'maison', 'course']);

/** Les six couleurs des activités à soi (Q413.1) ; leurs valeurs sont dans la feuille de style. */
export const COULEURS_ACT = /** @type {const} */ (['ciel', 'indigo', 'menthe', 'rose', 'citron', 'peche']);

/** Ce que notent les activités de base, en plus de la durée et de l'effort. */
const SANS_NOM = 'Activité';

export const NOTE = /** @type {Record<string, {distance?: boolean, etapes?: boolean}>} */ ({
  bloc: {},
  voie: {},
  maison: { etapes: true },
  course: { distance: true, etapes: true }
});

/** Au plus autant d'activités dans un fichier de programme. */
export const MAX_FICHIER = 20;

export const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

export const estGrimpe = (/** @type {string} */ cle) => cle === 'bloc' || cle === 'voie';

/** Pour comparer deux noms : sans accents ni majuscules. @param {string} s */
export const nomNormal = s =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const couleurValide = (/** @type {unknown} */ c) => (COULEURS_ACT.includes(/** @type {any} */ (c)) ? String(c) : COULEURS_ACT[0]);

/**
 * Le réglage d'une activité de base (le plus ancien gagne en cas de double).
 * @param {Element[]} elements
 * @param {string} base
 */
export const reglageDe = (elements, base) =>
  vivants(elements)
    .filter(e => lire(e, 'base', '') === base)
    .sort((a, b) => a.id.localeCompare(b.id))[0];

/** Une initiale telle qu'elle s'affiche : deux lettres au plus, la première en majuscule. @param {string} s */
export const formeInitiale = s => {
  const l = [...s.replace(/[^\p{L}\p{N}]/gu, '')].slice(0, 2);
  return l.length ? l[0].toUpperCase() + (l[1] ?? '').toLowerCase() : '';
};

/**
 * L'initiale proposée par l'app (Q435), toujours libre : la première lettre, sinon les deux premières, sinon celles de deux
 * mots, sinon la première suivie d'une autre lettre du nom, sinon d'un chiffre.
 * @param {string} nom @param {Set<string>} prises
 */
export function initialeLibre(nom, prises) {
  const mots = nom
      .split(/\s+/)
      .map(m => m.replace(/[^\p{L}\p{N}]/gu, ''))
      .filter(Boolean),
    lettres = [...mots.join('')],
    une = lettres[0] ?? '?';
  const essais = [
    une,
    une + (lettres[1] ?? ''),
    ...mots.slice(1).map(m => une + m[0]),
    ...lettres.slice(2).map(l => une + l),
    ...Array.from({ length: 8 }, (_, i) => une + (i + 2))
  ].map(x => formeInitiale(x) || '?');
  return essais.find(x => !prises.has(x)) ?? essais[0];
}

/**
 * Où une activité à soi sert encore : tant qu'une séance l'utilise, elle se masque mais ne se supprime pas (Q413.4) ;
 * pareil si le plan, un modèle ou un objectif la nomme, pour ne laisser aucun trou.
 * @param {string} cle @param {{seances: Element[], prevues: Element[], cycles: Element[], modeles: Element[], objectifs: Element[]}} x
 */
export function usages(cle, x) {
  const n = (/** @type {Element[]} */ l) => vivants(l).filter(e => lire(e, 'activite', '') === cle).length;
  const jours = (/** @type {Element[]} */ l) =>
    vivants(l).filter(e =>
      Object.values(/** @type {Record<string, string[]>} */ (lire(e, 'jours', {}))).some(
        j => Array.isArray(j) && j.some(a => seul(a) === cle)
      )
    ).length;
  const criteres = vivants(x.objectifs).filter(o =>
    /** @type {any[]} */ (lire(o, 'criteres', [])).some(c => c?.type === 'regularite' && c.activite === cle)
  ).length;
  const seances = n(x.seances);
  return { seances, ailleurs: n(x.prevues) + jours(x.cycles) + jours(x.modeles) + criteres };
}

/**
 * Peut-on changer l'activité de cette séance (Q411) ? Oui si elle est finie, et ni une journée tests ni une compétition, qui ont
 * leurs propres données. @param {Element} s
 */
export const changeable = s => Boolean(lire(s, 'fin', 0)) && !['tests', 'competition'].includes(String(lire(s, 'activite', '')));

/**
 * 1.14 (B49) : les activités qui vont avec les passages notés ; [] : aucun passage, donc toutes.
 * @param {Element[]} passages @param {(id: string) => Element|undefined} trouver
 */
export const activitesDesPassages = (passages, trouver) => [
  ...new Set(
    passages.map(p => {
      const b = trouver(String(lire(p, 'bloc', '')));
      return String(b ? lire(b, 'discipline', 'bloc') : lire(p, 'discipline', 'bloc'));
    })
  )
];

// ---- Dans un fichier de programme (Q413.5) : seulement le nom et la couleur ----
/**
 * Remplace la clé des activités à soi par un repère du fichier (« a1 », « a2 »…), et donne leur nom et leur couleur.
 * @template {{jours: Record<string, string[]>, seances: Record<string, any>, exceptions: Record<string, any>}} M
 * @param {M} m @param {Trouver} trouver
 * @returns {{modele: M, activites: Record<string, {nom: string, couleur: string}>}}
 */
export function versFichier(m, trouver) {
  /** @type {Record<string, {nom: string, couleur: string}>} */
  const liste = {};
  /** @type {Map<string, string>} */
  const reperes = new Map();
  for (const cle of new Set(Object.values(m.jours).flat().map(seul))) {
    if (BASE.includes(/** @type {any} */ (cle)) || reperes.size >= MAX_FICHIER) continue;
    const e = trouver(cle);
    if (e?.type !== 'activite') continue;
    const r = `a${reperes.size + 1}`;
    reperes.set(cle, r);
    liste[r] = { nom: String(lire(e, 'nom', '')) || SANS_NOM, couleur: couleurValide(lire(e, 'couleur', '')) };
  }
  return { modele: traduire(m, c => reperes.get(c) ?? (BASE.includes(/** @type {any} */ (c)) ? c : '')), activites: liste };
}

/**
 * Change la clé des activités d'un modèle (jours, séances, exceptions, moments) ; '' retire l'activité. « bloc#2 » garde son rang.
 * @template {{jours: Record<string, string[]>, seances: Record<string, any>, exceptions: Record<string, any>}} M
 * @param {M} m @param {(cle: string) => string} activite @returns {M}
 */
export function traduire(m, activite) {
  const f = (/** @type {string} */ cle) => {
    const a = activite(seul(cle));
    return a && rangCle(cle) > 1 ? `${a}#${rangCle(cle)}` : a;
  };
  const cles = (/** @type {Record<string, any>} */ o) =>
    Object.fromEntries(
      Object.entries(o).flatMap(([k, g]) => {
        const i = k.lastIndexOf('|'),
          a = f(k.slice(i + 1));
        return a ? [[`${k.slice(0, i)}|${a}`, g]] : [];
      })
    );
  const { absentes, moments } = /** @type {any} */ (m); // 1.9 (PR19), 1.12
  return {
    ...m,
    ...(Array.isArray(absentes)
      ? {
          absentes: absentes.flatMap((/** @type {string} */ k) => {
            const i = k.lastIndexOf('|'),
              a = f(k.slice(i + 1));
            return a ? [`${k.slice(0, i)}|${a}`] : [];
          })
        }
      : {}),
    ...(moments ? { moments: cles(moments) } : {}),
    jours: Object.fromEntries(Object.entries(m.jours).map(([j, l]) => [j, [...new Set(l.map(f).filter(Boolean))]])),
    seances: cles(m.seances),
    exceptions: cles(m.exceptions)
  };
}

/**
 * Les activités d'un fichier reçu, bornées : repère « a1 » à « a20 », nom court, couleur connue.
 * @param {unknown} x
 * @returns {Record<string, {nom: string, couleur: string}>}
 */
export function lireActivites(x) {
  /** @type {Record<string, {nom: string, couleur: string}>} */
  const out = {};
  if (!x || typeof x !== 'object') return out;
  for (let i = 1; i <= MAX_FICHIER; i++) {
    const k = `a${i}`,
      a = Object.hasOwn(x, k) ? /** @type {any} */ (x)[k] : null;
    const nom = typeof a?.nom === 'string' ? a.nom.trim().slice(0, 30) : '';
    if (nom) out[k] = { nom, couleur: couleurValide(a.couleur) };
  }
  return out;
}

/**
 * À la réception d'un programme : chaque activité du fichier rejoint celle qui porte déjà ce nom, sinon elle est à créer.
 * @param {Record<string, {nom: string, couleur: string}>} recues @param {Activite[]} miennes
 * @returns {{connues: Record<string, string>, nouvelles: Array<{repere: string, nom: string, couleur: string}>}}
 */
export function rapprocher(recues, miennes) {
  /** @type {Record<string, string>} */
  const connues = {};
  /** @type {Array<{repere: string, nom: string, couleur: string}>} */
  const nouvelles = [];
  for (const [repere, a] of Object.entries(recues)) {
    const deja = miennes.find(m => nomNormal(m.nom) === nomNormal(a.nom));
    if (deja) connues[repere] = deja.cle;
    else nouvelles.push({ repere, ...a });
  }
  return { connues, nouvelles };
}

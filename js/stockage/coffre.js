// Le coffre : crée, ouvre et ferme la clé principale, puis lit et écrit les
// éléments chiffrés. La clé principale ne vit qu'en mémoire, le temps de la
// session ; sur le disque, il n'y a que ses enveloppes.

import { fusionnerElement } from '../noyau/fusion.js';
import { aEcrire, aLire } from '../noyau/jours.js';
import { anneeDe } from '../noyau/modele.js';
import { estElement } from '../noyau/sauvegarde.js';
import * as B from './base.js';
import * as C from './crypto.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {'faceid'|'code'|'sans'} ModeOuverture */

/**
 * @typedef {Object} Enveloppes
 * @property {{sel: Uint8Array<ArrayBuffer>, iterations: number, iv: Uint8Array<ArrayBuffer>, ct: Uint8Array<ArrayBuffer>}} [code]
 * @property {{credId: Uint8Array<ArrayBuffer>, selPrf: Uint8Array<ArrayBuffer>, sel: Uint8Array<ArrayBuffer>, iv:
 * Uint8Array<ArrayBuffer>, ct: Uint8Array<ArrayBuffer>}} [prf]
 * @property {{cle: CryptoKey, iv: Uint8Array<ArrayBuffer>, ct: Uint8Array<ArrayBuffer>}} [sans]
 */

/**
 * @typedef {Object} MetaCoffre
 * @property {number} format
 * @property {ModeOuverture} mode
 * @property {Enveloppes} enveloppes
 */

/** @type {CryptoKey|null} */
let cle = null;

/** @type {Map<string, Element>} */
const elements = new Map();

/** Années déjà déchiffrées (0 = ce qui ne date pas). @type {Set<number>} */
const ouvertes = new Set();

let toutOuvert = false;

/**
 * 1.7.2 (AC9) : ce qui ne se déchiffre plus, mis de côté. Rien n'est effacé : le reste du carnet s'ouvre quand même.
 * @type {Set<string>}
 */
const abimes = new Set();

export const illisibles = () => abimes.size;

/** Change à chaque lecture ou écriture : ce qui est calculé une fois (moments forts, résumés) sait s'il est encore juste. */
let rev = 0;

export const revision = () => rev;

export function estOuvert() {
  return cle !== null;
}

/** @returns {Promise<MetaCoffre|undefined>} */
export async function meta() {
  return B.lireMeta('coffre');
}

/** @returns {Promise<'neuf'|'ferme'>} */
export async function etat() {
  return (await meta()) ? 'ferme' : 'neuf';
}

/**
 * Crée le coffre au premier lancement.
 * @param {{mode: ModeOuverture, code?: string, prf?: {credId: Uint8Array<ArrayBuffer>, selPrf: Uint8Array<ArrayBuffer>, sortie:
 * ArrayBuffer}, iterations?: number}} o
 */
export async function creer(o) {
  const brute = C.nouvelleClePrincipale();
  /** @type {Enveloppes} */
  const env = {};
  if (o.mode === 'sans') {
    const k = await C.cleAppareil();
    env.sans = { cle: k, ...(await C.chiffrerOctets(k, brute)) };
  } else {
    if (!o.code) throw new Error('code manquant');
    const sel = C.aleatoire(16);
    const iterations = o.iterations ?? C.ITERATIONS_PBKDF2;
    env.code = { sel, iterations, ...(await C.chiffrerOctets(await C.cleDepuisCode(o.code, sel, iterations), brute)) };
    if (o.mode === 'faceid') {
      if (!o.prf) throw new Error('passkey manquante');
      const sel2 = C.aleatoire(16);
      env.prf = {
        credId: o.prf.credId,
        selPrf: o.prf.selPrf,
        sel: sel2,
        ...(await C.chiffrerOctets(await C.cleDepuisPrf(o.prf.sortie, sel2), brute))
      };
    }
  }
  await B.ecrireMeta('coffre', /** @type {MetaCoffre} */ ({ format: 1, mode: o.mode, enveloppes: env }));
  cle = await C.importerClePrincipale(brute);
  brute.fill(0);
  elements.clear();
  fuseau = fuseauIci();
}

/**
 * @param {CryptoKey} k
 * @param {{iv: Uint8Array<ArrayBuffer>, ct: Uint8Array<ArrayBuffer>}} e
 */
async function ouvrirAvec(k, e) {
  const brute = await C.dechiffrerOctets(k, e).catch(() => null); // le mauvais code, la mauvaise passkey
  if (!brute) return false;
  cle = await C.importerClePrincipale(brute);
  brute.fill(0);
  // 1.7.2 (AC10) : à partir d'ici, une erreur vient de la base, plus du code ; elle se dit, le coffre reste fermé
  try {
    await charger();
  } catch (x) {
    fermer();
    throw x;
  }
  return true;
}

/**
 * Ouvre avec le code. Renvoie false si le code est faux ; lève une erreur si la base ne répond pas.
 * @param {string} code
 */
export async function ouvrirCode(code) {
  const m = await meta();
  const e = m?.enveloppes.code;
  if (!e) return false;
  return ouvrirAvec(await C.cleDepuisCode(code, e.sel, e.iterations), e);
}

/**
 * Ouvre avec la sortie PRF de la passkey.
 * @param {ArrayBuffer} sortie
 */
export async function ouvrirPrf(sortie) {
  const e = (await meta())?.enveloppes.prf;
  if (!e) return false;
  return ouvrirAvec(await C.cleDepuisPrf(sortie, e.sel), e);
}

/** Ouvre sans code. */
export async function ouvrirSans() {
  const e = (await meta())?.enveloppes.sans;
  if (!e) return false;
  return ouvrirAvec(e.cle, e);
}

/**
 * Clé principale en octets, retrouvée avec le code (pour changer d'enveloppe).
 * @param {string} code
 * @returns {Promise<Uint8Array<ArrayBuffer>|null>}
 */
async function bruteParCode(code) {
  const e = (await meta())?.enveloppes.code;
  if (!e) return null;
  try {
    return new Uint8Array(await C.dechiffrerOctets(await C.cleDepuisCode(code, e.sel, e.iterations), e));
  } catch {
    return null;
  }
}

/**
 * Change le code (R14) : seule l'enveloppe du code change ; Face ID et les
 * sauvegardes (clé de secours) ne bougent pas. Renvoie false si l'ancien code est faux.
 * @param {string} ancien @param {string} nouveau @param {number} [iterations]
 */
export async function changerCode(ancien, nouveau, iterations = C.ITERATIONS_PBKDF2) {
  const m = await meta();
  const brute = await bruteParCode(ancien);
  if (!m || !brute) return false;
  const sel = C.aleatoire(16);
  m.enveloppes.code = { sel, iterations, ...(await C.chiffrerOctets(await C.cleDepuisCode(nouveau, sel, iterations), brute)) };
  brute.fill(0);
  await B.ecrireMeta('coffre', m);
  return true;
}

/**
 * B25 (1.0.3) : un coffre « sans code » reçoit un code. La clé principale est enveloppée par le code,
 * puis l'enveloppe qui s'ouvrait seule disparaît : les deux dans la même écriture. Les données, la clé
 * de secours et les sauvegardes ne bougent pas. Renvoie false si le coffre a déjà un code.
 * @param {string} code @param {number} [iterations]
 */
export async function mettreCode(code, iterations = C.ITERATIONS_PBKDF2) {
  const m = await meta();
  const e = m?.enveloppes.sans;
  if (!m || m.mode !== 'sans' || !e || !code) return false;
  const brute = new Uint8Array(await C.dechiffrerOctets(e.cle, e));
  const sel = C.aleatoire(16);
  const enveloppe = { sel, iterations, ...(await C.chiffrerOctets(await C.cleDepuisCode(code, sel, iterations), brute)) };
  brute.fill(0);
  await B.ecrireMeta('coffre', /** @type {MetaCoffre} */ ({ ...m, mode: 'code', enveloppes: { code: enveloppe } }));
  return true;
}

/**
 * Q336 (1.2) : revenir à « Sans code », avec le code actuel. La clé principale est enveloppée par une clé
 * gardée sur l'appareil ; les enveloppes du code et de Face ID disparaissent dans la même écriture. Les
 * données, la clé de secours et les sauvegardes ne bougent pas. Renvoie false si le code est faux.
 * @param {string} code
 */
export async function retirerCode(code) {
  const m = await meta();
  const brute = await bruteParCode(code);
  if (!m || !brute) return false;
  const k = await C.cleAppareil();
  const sans = { cle: k, ...(await C.chiffrerOctets(k, brute)) };
  brute.fill(0);
  await B.ecrireMeta('coffre', /** @type {MetaCoffre} */ ({ ...m, mode: 'sans', enveloppes: { sans } }));
  return true;
}

/**
 * Ajoute Face ID à un coffre ouvert par code (R18). Renvoie false si le code est faux.
 * @param {string} code
 * @param {{credId: Uint8Array<ArrayBuffer>, selPrf: Uint8Array<ArrayBuffer>, sortie: ArrayBuffer}} prf
 */
export async function ajouterFaceId(code, prf) {
  const m = await meta();
  const brute = await bruteParCode(code);
  if (!m || !brute) return false;
  const sel = C.aleatoire(16);
  m.enveloppes.prf = {
    credId: prf.credId,
    selPrf: prf.selPrf,
    sel,
    ...(await C.chiffrerOctets(await C.cleDepuisPrf(prf.sortie, sel), brute))
  };
  m.mode = 'faceid';
  brute.fill(0);
  await B.ecrireMeta('coffre', m);
  return true;
}

/** Retire Face ID : on n'ouvre plus qu'avec le code. */
export async function retirerFaceId() {
  const m = await meta();
  if (!m) return;
  delete m.enveloppes.prf;
  if (m.mode === 'faceid') m.mode = 'code';
  await B.ecrireMeta('coffre', m);
}

/** Ferme : oublie la clé et les données déchiffrées. */
export function fermer() {
  cle = null;
  brouillons = {};
  rev++;
  elements.clear();
  ouvertes.clear();
  toutOuvert = false;
  abimes.clear();
}

/**
 * Q246 : à l'ouverture, seulement ce qui ne date pas (profil, lieux, plans), l'année en cours, la précédente
 * (1.7.1 : toujours, pour les calculs sur les 12 derniers mois) et la suivante (séances prévues, 0.2).
 * Les autres années se déchiffrent à la demande.
 */
async function charger() {
  if (!cle) throw new Error('coffre fermé');
  elements.clear();
  ouvertes.clear();
  toutOuvert = false;
  abimes.clear();
  fuseau = fuseauIci();
  const d = new Date();
  const a = d.getFullYear();
  // 0.2 : l'année suivante aussi, pour les séances prévues d'un cycle qui passe le 1er janvier
  // (presque vide d'habitude : il n'y a que du prévu)
  // 1.7.1 (AC8) : l'année passée toujours, pour avoir au moins les 12 derniers mois (niveau, charge, reprise)
  for (const n of [0, a - 1, a, a + 1]) await ouvrirAnnee(n);
  await lireBrouillons();
}

/**
 * Déchiffre une année si elle ne l'est pas encore.
 * @param {number} annee
 */
export async function ouvrirAnnee(annee) {
  if (!cle) throw new Error('coffre fermé');
  if (ouvertes.has(annee)) return;
  for (const r of await B.chiffresDe(annee)) {
    if (elements.has(r.id)) continue;
    if (!cle) throw new Error('coffre fermé'); // refermé pendant la lecture
    const el = await C.dechiffrerObjet(cle, r.id, r).catch(() => null);
    if (!estElement(el)) {
      abimes.add(r.id);
      continue;
    }
    elements.set(el.id, aLire(el));
  }
  ouvertes.add(annee);
  rev++;
}

/** Déchiffre toutes les années (sauvegarde, export, restauration). */
export async function toutOuvrir() {
  for (const a of await B.annees()) await ouvrirAnnee(a);
  toutOuvert = true;
}

/** 1.1 : toutes les années sont-elles déchiffrées ? (Moi, Capacités et Santé regardent toute la carrière) */
export const estToutOuvert = () => toutOuvert;

/** @param {number} annee */
export function anneeOuverte(annee) {
  return ouvertes.has(annee);
}

/**
 * Enregistre (ou remplace) un élément.
 * @param {Element} el
 */
export async function enregistrer(el) {
  if (!cle) throw new Error('coffre fermé');
  if (lot) {
    if (!lot.avant.has(el.id)) lot.avant.set(el.id, elements.get(el.id));
    lot.els.add(el.id);
  } else await B.ecrireLot([await chiffrer(cle, el)]);
  poser(el);
}

/** @param {CryptoKey} k @param {Element} el @returns {Promise<import('./base.js').Chiffre>} */
const chiffrer = async (k, el) => ({ id: el.id, annee: anneeDe(el), ...(await C.chiffrerObjet(k, el.id, aEcrire(el))) });

/** @param {Element} el */
function poser(el) {
  elements.set(el.id, el);
  abimes.delete(el.id);
  rev++;
}

/**
 * 1.7.2 (AC11) : ce qui s'écrit pendant `f` est gardé en une seule fois, à la fin : tout, ou rien. Si l'écriture échoue, ou si
 * l'app est fermée au milieu, le carnet reste comme avant. `f` ne doit rien demander à l'athlète.
 * @type {{els: Set<string>, avant: Map<string, Element|undefined>, metas: Map<string, unknown>}|null}
 */
let lot = null;

/** @template T @param {() => Promise<T>} f @returns {Promise<T>} */
export async function enUneFois(f) {
  if (lot) return f(); // déjà dans un lot : il s'écrit avec lui
  if (!cle) throw new Error('coffre fermé');
  const k = cle,
    l = (lot = { els: new Set(), avant: new Map(), metas: new Map() });
  try {
    const r = await f();
    lot = null;
    if (l.els.size || l.metas.size) {
      const prets = [];
      for (const id of l.els) {
        const el = elements.get(id);
        if (el) prets.push(await chiffrer(k, el));
      }
      if (prets.length < l.els.size) throw new Error('coffre fermé');
      await B.ecrireLot(prets, [...l.metas]);
    }
    return r;
  } catch (e) {
    lot = null;
    if (cle === k)
      for (const [id, el] of l.avant)
        if (el) elements.set(id, el);
        else elements.delete(id);
    rev++;
    throw e;
  }
}

/**
 * Un réglage qui va avec ce qu'on écrit (le carnet d'une sauvegarde).
 * @param {string} nom
 * @param {unknown} valeur
 */
export async function ecrireMetaAvec(nom, valeur) {
  if (lot) lot.metas.set(nom, valeur);
  else await B.ecrireMeta(nom, valeur);
}

/** 1.7.2 (AC5) : le fuseau du téléphone quand les jours ont été lus. */
const fuseauIci = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

let fuseau = '';

/**
 * Le téléphone a changé de fuseau pendant que l'app était ouverte : les jours se relisent ici.
 * @returns {boolean} quelque chose a changé
 */
export function suivreFuseau() {
  const f = fuseauIci();
  if (!cle || f === fuseau) return false;
  fuseau = f;
  for (const [id, el] of elements) elements.set(id, aLire(el));
  rev++;
  return true;
}

/**
 * Éléments d'un type, sans les supprimés.
 * @param {string} type
 * @returns {Element[]}
 */
export function liste(type) {
  return [...elements.values()].filter(e => e.type === type && e.champs.supprime?.v !== true);
}

/** @param {string} id */
export function trouver(id) {
  return elements.get(id);
}

/** Efface tout : coffre, clé, données. */
export async function toutEffacer() {
  fermer();
  await B.effacerTout();
}

/** Tous les éléments déchiffrés, suppressions comprises (appeler toutOuvrir() avant une sauvegarde ou un export). */
export function tous() {
  return [...elements.values()];
}

/**
 * Ajoute des éléments reçus (sauvegarde, plus tard un échange) par fusion
 * champ par champ (D3, Q16) : rien n'est effacé.
 * @param {Element[]} recus
 * @returns {Promise<number>} nombre d'éléments écrits
 */
export async function importer(recus) {
  await toutOuvrir(); // la fusion a besoin de la version déjà gardée, quelle que soit son année
  return enUneFois(async () => {
    // 1.7.2 (AC11) : interrompu, l'import ne laisse rien à moitié
    let n = 0;
    for (const recu of recus) {
      const e = aLire(recu),
        deja = elements.get(e.id),
        f = deja ? fusionnerElement(deja, e) : e;
      if (deja && JSON.stringify(f) === JSON.stringify(deja)) continue;
      await enregistrer(f);
      n++;
    }
    return n;
  });
}

/**
 * 1.3 (Q246) : les résumés des années, gardés chiffrés pour que la Carrière s'affiche avant que toutes les années
 * soient déchiffrées. Ce n'est qu'un brouillon : ils sont recalculés dès que tout est ouvert, et ne vont ni dans la
 * sauvegarde ni dans l'export.
 * @param {unknown} resumes
 */
export async function garderResumes(resumes) {
  if (!cle) return;
  await B.ecrireMeta('resumes', await C.chiffrerObjet(cle, 'meta:resumes', resumes));
}

/**
 * 1.5.3 (R37) : les cycles commencés dans l'assistant et pas encore enregistrés, chiffrés comme le reste. Ils survivent au
 * verrouillage ; ni dans la sauvegarde, ni dans l'export : ce n'est pas encore du plan. Clé : l'id du cycle modifié, '' pour un nouveau.
 * @type {Record<string, any>}
 */
let brouillons = {};

export const lesBrouillons = () => Object.fromEntries(Object.entries(brouillons).filter(([k]) => !k.startsWith(BILAN)));

/** 1.7.1 (AC3) : un bilan pas encore enregistré se garde au même endroit, à part des cycles. */
const BILAN = 'bilan:';

/** @param {string} id la séance @returns {any} */
export const brouillonBilan = id => brouillons[BILAN + id];

/** @param {string} id la séance @param {unknown} valeur null : l'oublier */
export const garderBilan = (id, valeur) => (valeur || brouillons[BILAN + id] ? garderBrouillon(BILAN + id, valeur) : Promise.resolve());

/** Une écriture après l'autre : la dernière l'emporte. */
let ecriture = Promise.resolve();

/** @param {string} id @param {unknown} valeur null : l'oublier */
export function garderBrouillon(id, valeur) {
  if (!cle) return Promise.resolve();
  const k = cle,
    { [id]: _, ...reste } = brouillons;
  brouillons = valeur ? { ...reste, [id]: structuredClone(valeur) } : reste;
  const tous = brouillons;
  ecriture = ecriture
    .then(async () => {
      await B.ecrireMeta('brouillons', await C.chiffrerObjet(k, 'meta:brouillons', tous));
    })
    .catch(() => {});
  return ecriture;
}

async function lireBrouillons() {
  try {
    const m = await B.lireMeta('brouillons');
    brouillons = m && cle ? (/** @type {any} */ (await C.dechiffrerObjet(cle, 'meta:brouillons', m)) ?? {}) : {};
  } catch {
    brouillons = {};
  }
}

/** @returns {Promise<any>} */
export async function lireResumes() {
  if (!cle) return null;
  try {
    const m = await B.lireMeta('resumes');
    return m && cle ? await C.dechiffrerObjet(cle, 'meta:resumes', m) : null;
  } catch {
    return null;
  }
}

/**
 * @typedef {{iv: Uint8Array<ArrayBuffer>, ct: Uint8Array<ArrayBuffer>, cree: number, verifiee: number}} MetaSecours
 */

// Secret gardé sur le téléphone, chiffré par la clé principale (clé de secours, Q15).
/** @returns {Promise<MetaSecours|undefined>} */
export async function metaSecours() {
  return B.lireMeta('secours');
}

/**
 * Garde l'entropie de la clé de secours (16 octets), chiffrée.
 * @param {Uint8Array<ArrayBuffer>} entropie
 * @param {{verifiee?: number}} [o]
 */
export async function garderSecours(entropie, o = {}) {
  if (!cle) throw new Error('coffre fermé');
  const c = await C.chiffrerOctets(cle, entropie, new TextEncoder().encode('meta:secours'));
  await B.ecrireMeta('secours', /** @type {MetaSecours} */ ({ ...c, cree: Date.now(), verifiee: o.verifiee ?? 0 }));
}

/** Marque la clé de secours comme vérifiée (3 mots retapés). */
export async function secoursVerifiee() {
  const m = await metaSecours();
  if (m) await B.ecrireMeta('secours', { ...m, verifiee: Date.now() });
}

/** @returns {Promise<Uint8Array<ArrayBuffer>|null>} */
export async function lireSecours() {
  if (!cle) throw new Error('coffre fermé');
  const m = await metaSecours();
  if (!m) return null;
  return C.dechiffrerOctets(cle, m, new TextEncoder().encode('meta:secours'));
}

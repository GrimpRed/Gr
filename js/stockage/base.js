// IndexedDB : deux magasins. « meta » garde l'enveloppe de la clé (jamais la clé
// en clair) ; « elements » garde chaque élément chiffré à part : {id, annee, iv, ct}.
// L'année est en clair (Q246) : on ouvre l'année en cours sans déchiffrer les autres.
// Elle ne dit rien du contenu, seulement combien d'éléments il y a par année.

const NOM = 'gr';
const VERSION = 1;

/** @type {Promise<IDBDatabase>|null} */
let ouverture = null;

/** @returns {Promise<IDBDatabase>} */
export function base() {
  if (!ouverture) {
    ouverture = new Promise((ok, ko) => {
      const r = indexedDB.open(NOM, VERSION);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('elements')) db.createObjectStore('elements', { keyPath: 'id' }).createIndex('annee', 'annee');
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
  }
  return ouverture;
}

/**
 * @template T
 * @param {IDBRequest<T>} r
 * @returns {Promise<T>}
 */
function attendre(r) {
  return new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
}

/**
 * @param {'meta'|'elements'} magasin
 * @param {IDBTransactionMode} mode
 */
async function magasinDe(magasin, mode) {
  return (await base()).transaction(magasin, mode).objectStore(magasin);
}

/** @param {string} cle */
export async function lireMeta(cle) {
  return attendre((await magasinDe('meta', 'readonly')).get(cle));
}

/** @param {string} cle @param {unknown} valeur */
export async function ecrireMeta(cle, valeur) {
  await attendre((await magasinDe('meta', 'readwrite')).put(valeur, cle));
}

/** @typedef {{id: string, annee: number, iv: Uint8Array<ArrayBuffer>, ct: Uint8Array<ArrayBuffer>}} Chiffre */

/** @returns {Promise<Chiffre[]>} */
export async function tousLesChiffres() {
  return attendre((await magasinDe('elements', 'readonly')).getAll());
}

/** Les éléments chiffrés d'une année (0 = ce qui ne date pas). @param {number} annee @returns {Promise<Chiffre[]>} */
export async function chiffresDe(annee) {
  return attendre((await magasinDe('elements', 'readonly')).index('annee').getAll(annee));
}

/** Les années présentes dans la base, sans rien déchiffrer. @returns {Promise<number[]>} */
export async function annees() {
  const r = /** @type {Set<number>} */ (new Set());
  const curseur = (await magasinDe('elements', 'readonly')).index('annee').openKeyCursor(null, 'nextunique');
  await new Promise((ok, ko) => {
    curseur.onsuccess = () => { const c = curseur.result; if (!c) { ok(undefined); return; } r.add(Number(c.key)); c.continue(); };
    curseur.onerror = () => ko(curseur.error);
  });
  return [...r].sort((a, b) => a - b);
}

/** @param {Chiffre} enreg */
export async function ecrireChiffre(enreg) {
  await attendre((await magasinDe('elements', 'readwrite')).put(enreg));
}

/** Efface des éléments chiffrés (carnet retiré du téléphone du coach, v0.6). @param {string[]} ids */
export async function effacerElements(ids) {
  const m = await magasinDe('elements', 'readwrite');
  await Promise.all(ids.map(id => attendre(m.delete(id))));
}

/** Efface toute la base (Réglages · Effacer toutes mes données). */
export async function effacerTout() {
  const db = await base();
  db.close();
  ouverture = null;
  await new Promise((ok, ko) => {
    const r = indexedDB.deleteDatabase(NOM);
    r.onsuccess = () => ok(undefined);
    r.onerror = () => ko(r.error);
    r.onblocked = () => ok(undefined);
  });
}

/** Demande au navigateur de ne pas effacer les données (D5). */
export async function demanderPersistance() {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : false; } catch { return false; }
}

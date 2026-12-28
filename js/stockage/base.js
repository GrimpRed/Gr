// IndexedDB : deux magasins. « meta » garde l'enveloppe de la clé (jamais la clé
// en clair) ; « elements » garde chaque élément chiffré à part : {id, annee, iv, ct}.
// L'année est en clair (Q246) : on ouvre l'année en cours sans déchiffrer les autres.
// Elle ne dit rien du contenu, seulement combien d'éléments il y a par année.
//
// 1.7.2 (AC10, AC11) : l'iPhone coupe parfois la connexion à la base quand l'app a dormi ; on se reconnecte une fois, seul.
// Une écriture n'est annoncée faite que quand la base l'a vraiment gardée, et un lot s'écrit en entier ou pas du tout.

/** @typedef {{id: string, annee: number, iv: Uint8Array<ArrayBuffer>, ct: Uint8Array<ArrayBuffer>}} Chiffre */

const NOM = 'gr';

const VERSION = 1;

/** Sans réponse de la base au bout de ce temps, on le dit au lieu d'attendre sans fin. */
const DELAI_MS = 10_000;

/** @type {Promise<IDBDatabase>|null} */
let ouverture = null;

/** La prochaine lecture rouvre la base. */
function oublier() {
  const o = ouverture;
  ouverture = null;
  o?.then(db => db.close()).catch(() => {});
}

/** @returns {Promise<IDBDatabase>} */
export function base() {
  if (!ouverture) {
    /** @type {Promise<IDBDatabase>} */
    const o = new Promise((ok, ko) => {
      const attente = setTimeout(() => ko(new DOMException('la base ne répond pas', 'TimeoutError')), DELAI_MS);
      const fini = (/** @type {() => void} */ f) => {
        clearTimeout(attente);
        f();
      };
      const r = indexedDB.open(NOM, VERSION);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('elements')) db.createObjectStore('elements', { keyPath: 'id' }).createIndex('annee', 'annee');
      };
      r.onsuccess = () =>
        fini(() => {
          const db = r.result;
          db.onclose = () => {
            if (ouverture === o) ouverture = null;
          };
          db.onversionchange = () => {
            if (ouverture === o) ouverture = null;
            db.close();
          };
          ok(db);
        });
      r.onerror = () => fini(() => ko(r.error));
    });
    ouverture = o;
    o.catch(() => {
      if (ouverture === o) ouverture = null;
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
  return new Promise((ok, ko) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

/** Les erreurs d'une connexion perdue : la même demande peut se refaire sur une connexion neuve. */
const PERDUE = new Set(['InvalidStateError', 'UnknownError', 'AbortError', 'TransactionInactiveError']);

/**
 * Une transaction : tout ce que fait `f` est gardé ensemble, ou rien.
 * @template T
 * @param {Array<'meta'|'elements'>} magasins
 * @param {IDBTransactionMode} mode
 * @param {(m: (nom: 'meta'|'elements') => IDBObjectStore) => Promise<T>} f
 * @returns {Promise<T>}
 */
async function transaction(magasins, mode, f) {
  for (let essai = 0; ; essai++) {
    /** @type {IDBTransaction|undefined} */
    let t;
    try {
      t = (await base()).transaction(magasins, mode);
      const x = t,
        gardee = new Promise((ok, ko) => {
          x.oncomplete = () => ok(undefined);
          x.onabort = () => ko(x.error ?? new DOMException('écriture annulée', 'AbortError'));
        });
      gardee.catch(() => {});
      const r = await f(nom => x.objectStore(nom));
      if (mode === 'readwrite') await gardee;
      return r;
    } catch (e) {
      try {
        t?.abort();
      } catch {
        /* déjà finie */
      }
      if (essai || !PERDUE.has(/** @type {any} */ (e)?.name)) throw e;
      oublier();
    }
  }
}

/** @param {string} cle */
export const lireMeta = cle => /** @type {Promise<any>} */ (transaction(['meta'], 'readonly', m => attendre(m('meta').get(cle))));

/** @param {string} cle @param {unknown} valeur */
export async function ecrireMeta(cle, valeur) {
  await transaction(['meta'], 'readwrite', m => attendre(m('meta').put(valeur, cle)));
}

/**
 * Les éléments chiffrés d'une année (0 = ce qui ne date pas).
 * @param {number} annee
 * @returns {Promise<Chiffre[]>}
 */
export const chiffresDe = annee => transaction(['elements'], 'readonly', m => attendre(m('elements').index('annee').getAll(annee)));

/** Les années présentes dans la base, sans rien déchiffrer. @returns {Promise<number[]>} */
export const annees = () =>
  transaction(['elements'], 'readonly', async m => {
    const r = /** @type {Set<number>} */ (new Set());
    const curseur = m('elements').index('annee').openKeyCursor(null, 'nextunique');
    await new Promise((ok, ko) => {
      curseur.onsuccess = () => {
        const c = curseur.result;
        if (!c) {
          ok(undefined);
          return;
        }
        r.add(Number(c.key));
        c.continue();
      };
      curseur.onerror = () => ko(curseur.error);
    });
    return [...r].sort((a, b) => a - b);
  });

/**
 * Écrit des éléments chiffrés, et ce qui les accompagne, en une fois : tout est gardé, ou rien (AC11).
 * @param {Chiffre[]} enregs @param {Array<[string, unknown]>} [metas]
 */
export async function ecrireLot(enregs, metas = []) {
  await transaction(metas.length ? ['elements', 'meta'] : ['elements'], 'readwrite', async m => {
    // chaque refus annule la transaction, qui le dit : pas besoin d'attendre les demandes une par une
    const e = m('elements');
    for (const x of enregs) e.put(x);
    for (const [k, v] of metas) m('meta').put(v, k);
  });
}

/** Efface toute la base (Réglages · Effacer toutes mes données). */
export async function effacerTout() {
  try {
    (await base()).close();
  } catch {
    /* elle ne s'ouvre plus : on l'efface quand même */
  }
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
  try {
    return navigator.storage?.persist ? await navigator.storage.persist() : false;
  } catch {
    return false;
  }
}

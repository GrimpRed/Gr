// Mettre l'app à jour (1.15, B52) : le service worker garde l'app hors ligne et prend la nouvelle version en entier, ou pas du tout.
// S'il manque un fichier sur le site, ou s'il est resté à l'ancienne version, l'app le dit et le nomme.

/** @typedef {{version: string, fichiers: string[]}} Incomplete */

/** @type {Incomplete|null} */
let incomplete = null;

/** La dernière mise à jour restée incomplète depuis l'ouverture de l'app, ou null. */
export const majIncomplete = () => incomplete;

/**
 * @param {() => void} prete une nouvelle version est arrivée en entier
 * @param {(x: Incomplete) => void} manque des fichiers ne sont pas arrivés
 */
export function suivreMisesAJour(prete, manque) {
  const sw = navigator.serviceWorker;
  // 1.5.1 (AU10) : quand une nouvelle version a fini d'arriver, l'app le dit ; elle s'ouvre au prochain lancement
  const dejaLa = Boolean(sw.controller);
  sw.addEventListener(
    'controllerchange',
    () => {
      incomplete = null;
      if (dejaLa) prete();
    },
    { once: true }
  );
  sw.addEventListener('message', e => {
    if (e.data?.genre !== 'gr-incomplete' || !Array.isArray(e.data.fichiers) || !e.data.fichiers.length) return;
    incomplete = { version: String(e.data.version), fichiers: e.data.fichiers.map((/** @type {unknown} */ f) => String(f).replace('./', '') || 'index.html') };
    manque(incomplete);
  });
  sw.startMessages();
  sw.register('./sw.js').catch(() => {});
}

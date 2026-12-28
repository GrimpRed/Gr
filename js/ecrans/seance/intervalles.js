// Le minuteur qui tourne : son état, gardé même si on change d'écran, et ses sons.

import { bip, essayerSon } from '../../adaptateurs/son.js';
import { vibrer } from '../../adaptateurs/vibrer.js';
import { changement, etatA, mmss } from '../../noyau/minuteur.js';
import { T } from '../../textes.js';
import { message } from '../commun/dom.js';

/** @typedef {import('../../noyau/minuteur.js').Reglage} Reglage */
/** @typedef {import('../../noyau/minuteur.js').Marche} Marche */
/** @typedef {import('../../noyau/minuteur.js').Etat} Etat */
/** @typedef {import('./minuteur.js').Mode} Mode */

const CLE = 'gr-minuteur';

/**
 * L'état du minuteur, gardé pour la session (il survit à un changement d'écran, pas au verrou).
 * Aucune donnée de santé : des durées seulement.
 * @type {{mode: Mode, inter: Reglage & {son: string, nom: string}, min: number, sonMin: string, nomMin: string, actif:
 * ''|'minuteur'|'intervalles', marche: Marche|null, chrono: Marche|null, dernier: Etat|null}}
 */
export const S = (() => {
  const defaut = {
    mode: /** @type {Mode} */ ('intervalles'),
    inter: { travail: 180, pause: 180, series: 3, son: 'bip', nom: '' },
    min: 60,
    sonMin: 'bip',
    nomMin: '',
    actif: /** @type {''} */ (''),
    marche: null,
    chrono: null,
    dernier: null
  };
  try {
    return { ...defaut, ...JSON.parse(sessionStorage.getItem(CLE) ?? '{}') };
  } catch {
    return defaut;
  }
})();

export const garder = () => {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(S));
  } catch {
    /* rien */
  }
};

/** Le réglage qui tourne (minuteur simple = une série de travail). @returns {Reglage} */
export const reglageActif = () => (S.actif === 'minuteur' ? { travail: S.min, pause: 0, series: 1 } : S.inter);

export const enArret = (/** @type {Marche|null} */ m) => !!m && m.arrets.some(a => !a.fin);

/**
 * Avance le minuteur (appelé chaque seconde par l'écran ouvert : séance ou minuteur) : bip et
 * vibration à chaque changement de phase et à la fin. Renvoie le temps qui reste, ou null.
 * @returns {string|null}
 */
export function ticMinuteur() {
  if (!S.actif || !S.marche) return null;
  const e = etatA(reglageActif(), S.marche, Date.now());
  if (changement(S.dernier, e)) {
    if ((S.actif === 'minuteur' ? S.sonMin : S.inter.son) !== 'aucun') bip();
    vibrer();
  }
  const fini = e.phase === 'fini';
  S.dernier = e;
  if (fini) {
    S.actif = '';
    S.marche = null;
    garder();
    return null;
  }
  garder();
  return (enArret(S.marche) ? '⏸ ' : '') + mmss(e.reste);
}

/**
 * Un réglage tout prêt, lancé par un toucher sur Démarrer (1.5 : les suspensions). Un minuteur en route n'est pas coupé.
 * @param {Reglage} r
 */
export function preparerIntervalles(r) {
  if (S.actif) return;
  S.mode = 'intervalles';
  S.inter = { ...r, son: S.inter.son, nom: '' };
  garder();
}

/** « Essayer le son » (B29) : deux bips, et ce que le téléphone en a fait. */
export async function essayer() {
  message((await essayerSon()) ? T.reglages.sonJoue : T.reglages.sonRefuse);
}

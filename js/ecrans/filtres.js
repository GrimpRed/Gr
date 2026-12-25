// Filtrer (Gᴿ 1.5.3, R32, toile page 31, V3 à V6) : un entonnoir, deux filtres visibles et les autres derrière « Plus ».
// Règle : la barre claire sous le bandeau change de page ; l'entonnoir, dans la page, cache des éléments.

import { h, picto, retenir } from './dom.js';
import { T } from '../textes.js';

/** @typedef {{k: string, lib: string, n?: number}} Choix  n : combien d'éléments ce filtre montre */

/**
 * @param {{aria: string, visibles: Choix[], plus: Choix[], choisi: string, choisir: (k: string) => void, fin?: Node|null}} o fin : un bouton à droite qui ne filtre pas (ranger)
 */
export function barreFiltres(o) {
  const cache = o.plus.find(x => x.k === o.choisi);
  const puce = (/** @type {Choix} */ x) => h('button.puce', { 'aria-pressed': String(o.choisi === x.k), on: { click: () => o.choisir(x.k) } }, x.lib);
  const bouton = h('button.puce.plus-filtres', { 'aria-pressed': String(!!cache), 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'data-nom': 'plus-filtres', on: { click: () => ouvrir() } }, `${cache ? cache.lib : T.filtres.plus} ▾`);
  const boite = h('div.barre-filtres', { role: 'group', 'aria-label': o.aria },
    h('span.entonnoir', picto('M3 5h18l-7 8.5V20l-4-2v-4.5z', { taille: 20, trait: 2.2 })), ...o.visibles.map(puce), o.plus.length > 0 && bouton, o.fin);
  const ouvrir = () => {
    const voile = h('div.voile.voile-menu', { on: { click: () => fermer() } });
    const menu = h('div.menu-filtres', { role: 'menu', 'aria-label': T.filtres.autres },
      ...o.plus.map(x => h('button', { role: 'menuitemradio', 'aria-checked': String(o.choisi === x.k), on: { click: () => { fermer(); o.choisir(x.k); } } }, h('span', x.lib), x.n !== undefined && h('span.petit', String(x.n)))));
    const fermer = retenir(() => { voile.remove(); menu.remove(); bouton.setAttribute('aria-expanded', 'false'); document.removeEventListener('keydown', echap); });
    const echap = (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Escape') { fermer(); bouton.focus(); } };
    document.addEventListener('keydown', echap);
    document.body.append(voile, menu);
    const r = bouton.getBoundingClientRect(), l = menu.offsetWidth, bas = r.bottom + 6 + menu.offsetHeight > window.innerHeight - 12;
    menu.style.left = `${Math.max(10, Math.min(r.right - l, window.innerWidth - l - 10))}px`;
    menu.style.top = `${bas ? Math.max(10, r.top - 6 - menu.offsetHeight) : r.bottom + 6}px`;
    bouton.setAttribute('aria-expanded', 'true');
    /** @type {HTMLElement|null} */ (menu.querySelector('button'))?.focus({ preventScroll: true });
  };
  return boite;
}

/**
 * Un filtre est mis : dire ce qu'on ne voit plus. Rien si rien n'est caché.
 * @param {string} lib le filtre @param {number} caches @param {() => void} toutVoir
 */
export const rienQue = (lib, caches, toutVoir) => caches <= 0 ? null : h('div.rien-que', { role: 'status' },
  h('span', `${T.filtres.seulement} `, h('b', lib), ` · ${T.filtres.caches(caches)}`), h('button.btn-texte', { 'data-nom': 'tout-voir', on: { click: toutVoir } }, T.filtres.toutVoir));

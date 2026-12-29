// Filtrer et ranger (Gᴿ 1.5.3, R32 ; 1.11, RS41) : une liste pour ce qu'on montre, une autre pour l'ordre, côte à côte.
// Règle : la barre du bandeau change de page ; ces listes, dans la page, cachent ou rangent des éléments.

import { T } from '../../textes.js';
import { h, picto, PICTOS, retenir } from './dom.js';

/** @typedef {{k: string, lib: string, n?: number}} Choix  n : combien d'éléments ce filtre montre */
/** @typedef {{aria: string, choix: Choix[], choisi: string, choisir: (k: string) => void, nom?: string, signe?: string, mise?: boolean}} Liste
 *   signe et mise : pour la liste de droite, un autre dessin, et si elle cache des éléments */

/**
 * Une liste avec son signe. « mise » : autre chose que le premier choix, l'app cache donc des éléments.
 * @param {Liste} l
 * @param {string} ico
 * @param {boolean} mise
 */
function liste(l, ico, mise) {
  const lib = l.choix.find(x => x.k === l.choisi)?.lib ?? l.choix[0]?.lib ?? '';
  const b = h(
    'button.liste-filtre',
    {
      class: mise ? 'mise' : '',
      'data-nom': l.nom,
      'aria-label': `${l.aria} : ${lib}`,
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      on: { click: () => menuSous(b, l.aria, l.choix, l.choisi, l.choisir, 'menu-voir', l.aria) }
    },
    picto(ico, { taille: 18, trait: 2.3 }),
    h('span.lib', lib),
    chevron()
  );
  return b;
}

/**
 * Ce qu'on montre, et, si `ranger` est donné, dans quel ordre.
 * @param {Liste & {ranger?: Liste|null, fin?: Node|null|false}} o fin : un bouton à droite qui ne filtre pas
 */
export const barreFiltres = o =>
  h(
    'div.barre-filtres',
    { role: 'group', 'aria-label': o.aria },
    liste({ nom: 'plus-filtres', ...o }, 'M3 5h18l-7 8.5V20l-4-2v-4.5z', o.choisi !== (o.choix[0]?.k ?? '')),
    o.ranger && liste({ nom: 'ranger-blocs', ...o.ranger }, o.ranger.signe ?? 'M4 6h16M4 12h11M4 18h6', Boolean(o.ranger.mise)),
    o.fin
  );

/**
 * Un menu posé sous un bouton : un choix parmi d'autres.
 * @param {HTMLElement} bouton
 * @param {string} aria
 * @param {Choix[]} choix
 * @param {string} choisi
 * @param {(k: string) => void} choisir
 * @param {string} [classe]
 * @param {string} [titre] écrit en tête du menu
 */
export function menuSous(bouton, aria, choix, choisi, choisir, classe = '', titre = '') {
  const voile = h('div.voile.voile-menu', { on: { click: () => fermer() } });
  const menu = h(
    'div.menu-filtres',
    { class: classe, role: 'menu', 'aria-label': aria },
    titre && h('span.titre-menu', { 'aria-hidden': 'true' }, titre),
    ...choix.map(x =>
      h(
        'button',
        {
          role: 'menuitemradio',
          'aria-checked': String(choisi === x.k),
          on: {
            click: () => {
              fermer();
              choisir(x.k);
            }
          }
        },
        h('span', x.lib),
        x.n !== undefined && h('span.petit', String(x.n)),
        classe && choisi === x.k && h('span', { 'aria-hidden': 'true' }, '✓')
      )
    )
  );
  const fermer = retenir(() => {
    voile.remove();
    menu.remove();
    bouton.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', echap);
  });
  const echap = (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Escape') {
      fermer();
      bouton.focus();
    }
  };
  document.addEventListener('keydown', echap);
  document.body.append(voile, menu);
  const r = bouton.getBoundingClientRect(),
    l = menu.offsetWidth,
    bas = r.bottom + 6 + menu.offsetHeight > window.innerHeight - 12;
  menu.style.left = `${Math.max(10, Math.min(r.right - l, window.innerWidth - l - 10))}px`;
  menu.style.top = `${bas ? Math.max(10, r.top - 6 - menu.offsetHeight) : r.bottom + 6}px`;
  bouton.setAttribute('aria-expanded', 'true');
  /** @type {HTMLElement|null} */ (menu.querySelector('button'))?.focus({ preventScroll: true });
}

const chevron = () => picto(PICTOS.chevron, { taille: 15, trait: 2.6, classe: 'chevron-bas' });

/**
 * 1.11 (RS40) : un choix parmi beaucoup, dans un formulaire ; plus de quatre mots, ou une liste qui peut grandir, ne se posent plus
 * l'un après l'autre.
 * @param {{nom: string, aria: string, choix: Choix[], choisi: string, choisir: (k: string) => void, vide?: string}} o vide : ce qui est
 * écrit tant que rien n'est choisi
 */
export function listeUn(o) {
  const lib = o.choix.find(x => x.k === o.choisi)?.lib;
  const b = h(
    'button.liste-choix',
    {
      'data-nom': o.nom,
      'aria-label': `${o.aria} : ${lib ?? o.vide ?? ''}`,
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      on: { click: () => menuSous(b, o.aria, o.choix, o.choisi, o.choisir, 'menu-voir') }
    },
    h('span.lib', { class: lib ? '' : 'rien' }, lib ?? o.vide ?? ''),
    chevron()
  );
  return b;
}

/**
 * 1.7 (R46) : la liste « Voir », sur toute la largeur.
 * @param {string} nom
 * @param {Choix[]} choix
 * @param {string} choisi
 * @param {(k: string) => void} choisir
 * @param {string} [texte] ce qui est écrit, si ce n'est pas le nom du choix
 */
export function listeVoir(nom, choix, choisi, choisir, texte) {
  const b = h(
    'button.voir',
    {
      'data-nom': nom,
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      on: { click: () => menuSous(b, T.filtres.voir, choix, choisi, choisir, 'menu-voir') }
    },
    h('span.quoi', T.filtres.voir),
    h('span', texte || (choix.find(x => x.k === choisi)?.lib ?? '')),
    chevron()
  );
  return b;
}

/**
 * Une petite liste à droite d'un titre de section.
 * @param {string} nom
 * @param {string} aria
 * @param {Choix[]} choix
 * @param {string} choisi
 * @param {(k: string) => void} choisir
 * @param {boolean} [nuit] sur l'aubergine
 */
export function petiteListe(nom, aria, choix, choisi, choisir, nuit = false) {
  const lib = choix.find(x => x.k === choisi)?.lib ?? '';
  const b = h(
    'button.petite-liste',
    {
      class: nuit ? 'nuit' : '',
      'data-nom': nom,
      'aria-label': `${aria} : ${lib}`,
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      on: { click: () => menuSous(b, aria, choix, choisi, choisir, 'menu-voir') }
    },
    lib,
    chevron()
  );
  return b;
}

/**
 * Un filtre est mis : dire ce qu'on ne voit plus. Rien si rien n'est caché.
 * @param {string} lib le filtre @param {number} caches @param {() => void} toutVoir
 */
export const rienQue = (lib, caches, toutVoir) =>
  caches <= 0
    ? null
    : h(
        'div.rien-que',
        { role: 'status' },
        h('span', `${T.filtres.seulement} `, h('b', lib), ` · ${T.filtres.caches(caches)}`),
        h('button.btn-texte', { 'data-nom': 'tout-voir', on: { click: toutVoir } }, T.filtres.toutVoir)
      );

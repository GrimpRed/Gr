// « Mon chemin » (Gᴿ 1.16, R80, N38) : les objectifs sur une ligne du temps qui part d'aujourd'hui, et des traits pour dire lequel
// sert à quoi. Toucher un objectif allume sa chaîne. Les traits se dessinent une fois les cases posées : elles grandissent avec le texte.

import * as K from '../../noyau/cap.js';
import { date } from '../../noyau/dates.js';
import { T } from '../../textes.js';
import { appuiLong } from '../commun/appuilong.js';
import { h } from '../commun/dom.js';
import { groupeDe } from '../commun/mesdonnees.js';
import { barre, servis, titreDe } from './capcommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/**
 * Un moment de la ligne du temps, et ses objectifs.
 * @typedef {{cle: string, quand: Node|string, objectifs: Element[]}} Etape
 */

const X = T.cap.chemin,
  SVG = 'http://www.w3.org/2000/svg';

/** Le compte d'un objectif : « 2 / 3 » pour un critère, sinon combien sont remplis. @param {ReturnType<typeof K.avancement>} a */
export const compteDe = a =>
  !a.evalue ? '' : a.criteres.length === 1 ? a.criteres[0].compte : `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}`;

/**
 * Toute la chaîne d'un objectif : ce qu'il sert, de proche en proche, et ce qui le sert.
 * @param {Element} o
 * @param {Element[]} tous
 * @returns {Set<string>}
 */
export function chaineDe(o, tous) {
  const out = new Set([o.id]);
  const suivre = (/** @type {Element} */ e, /** @type {(e: Element) => Element[]} */ vers, /** @type {Set<string>} */ vus) => {
    for (const x of vers(e))
      if (!vus.has(x.id)) {
        vus.add(x.id);
        out.add(x.id);
        suivre(x, vers, vus);
      }
  };
  suivre(o, servis, new Set([o.id]));
  suivre(o, e => tous.filter(x => servis(x).some(y => y.id === e.id)), new Set([o.id]));
  return out;
}

/** Trois au plus par rangée ; quatre font deux et deux. @template T @param {T[]} l @returns {T[][]} */
export function rangees(l) {
  const n = Math.ceil(l.length / 3),
    out = [];
  for (let i = 0, k = 0; k < n; k++) {
    const t = Math.ceil((l.length - i) / (n - k));
    out.push(l.slice(i, i + t));
    i += t;
  }
  return out;
}

/**
 * @param {{etapes: Etape[], x: import('../../noyau/cap.js').Contexte, aujourdhui: number, choisi: string,
 * choisir: (id: string) => void, appuyer?: (o: Element) => void}} p
 * aujourdhui : la place du point « aujourd'hui » parmi les étapes ; -1 : pas sur cette ligne
 */
export function dessinChemin(p) {
  const tous = p.etapes.flatMap(e => e.objectifs),
    choisi = tous.find(o => o.id === p.choisi),
    allumes = choisi ? chaineDe(choisi, tous) : null;
  /** @type {Map<string, HTMLElement>} */
  const cases = new Map();
  const uneCase = (/** @type {Element} */ o) => {
    const a = K.avancement(o, p.x),
      e = K.etatObjectif(o, p.x),
      fini = ['atteint', 'aconfirmer'].includes(e),
      sert = servis(o);
    const b = h(
      'button.noeud',
      {
        class: `${groupeDe(o)}${allumes ? (allumes.has(o.id) ? ' allume' : ' pale') : ''}`,
        'data-nom': 'noeud',
        'data-objectif': o.id,
        'aria-pressed': String(o.id === p.choisi),
        'aria-label': [titreDe(o), T.cap.etats[e], compteDe(a), sert.length ? X.sertA(sert.map(titreDe).join(', ')) : '']
          .filter(Boolean)
          .join(' · '),
        on: { click: () => p.choisir(o.id === p.choisi ? '' : o.id) }
      },
      h('b', fini && '✓ ', titreDe(o)),
      a.evalue && !fini && h('span.part-noeud', barre(a.part), h('span.compte-noeud', compteDe(a)))
    );
    cases.set(o.id, b);
    const { appuyer } = p;
    if (appuyer) appuiLong(b, () => appuyer(o));
    return b;
  };
  const auj = h(
    'div.etape-auj',
    h('i', { 'aria-hidden': 'true' }),
    h('b', X.aujourdhui(date(Date.now(), { day: 'numeric', month: 'long' })))
  );
  const traits = document.createElementNS(SVG, 'svg');
  traits.setAttribute('class', 'traits-chemin');
  traits.setAttribute('aria-hidden', 'true');
  const zone = h(
    'div.mon-chemin',
    { 'data-nom': 'chemin' },
    /** @type {any} */ (traits),
    ...p.etapes.flatMap((e, i) => [
      i === p.aujourdhui && auj,
      h(
        'div.etape-chemin',
        { 'data-etape': e.cle },
        h('div.quand-chemin', e.quand),
        h('i', { 'aria-hidden': 'true' }),
        h('div.noeuds', ...rangees(e.objectifs).map(l => h('div.rangee-noeuds', { class: `n${l.length}` }, ...l.map(uneCase))))
      )
    ]),
    p.aujourdhui === p.etapes.length && auj
  );
  const tracer = () => {
    if (!zone.isConnected) return;
    const z = zone.getBoundingClientRect();
    traits.replaceChildren();
    const l = tous.flatMap(o =>
      servis(o)
        .filter(s => cases.has(s.id))
        .map(s => ({ o, s, allume: Boolean(allumes?.has(o.id) && allumes.has(s.id)) }))
    );
    for (const { o, s, allume } of l.sort((a, b) => Number(a.allume) - Number(b.allume))) {
      const a = /** @type {HTMLElement} */ (cases.get(o.id)).getBoundingClientRect(),
        b = /** @type {HTMLElement} */ (cases.get(s.id)).getBoundingClientRect(),
        bas = a.top <= b.top, // ce qui sert est d'habitude plus proche d'aujourd'hui, donc au-dessus
        x1 = a.left + a.width / 2 - z.left,
        x2 = b.left + b.width / 2 - z.left,
        y1 = (bas ? a.bottom : a.top) - z.top,
        y2 = (bas ? b.top : b.bottom) - z.top,
        m = (y1 + y2) / 2;
      const t = document.createElementNS(SVG, 'path');
      t.setAttribute('d', `M${x1} ${y1} C${x1} ${m} ${x2} ${m} ${x2} ${y2}`);
      if (allume) t.setAttribute('class', 'allume');
      traits.append(t);
    }
  };
  // au premier affichage, puis à chaque changement de largeur ou de taille de texte
  new ResizeObserver(tracer).observe(zone);
  return zone;
}

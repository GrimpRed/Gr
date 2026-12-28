// Les lumières (Gᴿ 1.5.1, toile page 30) : une rangée ou un anneau de petites barres qui disent où en est un temps.
// Rouge, orange, vert : les rouges s'éteignent d'abord ; quand il ne reste que du vert, c'est bientôt à toi.

import { h } from './dom.js';

const ETEINTE = '#43394F';

const OCRE = '#E3B45A';

const SVG = 'http://www.w3.org/2000/svg';

/** Rouge (0) → orange (0,5) → vert (1). @param {number} p */
export function couleur(p) {
  const pts = [
      [238, 107, 81],
      [242, 169, 65],
      [88, 192, 101]
    ],
    x = Math.max(0, Math.min(1, p)) * 2,
    i = Math.min(1, Math.floor(x)),
    f = x - i;
  return `rgb(${pts[i].map((v, k) => Math.round(v + (pts[i + 1][k] - v) * f)).join(',')})`;
}

/**
 * Une rangée de n lumières. `reste(p)` : il reste la part p (les premières s'éteignent) ; `fait(p)` : la part p est faite.
 * @param {number} n @param {string} [classe]
 */
export function rangee(n, classe = '') {
  const l = Array.from({ length: n }, () => h('i')),
    el = h('span.lumieres', { class: classe, 'aria-hidden': 'true' }, ...l);
  const peindre = (/** @type {number} */ i, /** @type {string} */ c) => {
    if (l[i].dataset.c !== c) {
      l[i].dataset.c = c;
      l[i].style.background = c;
    }
  };
  return {
    el,
    reste: (/** @type {number} */ p) => {
      const k = n - Math.ceil(Math.max(0, Math.min(1, p)) * n - 1e-9);
      l.forEach((_, i) => peindre(i, i >= k ? couleur(n > 1 ? i / (n - 1) : 1) : ETEINTE));
    },
    fait: (/** @type {number} */ p) => {
      const k = Math.round(Math.max(0, Math.min(1, p)) * n);
      l.forEach((_, i) => peindre(i, i < k ? OCRE : ETEINTE));
    },
    verte: () => l.forEach((_, i) => peindre(i, couleur(1)))
  };
}

/** Un anneau de n lumières ; la première est en haut, on tourne comme une montre. @param {number} n */
export function anneau(n) {
  const s = document.createElementNS(SVG, 'svg'),
    R = 165,
    pas = (2 * Math.PI * R) / n,
    l = pas * 0.62,
    haut = 34;
  s.setAttribute('viewBox', '0 0 366 366');
  s.setAttribute('class', 'anneau-lumieres');
  s.setAttribute('aria-hidden', 'true');
  const barres = Array.from({ length: n }, (_, i) => {
    const b = document.createElementNS(SVG, 'rect'),
      a = ((i + 0.5) * 360) / n;
    b.setAttribute('x', String(-l / 2));
    b.setAttribute('y', String(-haut / 2));
    b.setAttribute('width', String(l));
    b.setAttribute('height', String(haut));
    b.setAttribute('rx', String(l / 2));
    b.setAttribute('transform', `translate(183 183) rotate(${a}) translate(0 ${-R})`);
    b.setAttribute('fill', ETEINTE);
    s.append(b);
    return b;
  });
  const peindre = (/** @type {number} */ i, /** @type {string} */ c) => {
    if (barres[i].getAttribute('fill') !== c) barres[i].setAttribute('fill', c);
  };
  return {
    el: s,
    reste: (/** @type {number} */ p) => {
      const k = n - Math.ceil(Math.max(0, Math.min(1, p)) * n - 1e-9);
      barres.forEach((_, i) => peindre(i, i >= k ? couleur(i / (n - 1)) : ETEINTE));
    },
    verte: () => barres.forEach((_, i) => peindre(i, couleur(1))),
    fait: (/** @type {number} */ k) => barres.forEach((_, i) => peindre(i, i < k ? '#E8A33C' : ETEINTE))
  };
}

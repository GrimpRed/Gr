// Petits graphes de Gᴿ (1.1) : le radar des capacités et une courbe. Dessinés en SVG, sans bibliothèque ;
// les couleurs viennent de la feuille de style (classes), pour le clair et le sombre.

const N = 'http://www.w3.org/2000/svg';
/** @param {string} nom @param {Record<string, string|number>} a */
function el(nom, a) { const e = document.createElementNS(N, nom); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); return e; }

/**
 * Radar : plein = maintenant, pointillés = avant. Un axe sans valeur est écrit en gris et ne compte pas.
 * @param {Array<{lib: string, part: number|null, avant: number|null}>} axes @param {string} aria @param {{taille?: number}} [o]
 */
export function radar(axes, aria, o = {}) {
  const t = o.taille ?? 280, c = 150, R = 92;
  const s = el('svg', { viewBox: '-38 8 376 262', width: t, height: Math.round(t * 262 / 376), role: 'img', 'aria-label': aria, class: 'radar' });
  const pt = (/** @type {number} */ i, /** @type {number} */ r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / axes.length; return [c + Math.cos(a) * R * r, 145 + Math.sin(a) * R * r]; };
  const trace = (/** @type {Array<number|null>} */ v) => v.map((x, i) => x === null ? null : pt(i, Math.max(.06, x)).map(n => n.toFixed(1)).join(',')).filter(Boolean).join(' ');
  for (const r of [1 / 3, 2 / 3, 1]) s.appendChild(el('polygon', { points: trace(axes.map(() => r)), class: 'radar-grille' }));
  if (axes.filter(a => a.avant !== null).length >= 3) s.appendChild(el('polygon', { points: trace(axes.map(a => a.avant)), class: 'radar-avant' }));
  if (axes.filter(a => a.part !== null).length >= 3) s.insertBefore(el('polygon', { points: trace(axes.map(a => a.part)), class: 'radar-plein' }), s.lastChild);
  axes.forEach((a, i) => {
    if (a.part !== null) { const [x, y] = pt(i, Math.max(.06, a.part)); s.appendChild(el('circle', { cx: x, cy: y, r: 3.5, class: 'radar-point' })); }
    const [x, y] = pt(i, 1.17);
    const cote = Math.abs(x - c) < 12 ? 'middle' : x > c ? 'start' : 'end';
    const txt = el('text', { x: cote === 'middle' ? x : x > c ? x - 6 : x + 6, y: y + 4, 'text-anchor': cote, class: a.part === null ? 'radar-lib vide' : 'radar-lib' });
    txt.textContent = a.lib;
    s.appendChild(txt);
  });
  return s;
}

/**
 * Courbe d'une suite de valeurs datées ; l'axe du temps est respecté.
 * @param {Array<{t: number, v: number}>} pts @param {{min: number, max: number, de?: number, a?: number, classe?: string, haut?: number, aria?: string}} o
 */
export function courbe(pts, o) {
  const W = 300, H = o.haut ?? 70, m = 8;
  const s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: `courbe ${o.classe ?? ''}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': o.aria ?? '' });
  if (!pts.length) return s;
  const de = o.de ?? pts[0].t, a = o.a ?? pts[pts.length - 1].t;
  const x = (/** @type {number} */ t) => a === de ? W / 2 : m + (t - de) / (a - de) * (W - 2 * m);
  const y = (/** @type {number} */ v) => o.max === o.min ? H / 2 : H - m - (v - o.min) / (o.max - o.min) * (H - 2 * m);
  s.appendChild(el('line', { x1: 0, x2: W, y1: H - 1, y2: H - 1, class: 'courbe-axe' }));
  if (pts.length > 1) s.appendChild(el('polyline', { points: pts.map(p => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' '), class: 'courbe-trait', 'vector-effect': 'non-scaling-stroke' }));
  if (pts.length <= 30) for (const p of pts) s.appendChild(el('line', { x1: x(p.t), x2: x(p.t) + .01, y1: y(p.v), y2: y(p.v), class: 'courbe-point', 'vector-effect': 'non-scaling-stroke' }));
  return s;
}

/**
 * Une courbe en escalier (1.4) : le niveau dans le temps, avec un point à la fin. « ancien » dans la classe :
 * dernier niveau connu. @param {Array<{t: number, v: number}>} pts @param {{de: number, a: number, classe?: string, aria?: string}} o
 */
export function escalier(pts, o) {
  const W = 92, H = 34, m = 5;
  const s = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: `escalier ${o.classe ?? ''}`, role: 'img', 'aria-label': o.aria ?? '' });
  const min = Math.min(...pts.map(p => p.v)), max = Math.max(...pts.map(p => p.v));
  const x = (/** @type {number} */ t) => m + Math.max(0, Math.min(1, (t - o.de) / Math.max(1, o.a - o.de))) * (W - 2 * m);
  const y = (/** @type {number} */ v) => max === min ? H / 2 : H - m - (v - min) / (max - min) * (H - 2 * m);
  const d = pts.map((p, i) => i ? `H${x(p.t).toFixed(1)}V${y(p.v).toFixed(1)}` : `M${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
  const f = pts[pts.length - 1];
  s.append(el('path', { d }), el('circle', { cx: x(f.t), cy: y(f.v), r: 4 }));
  return s;
}

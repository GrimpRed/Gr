// Petits graphes de Gᴿ (1.1) : le radar des capacités et une courbe. Dessinés en SVG, sans bibliothèque ;
// les couleurs viennent de la feuille de style (classes), pour le clair et le sombre.

import { date } from '../../noyau/dates.js';

const N = 'http://www.w3.org/2000/svg';

/** @param {string} nom @param {Record<string, string|number>} a */
export function el(nom, a) {
  const e = document.createElementNS(N, nom);
  for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v));
  return e;
}

/**
 * Radar : plein = maintenant, pointillés = avant. Un axe sans valeur est écrit en gris et ne compte pas.
 * @param {Array<{lib: string, part: number|null, avant: number|null}>} axes @param {string} aria @param {{taille?: number}} [o]
 */
export function radar(axes, aria, o = {}) {
  const t = o.taille ?? 280,
    c = 150,
    R = 92;
  const s = el('svg', {
    viewBox: '-38 8 376 262',
    width: t,
    height: Math.round((t * 262) / 376),
    role: 'img',
    'aria-label': aria,
    class: 'radar'
  });
  const pt = (/** @type {number} */ i, /** @type {number} */ r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [c + Math.cos(a) * R * r, 145 + Math.sin(a) * R * r];
  };
  const trace = (/** @type {Array<number|null>} */ v) =>
    v
      .map((x, i) =>
        x === null
          ? null
          : pt(i, Math.max(0.06, x))
              .map(n => n.toFixed(1))
              .join(',')
      )
      .filter(Boolean)
      .join(' ');
  for (const r of [1 / 3, 2 / 3, 1]) s.appendChild(el('polygon', { points: trace(axes.map(() => r)), class: 'radar-grille' }));
  if (axes.filter(a => a.avant !== null).length >= 3)
    s.appendChild(el('polygon', { points: trace(axes.map(a => a.avant)), class: 'radar-avant' }));
  if (axes.filter(a => a.part !== null).length >= 3)
    s.insertBefore(el('polygon', { points: trace(axes.map(a => a.part)), class: 'radar-plein' }), s.lastChild);
  axes.forEach((a, i) => {
    if (a.part !== null) {
      const [x, y] = pt(i, Math.max(0.06, a.part));
      s.appendChild(el('circle', { cx: x, cy: y, r: 3.5, class: 'radar-point' }));
    }
    const [x, y] = pt(i, 1.17);
    const cote = Math.abs(x - c) < 12 ? 'middle' : x > c ? 'start' : 'end';
    const txt = el('text', {
      x: cote === 'middle' ? x : x > c ? x - 6 : x + 6,
      y: y + 4,
      'text-anchor': cote,
      class: a.part === null ? 'radar-lib vide' : 'radar-lib'
    });
    txt.textContent = a.lib;
    s.appendChild(txt);
  });
  return s;
}

/**
 * Courbe d'une suite de valeurs datées ; l'axe du temps est respecté.
 * @param {Array<{t: number, v: number}>} pts
 * @param {{min: number, max: number, de?: number, a?: number, classe?: string, haut?: number, aria?: string}} o
 */
export function courbe(pts, o) {
  const W = 300,
    H = o.haut ?? 70,
    m = 8;
  const s = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: `courbe ${o.classe ?? ''}`,
    preserveAspectRatio: 'none',
    role: 'img',
    'aria-label': o.aria ?? ''
  });
  if (!pts.length) return s;
  const de = o.de ?? pts[0].t,
    a = o.a ?? pts[pts.length - 1].t;
  const x = (/** @type {number} */ t) => (a === de ? W / 2 : m + ((t - de) / (a - de)) * (W - 2 * m));
  const y = (/** @type {number} */ v) => (o.max === o.min ? H / 2 : H - m - ((v - o.min) / (o.max - o.min)) * (H - 2 * m));
  s.appendChild(el('line', { x1: 0, x2: W, y1: H - 1, y2: H - 1, class: 'courbe-axe' }));
  if (pts.length > 1)
    s.appendChild(
      el('polyline', {
        points: pts.map(p => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' '),
        class: 'courbe-trait',
        'vector-effect': 'non-scaling-stroke'
      })
    );
  if (pts.length <= 30)
    for (const p of pts)
      s.appendChild(
        el('line', { x1: x(p.t), x2: x(p.t) + 0.01, y1: y(p.v), y2: y(p.v), class: 'courbe-point', 'vector-effect': 'non-scaling-stroke' })
      );
  return s;
}

/**
 * Une courbe en escalier (1.4) : le niveau dans le temps, avec un point à la fin. « ancien » dans la classe :
 * dernier niveau connu. @param {Array<{t: number, v: number}>} pts @param {{de: number, a: number, classe?: string, aria?: string}} o
 */
export function escalier(pts, o) {
  const W = 92,
    H = 34,
    m = 5;
  const s = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    class: `escalier ${o.classe ?? ''}`,
    role: 'img',
    'aria-label': o.aria ?? ''
  });
  const min = Math.min(...pts.map(p => p.v)),
    max = Math.max(...pts.map(p => p.v));
  const x = (/** @type {number} */ t) => m + Math.max(0, Math.min(1, (t - o.de) / Math.max(1, o.a - o.de))) * (W - 2 * m);
  const y = (/** @type {number} */ v) => (max === min ? H / 2 : H - m - ((v - min) / (max - min)) * (H - 2 * m));
  const d = pts.map((p, i) => (i ? `H${x(p.t).toFixed(1)}V${y(p.v).toFixed(1)}` : `M${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`)).join('');
  const f = pts[pts.length - 1];
  s.append(el('path', { d }), el('circle', { cx: x(f.t), cy: y(f.v), r: 4 }));
  return s;
}

const MOIS_PX = 38;

/**
 * Les repères sous une courbe : des mois (ou des années) assez espacés pour se lire.
 * @param {number} de
 * @param {number} a
 * @param {number} large
 */
function reperes(de, a, large) {
  const max = Math.max(2, Math.floor(large / MOIS_PX)),
    mois = (a - de) / (30.44 * 86_400_000),
    annees = mois > max * 6;
  const pas = annees ? 12 * Math.max(1, Math.ceil(mois / 12 / max)) : ([1, 2, 3, 6].find(p => mois / p <= max) ?? 6),
    d = new Date(de),
    l = [];
  for (
    let m = new Date(d.getFullYear(), annees ? 0 : d.getMonth(), 1);
    m.getTime() <= a;
    m = new Date(m.getFullYear(), m.getMonth() + pas, 1)
  )
    if (m.getTime() >= de - 86_400_000 * 4)
      l.push({ t: Math.max(de, m.getTime()), lib: date(m.getTime(), annees ? { year: 'numeric' } : { month: 'short' }) });
  return l;
}

/**
 * La marche d'un niveau, en petit (1.16, R78) : du début à aujourd'hui, sans repère ni chiffre.
 * @param {Array<{t: number, r: number}>} pts
 */
export function petiteMarche(pts) {
  const s = el('svg', { viewBox: '0 0 88 50', class: 'petite-marche', 'aria-hidden': 'true' });
  if (pts.length < 2) return s;
  const [de, a] = [pts[0].t, /** @type {{t: number}} */ (pts.at(-1)).t],
    min = Math.min(...pts.map(p => p.r)),
    max = Math.max(...pts.map(p => p.r), min + 1);
  const x = (/** @type {number} */ t) => (4 + ((t - de) / Math.max(1, a - de)) * 79).toFixed(1),
    y = (/** @type {number} */ r) => (42 - ((r - min) / (max - min)) * 35).toFixed(1);
  const d = pts.map((p, i) => (i ? `H${x(p.t)}V${y(p.r)}` : `M${x(p.t)} ${y(p.r)}`)).join('');
  s.append(
    el('path', { d: `${d}V48H4Z`, class: 'fond' }),
    el('path', { d }),
    el('circle', { cx: x(a), cy: y(/** @type {{r: number}} */ (pts.at(-1)).r), r: 3.5 })
  );
  return s;
}

/**
 * Le niveau dans le temps (1.7, Y1 et Y3) : un escalier par discipline, les cotes à gauche ; un objectif daté se rejoint en pointillés.
 * @param {Array<{classe: string, pts: Array<{t: number, r: number}>, lib?: string}>} series r : le rang de la cote ; lib : ce qu'on écrit
 * au record
 * @param {{de: number, a: number, cotes: readonly string[], aria: string, but?: {t: number, r: number}|null, zones?: Array<{de: number,
 * a: number, lib: string}>, aujourdhui?: string}} o a : aujourd'hui
 */
export function courbeNiveau(series, o) {
  const haut = o.zones?.length ? 44 : 26,
    W = 326,
    H = 174 + haut,
    g = 40,
    bas = 142 + haut,
    seule = series.length === 1 ? ' seule' : '',
    fin = o.but && o.but.t > o.a ? o.but.t : o.a;
  const s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'courbe-niveau', role: 'img', 'aria-label': o.aria });
  const rs = series.flatMap(x => x.pts.map(p => p.r));
  if (!rs.length) return s;
  let min = Math.min(...rs),
    max = Math.max(...rs, o.but?.r ?? 0);
  max = Math.min(o.cotes.length - 1, max + (o.but ? 0 : 1));
  while (max - min < 3 && min > 0) min--;
  const x = (/** @type {number} */ t) =>
    g + 4 + ((Math.max(o.de, Math.min(fin, t)) - o.de) / Math.max(1, fin - o.de)) * (W - g - (o.but ? 26 : 12));
  const y = (/** @type {number} */ r) => bas - ((r - min) / Math.max(1, max - min)) * (bas - haut);
  const pasY = Math.max(1, Math.ceil((max - min + 1) / 7));
  for (const z of o.zones ?? []) {
    const x0 = x(z.de),
      l = x(z.a) - x0;
    if (l < 8) continue;
    s.append(el('rect', { x: x0.toFixed(1), y: 1, width: l.toFixed(1), height: bas + 5, rx: 6, class: 'cn-zone' }));
    if (l > z.lib.length * 6.9) {
      const t = el('text', { x: (x0 + l / 2).toFixed(1), y: 16, 'text-anchor': 'middle', class: 'cn-txt fort' });
      t.textContent = z.lib;
      s.append(t);
    }
  }
  for (let r = min; r <= max; r += pasY) {
    s.append(el('path', { d: `M${g} ${y(r).toFixed(1)}H${W}`, class: 'cn-ligne' }));
    const t = el('text', { x: 0, y: (y(r) + 4).toFixed(1), class: 'cn-txt' });
    t.textContent = o.cotes[r];
    s.append(t);
  }
  if (o.aujourdhui && fin > o.a) {
    s.append(el('path', { d: `M${x(o.a).toFixed(1)} ${haut - 8}V${bas + 8}`, class: 'cn-auj' }));
    const t = el('text', { x: (x(o.a) + 5).toFixed(1), y: bas + 4, class: 'cn-txt fort' });
    t.textContent = o.aujourdhui;
    s.append(t);
  }
  series.forEach(k => {
    if (!k.pts.length) return;
    const d = k.pts
      .map((p, i) => (i ? `H${x(p.t).toFixed(1)}V${y(p.r).toFixed(1)}` : `M${x(p.t).toFixed(1)} ${y(p.r).toFixed(1)}`))
      .join('');
    if (seule) s.append(el('path', { d: `${d}V${bas + 10}H${x(k.pts[0].t).toFixed(1)}Z`, class: `cn-fond ${k.classe}` }));
    s.append(el('path', { d, class: `cn-trait ${k.classe}${seule}` }));
    // 1.8 (ST24) : deux ronds seulement, le record et aujourd'hui ; le trait montre chaque changement
    const der = /** @type {{t: number, r: number}} */ (k.pts.at(-1)),
      rec = k.pts.reduce((m, p) => (p.r > m.r ? p : m));
    for (const p of rec === der ? [der] : [rec, der])
      s.append(el('circle', { cx: x(p.t).toFixed(1), cy: y(p.r).toFixed(1), r: 4.8, class: `cn-etape ${k.classe}${seule}` }));
    if (k.lib) {
      // 1.11 (RS6) : à gauche du rond dès qu'il y a la place ; le pointillé de l'objectif part à droite
      const lx = x(rec.t),
        gauche = lx - g > k.lib.length * 7.4 + 16,
        t = el('text', {
          x: (gauche ? lx - 11 : Math.max(g + 6, Math.min(W - 6, lx))).toFixed(1),
          y: (y(rec.r) + (gauche ? -3 : -10)).toFixed(1),
          'text-anchor': gauche || lx > W - 60 ? 'end' : lx < g + 40 ? 'start' : 'middle',
          class: 'cn-txt record'
        });
      t.textContent = k.lib;
      s.append(t);
    }
  });
  const f = series[0].pts.at(-1);
  if (o.but && f) {
    const bx = x(o.but.t),
      by = y(o.but.r);
    s.append(
      el('path', { d: `M${x(f.t).toFixed(1)} ${y(f.r).toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`, class: 'cn-but' }),
      el('path', { d: `M${bx.toFixed(1)} ${(by + 3).toFixed(1)}v-20h14l-4 5 4 5h-14`, class: 'cn-drapeau' })
    );
  }
  // deux mois trop proches au début : le premier s'efface
  const mois = reperes(o.de, fin, W - g).filter((m, i, l) => i > 0 || l.length < 2 || x(l[1].t) - x(m.t) > 36);
  for (const m of mois) {
    const t = el('text', { x: Math.min(W - 14, Math.max(g + 8, x(m.t))).toFixed(1), y: H - 6, 'text-anchor': 'middle', class: 'cn-txt' });
    t.textContent = m.lib;
    s.append(t);
  }
  return s;
}

/**
 * Des colonnes de morceaux à la couleur des activités, le total au-dessus, le nom dessous (1.7, Y9 et Y35) ; une colonne se touche.
 * @param {Array<{k: string, lib: string, total: string, parts: Array<[string, number]>, aria: string}>} cols parts : classe et nombre
 * @param {string} choisi
 * @param {(k: string) => void} choisir
 * @param {number} [haut]
 */
export function colonnes(cols, choisi, choisir, haut = 100) {
  const max = Math.max(1, ...cols.map(c => c.parts.reduce((n, p) => n + p[1], 0)));
  const boite = document.createElement('div');
  boite.className = 'colonnes';
  for (const c of cols) {
    const b = document.createElement('button');
    b.className = 'colonne';
    b.setAttribute('aria-pressed', String(c.k === choisi));
    b.setAttribute('aria-label', c.aria);
    b.dataset.col = c.k;
    const t = document.createElement('b');
    t.textContent = c.total;
    b.append(t);
    const p = document.createElement('span');
    p.className = 'pile-col';
    for (const [cl, n] of [...c.parts].reverse()) {
      const m = document.createElement('span');
      m.className = cl;
      m.style.height = `${Math.max(3, (n / max) * haut).toFixed(1)}px`;
      p.append(m);
    }
    b.append(p);
    const l = document.createElement('span');
    l.className = 'lib-col';
    l.textContent = c.lib;
    b.append(l);
    b.addEventListener('click', () => choisir(c.k));
    boite.append(b);
  }
  return boite;
}

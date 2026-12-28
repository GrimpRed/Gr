// Ce qu'on a vraiment fait en force (Gᴿ 1.9, PR2) : séries, répétitions ou secondes, kilos, côté. Aucun DOM ; rien n'est écrit ici.
//
// Une séance garde, à côté de ses étapes cochées, « series » : {numéro de l'étape: [{s, v, kg?, cote?}]}. s : combien de séries,
// v : répétitions ou secondes de chacune, kg : charge ajoutée (moins = allégé), cote : 'g' ou 'd'. Rien n'y entre sans que
// l'athlète l'ait confirmé. Une fiche garde « compter » : ce que l'exercice compte ({compte: 'reps'|'duree'|'', kilos, cotes}).

import { nomsCites, normal } from './fiches.js';
import { estSupprime, lire } from './modele.js';
import { etapesDe } from './plan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {{s: number, v: number, kg?: number, cote?: 'g'|'d'}} Serie */
/** @typedef {{compte: 'reps'|'duree'|'', kilos: boolean, cotes: boolean}} Mesure */
/** @typedef {{t: number, seance: string, series: Serie[]}} Performance */

export const BORNES = /** @type {const} */ ({ s: [1, 30], reps: [1, 100], duree: [1, 600], kg: [-100, 200] });

const FORCE = ['tirage', 'gainage', 'puissance'];

/**
 * « 3 × 30 s » → {s: 3, v: 30} ; ce qui est entre « » n'est pas lu.
 * @param {string} texte
 * @returns {Serie|null}
 */
export function lireDose(texte) {
  const m = /(\d{1,2})\s*[×x]\s*(\d{1,3})/.exec(texte.replace(/«[^»]*»/g, ' '));
  return m ? (nettoyer([{ s: Number(m[1]), v: Number(m[2]) }])[0] ?? null) : null;
}

/**
 * Ce que compte un exercice : le choix de l'athlète ; sinon, pour la force, secondes ou répétitions d'après sa dose. Les kilos
 * et le côté sont éteints au départ ; avec un coach ou un programme, les kilos sont proposés (PR12).
 * @param {{famille: string, dose: string, qualites: string[], amoi?: boolean, compter?: any}} f
 * @param {boolean} [kilos] les kilos allumés au départ
 * @returns {Mesure}
 */
export function mesureDe(f, kilos = false) {
  const force = f.famille === 'force' || (Boolean(f.amoi) && f.qualites.some(q => FORCE.includes(q)));
  const c = f.compter && typeof f.compter === 'object' ? f.compter : {},
    depart = force ? (/[×x]\s*\d+\s*(?:à \d+ )?s\b/.test(f.dose) ? 'duree' : 'reps') : '';
  return {
    compte: ['reps', 'duree', ''].includes(c.compte) ? c.compte : depart,
    kilos: typeof c.kilos === 'boolean' ? c.kilos : kilos && force && depart === 'reps',
    cotes: Boolean(c.cotes)
  };
}

/**
 * Des séries valables, bornées ; les autres sont laissées.
 * @param {unknown} l
 * @returns {Serie[]}
 */
export function nettoyer(l) {
  if (!Array.isArray(l)) return [];
  const dans = (/** @type {unknown} */ n, /** @type {readonly [number, number]} */ [a, b]) =>
    typeof n === 'number' && Number.isFinite(n) && n >= a && n <= b;
  return l
    .slice(0, 60)
    .flatMap(x =>
      x && dans(x.s, BORNES.s) && dans(x.v, BORNES.duree)
        ? [
            {
              s: Math.round(x.s),
              v: Math.round(x.v),
              ...(dans(x.kg, BORNES.kg) ? { kg: Math.round(x.kg * 4) / 4 } : {}),
              ...(x.cote === 'g' || x.cote === 'd' ? { cote: x.cote } : {})
            }
          ]
        : []
    );
}

/**
 * Des séries qui se suivent et se valent tiennent ensemble : « 3 × 4 », pas « 4 / 4 / 4 ».
 * @param {Serie[]} l
 * @returns {Serie[]}
 */
export const regrouper = l =>
  l.reduce((o, x) => {
    const y = o[o.length - 1];
    if (y && y.v === x.v && y.kg === x.kg && y.cote === x.cote) y.s += x.s;
    else o.push({ ...x });
    return o;
  }, /** @type {Serie[]} */ ([]));

/** @param {Element} s @param {number} i @returns {Serie[]} */
export const seriesDe = (s, i) => nettoyer(/** @type {Record<string, unknown>} */ (lire(s, 'series', {}))[i]);

/**
 * Tout ce qui a été confirmé pour un exercice, du plus ancien au plus récent.
 * @param {Element[]} seances
 * @param {string[]} noms
 * @returns {Performance[]}
 */
export function performances(seances, noms) {
  const n = new Set(noms.map(normal)),
    /** @type {Performance[]} */ out = [];
  for (const s of seances) {
    if (estSupprime(s)) continue;
    const tout = /** @type {Record<string, unknown>} */ (lire(s, 'series', {})),
      cles = Object.keys(tout);
    if (!cles.length) continue;
    const etapes = etapesDe(s),
      faites = /** @type {number[]} */ (lire(s, 'etapesFaites', []));
    for (const k of cles) {
      const i = Number(k),
        l = nettoyer(tout[k]);
      if (l.length && faites.includes(i) && etapes[i] && nomsCites(etapes[i]).some(x => n.has(x)))
        out.push({ t: Number(lire(s, 'debut', 0)), seance: s.id, series: l });
    }
  }
  return out.sort((a, b) => a.t - b.t || a.seance.localeCompare(b.seance));
}

/**
 * Le nombre qui résume une fois : la charge la plus lourde si on compte les kilos, sinon la plus longue série.
 * @param {Serie[]} l
 * @param {Mesure} m
 */
export function sommet(l, m) {
  const kg = m.kilos ? l.filter(x => x.kg !== undefined).map(x => Number(x.kg)) : [];
  return kg.length ? { v: Math.max(...kg), kg: true } : { v: Math.max(0, ...l.map(x => x.v)), kg: false };
}

/**
 * La meilleure fois : le plus de kilos, puis le plus de répétitions ou de secondes ; la première à ce niveau.
 * @param {Performance[]} l
 * @param {Mesure} m
 * @returns {Performance|null}
 */
export function meilleure(l, m) {
  const note = (/** @type {Performance} */ p) => Math.max(...p.series.map(x => (m.kilos ? (x.kg ?? 0) * 1000 : 0) + x.v));
  return l.reduce((a, b) => (!a || note(b) > note(a) ? b : a), /** @type {Performance|null} */ (null));
}

/**
 * La courbe : une valeur par jour noté, toutes dans la même unité que la dernière.
 * @param {Performance[]} l
 * @param {Mesure} m
 */
export function courbeDe(l, m) {
  const pts = l.map(p => ({ t: p.t, ...sommet(p.series, m) })),
    kg = pts.at(-1)?.kg ?? false;
  return { kg, pts: pts.filter(p => p.kg === kg).map(p => ({ t: p.t, v: p.v })) };
}

const signe = (/** @type {number} */ kg) => `${kg > 0 ? '+' : kg < 0 ? '−' : ''}${String(Math.abs(kg)).replace('.', ',')} kg`;

/**
 * En quelques signes : « 3 × 30 s », « 5 × 3 · +40 kg », « 8 · 8 · 6 », « G 3 × 8 · D 3 × 10 ». @param {Serie[]} l @param {Mesure} m
 */
export function ecrireSeries(l, m) {
  const v = (/** @type {Serie} */ x) => `${x.v}${m.compte === 'duree' ? ' s' : ''}`;
  const groupe = (/** @type {Serie[]} */ g) => {
    if (!g.length) return '';
    const memes = g.every(x => x.kg === g[0].kg),
      kg = (/** @type {Serie} */ x) => (x.kg === undefined ? '' : ` · ${signe(x.kg)}`);
    if (g.length === 1) return `${g[0].s} × ${v(g[0])}${kg(g[0])}`;
    const l2 = g.flatMap(x =>
      Array.from({ length: x.s }, () => (memes ? v(x) : `${v(x)}${x.kg === undefined ? '' : ` à ${signe(x.kg)}`}`))
    );
    return l2.join(' / ') + (memes ? kg(g[0]) : '');
  };
  const g = l.filter(x => x.cote === 'g'),
    d = l.filter(x => x.cote === 'd'),
    sans = l.filter(x => !x.cote);
  return [groupe(sans), g.length ? `G ${groupe(g)}` : '', d.length ? `D ${groupe(d)}` : ''].filter(Boolean).join(' · ');
}

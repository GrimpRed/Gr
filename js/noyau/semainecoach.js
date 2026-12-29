// La semaine qui voyage (Gᴿ 1.9, PR19) : le plan d'une ou plusieurs semaines dans un tableau, à changer dans Excel ou Numbers, puis
// relu séance par séance. Le fichier contient seulement le plan : ni santé, ni résultats, ni nom. Aucun DOM ; rien n'est écrit ici.
//
// Une ligne par séance ; la dernière colonne porte un repère (l'identifiant de la séance et la période), pour retrouver la bonne
// séance et voir qu'une ligne a disparu. Une ligne que l'app ne comprend pas est montrée, jamais devinée.

import { iso, minuit, plusJours } from './dates.js';
import { colonnes, lireJour, lireLignes, lireMinutes, lireNombre } from './lirecsv.js';
import { estSupprime, lire } from './modele.js';
import { MOMENTS } from './memejour.js';
import { etapesDe, statut } from './plan.js';
import { tableau } from './tableau.js';

/** @typedef {import('./modele.js').Element} Element */
/**
 * @typedef {{jour: number, moment: string, activite: string, titre: string, duree: number, effort: number, etapes: string[], consigne: string, planB: string}} Seance
 */
/**
 * @typedef {{type: 'change'|'neuve'|'retirer', p: Element|null, avant: Seance|null, apres: Seance|null, champs: Array<keyof Seance>}} Changement
 */
/**
 * @typedef {{changements: Changement[], incomprises: Array<{ligne: number, texte: string, raison: 'jour'|'activite'|'duree'|'effort'|'moment'|'repere'}>, faites: number, pareilles: number, de: number, a: number}} Lecture
 */

export const ENTETES = [
  'jour',
  'moment',
  'activité',
  'titre',
  'durée (min)',
  'effort (1 à 10)',
  'étapes',
  'consigne',
  'plan B',
  'repère (ne pas changer)'
];

const NOMS = {
  jour: ['jour', 'date'],
  moment: ['moment'],
  activite: ['activite'],
  titre: ['titre'],
  duree: ['duree'],
  effort: ['effort'],
  etapes: ['etapes'],
  consigne: ['consigne'],
  planB: ['plan b'],
  repere: ['repere']
};

const MOTS = { matin: 'matin', apresmidi: 'après-midi', soir: 'soir' };

const simple = (/** @type {string} */ s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const num = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;

const txt = (/** @type {Element} */ e, /** @type {string} */ k) => String(lire(e, k, '')).trim();

/** Une séance prévue, réduite à ce qui voyage. @param {Element} p @returns {Seance} */
export const seanceDeP = p => ({
  jour: minuit(num(p, 'jour')),
  moment: txt(p, 'moment'),
  activite: txt(p, 'activite'),
  titre: txt(p, 'titre'),
  duree: num(p, 'duree'),
  effort: num(p, 'effort'),
  etapes: etapesDe(p)
    .map(e => e.trim())
    .filter(Boolean),
  consigne: txt(p, 'consigne'),
  planB: txt(p, 'planB')
});

/**
 * Les séances qui voyagent : celles de la période, sans les compétitions ni les journées tests.
 * @param {Element[]} prevues
 * @param {number} de
 * @param {number} a
 */
const dansPeriode = (prevues, de, a) =>
  prevues.filter(
    p =>
      !estSupprime(p) &&
      num(p, 'jour') >= de &&
      num(p, 'jour') < a &&
      !lire(p, 'sautee', false) &&
      !['competition', 'tests'].includes(txt(p, 'activite'))
  );

/**
 * @param {Element[]} prevues
 * @param {Element[]} seances
 * @param {number} de un lundi
 * @param {number} semaines
 * @param {(cle: string) => string} nomActivite
 * @param {number} [t]
 */
export function exporterSemaines(prevues, seances, de, semaines, nomActivite, t = Date.now()) {
  const a = plusJours(de, 7 * semaines),
    l = dansPeriode(prevues, de, a)
      .filter(p => !['faite', 'en-cours'].includes(statut(p, seances, t)))
      .map(p => ({ p, s: seanceDeP(p) }))
      .sort(
        (x, y) => x.s.jour - y.s.jour || MOMENTS.indexOf(/** @type {any} */ (x.s.moment)) - MOMENTS.indexOf(/** @type {any} */ (y.s.moment))
      );
  return tableau(
    ENTETES,
    l.map(({ p, s }) => [
      iso(s.jour),
      MOTS[/** @type {'matin'} */ (s.moment)] ?? '',
      nomActivite(s.activite),
      s.titre,
      s.duree || '',
      s.effort || '',
      s.etapes.join(' | '),
      s.consigne,
      s.planB,
      `${p.id}~${iso(de)}~${semaines}`
    ])
  );
}

const CHAMPS = /** @type {const} */ (['jour', 'moment', 'activite', 'titre', 'duree', 'effort', 'etapes', 'consigne', 'planB']);

/**
 * Ce qu'un tableau peut porter : une séance de l'app est coupée de la même façon avant d'être comparée (1.9.1).
 * @param {Seance} s
 * @returns {Seance}
 */
const portable = s => ({
  ...s,
  titre: s.titre.slice(0, 80).trim(),
  etapes: s.etapes
    .join(' | ')
    .split(/\s*\|\s*|\n/)
    .map(e => e.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 30),
  consigne: s.consigne.slice(0, 2000).trim(),
  planB: s.planB.slice(0, 300).trim()
});

/** @param {Seance} a @param {Seance} b */
const differences = (a, b) => CHAMPS.filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));

/**
 * Compare un tableau reçu au plan. null : ce n'est pas un tableau de séances.
 * @param {string} texte
 * @param {Element[]} prevues
 * @param {Element[]} seances
 * @param {Array<{cle: string, nom: string}>} activites les activités de l'athlète
 * @param {number} [t]
 * @returns {Lecture|null}
 */
export function lireSemaines(texte, prevues, seances, activites, t = Date.now()) {
  const l = lireLignes(texte),
    c = l ? colonnes(l[0], NOMS, ['jour', 'activite']) : null;
  if (!l || !c) return null;
  const parNom = new Map(activites.map(a => [simple(a.nom), a.cle])),
    parId = new Map(prevues.filter(p => !estSupprime(p)).map(p => [p.id, p]));
  /** @type {Lecture} */ const out = { changements: [], incomprises: [], faites: 0, pareilles: 0, de: 0, a: 0 };
  const vus = new Set(),
    finie = (/** @type {Element} */ p) => ['faite', 'en-cours'].includes(statut(p, seances, t));
  for (let i = 1; i < Math.min(l.length, 500); i++) {
    const x = (/** @type {string} */ k) => (k in c ? (l[i][c[k]] ?? '') : ''),
      [id, debut, sem] = x('repere').split('~');
    const d = debut ? lireJour(debut) : null,
      n = Number(sem);
    if (d !== null && Number.isInteger(n) && n > 0 && n <= 12) {
      out.de = out.de ? Math.min(out.de, d) : d;
      out.a = Math.max(out.a, plusJours(d, 7 * n));
    }
    // une ligne recopiée garde le repère de l'autre
    const p = parId.get(id ?? '');
    if (p) {
      if (vus.has(p.id)) {
        non(i, 'repere');
        continue;
      }
      vus.add(p.id);
    }
    if (p && finie(p)) {
      out.faites++;
      continue;
    }
    if (id && !p && /^[0-9A-Z]{20,30}$/.test(id) && debut) {
      non(i, 'repere');
      continue;
    }
    const jour = lireJour(x('jour')),
      act = parNom.get(simple(x('activite'))),
      duree = x('duree') ? lireMinutes(x('duree')) : 0,
      effort = x('effort') ? lireNombre(x('effort')) : 0,
      mo = simple(x('moment')),
      moment = !mo ? '' : MOMENTS.find(m => simple(MOTS[m]) === mo);
    if (jour === null) {
      non(i, 'jour');
      continue;
    }
    if (!act) {
      non(i, 'activite');
      continue;
    }
    if (duree === null) {
      non(i, 'duree');
      continue;
    }
    if (effort === null || !Number.isInteger(effort) || effort < 0 || effort > 10) {
      non(i, 'effort');
      continue;
    }
    if (moment === undefined) {
      non(i, 'moment');
      continue;
    }
    /** @type {Seance} */
    const apres = {
      jour,
      moment,
      activite: act,
      titre: x('titre').slice(0, 80),
      duree,
      effort,
      etapes: x('etapes')
        .split(/\s*\|\s*|\n/)
        .map(e => e.trim().slice(0, 200))
        .filter(Boolean)
        .slice(0, 30),
      consigne: x('consigne').slice(0, 2000),
      planB: x('planB').slice(0, 300)
    };
    if (!p) {
      out.changements.push({ type: 'neuve', p: null, avant: null, apres, champs: [] });
      continue;
    }
    const avant = seanceDeP(p),
      champs = differences(portable(avant), portable(apres));
    if (champs.length) out.changements.push({ type: 'change', p, avant, apres, champs });
    else out.pareilles++;
  }
  // une séance de la période, encore à faire, qui n'est plus dans le tableau
  if (out.de)
    for (const p of dansPeriode(prevues, out.de, out.a))
      if (!vus.has(p.id) && !finie(p) && num(p, 'jour') >= minuit(t))
        out.changements.push({ type: 'retirer', p, avant: seanceDeP(p), apres: null, champs: [] });
  out.changements.sort((a, b) => (a.avant ?? /** @type {Seance} */ (a.apres)).jour - (b.avant ?? /** @type {Seance} */ (b.apres)).jour);
  return out;
  /** @param {number} i @param {Lecture['incomprises'][number]['raison']} raison */
  function non(i, raison) {
    out.incomprises.push({
      ligne: i + 1,
      texte: /** @type {string[][]} */ (l)[i].slice(0, 5).filter(Boolean).join(' · ').slice(0, 160),
      raison
    });
  }
}

/**
 * Ce qui s'écrit pour une séance acceptée ; une séance en parties le reste si ses étapes n'ont pas changé.
 * @param {Changement} c
 * @param {string} coach
 */
export function aEcrireSeance(c, coach) {
  const s = /** @type {Seance} */ (c.apres),
    etapes = !c.avant || c.champs.includes('etapes');
  return {
    jour: s.jour,
    activite: s.activite,
    titre: s.titre,
    duree: s.duree,
    effort: s.effort,
    consigne: s.consigne,
    planB: s.planB,
    source: 'coach',
    coach,
    ...(s.moment || c.champs.includes('moment') ? { moment: s.moment } : {}),
    ...(etapes ? { etapes: s.etapes, ...(c.p && /** @type {unknown[]} */ (lire(c.p, 'parties', [])).length ? { parties: [] } : {}) } : {}),
    ...(c.champs.includes('jour') ? { deplacee: true } : {})
  };
}

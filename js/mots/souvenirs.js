// Le titre d'une séance, d'une entrée et d'un moment fort.

import { duree } from '../noyau/calculs.js';
import { ecrire, valeurs } from '../noyau/capacites.js';
import { estCompetition } from '../noyau/competition.js';
import { cleReussite, reussites, vivants } from '../noyau/memoire.js';
import { lire } from '../noyau/modele.js';
import { T } from '../textes.js';
import { nomActivite } from './activites.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/memoire.js').SorteEntree} SorteEntree */
/** @typedef {import('../noyau/memoire.js').Moment} Moment */
/** @typedef {import('../noyau/memoire.js').Donnees} Donnees */
/** @typedef {import('../noyau/memoire.js').Reussite} Reussite */

/**
 * Titre d'une séance : son activité et son lieu (ou le nom de la compétition).
 * @param {Element} s
 * @param {Donnees['trouver']} trouver
 */
export function titreSeance(s, trouver) {
  if (estCompetition(s)) return String(lire(s, 'titre', '')) || T.competition.sansNom;
  const lieu = trouver(String(lire(s, 'salle', '')));
  return [nomActivite(String(lire(s, 'activite', 'bloc')), trouver), lieu ? String(lire(lieu, 'nom', '')) : ''].filter(Boolean).join(' · ');
}

/**
 * Les moments forts, du plus récent au plus ancien (Q262, Q381). L'app marque seule des faits : une nouvelle meilleure
 * cote (une par jour au plus ; le premier jour sert de départ), la première croix en falaise, un objectif confirmé,
 * un record à un test, une compétition. L'athlète ajoute les siens (★).
 * @param {Donnees} x @param {Reussite[]} [reus]
 * @returns {{moments: Moment[], otes: Moment[]}} otes : ceux qu'il a retirés
 */
export function momentsForts(x, reus = reussites(x)) {
  const M = T.memoire.moments;
  /** @type {Moment[]} */
  const app = [];
  /** @type {Map<string, {max: number, jour: string, avant: number, m: Moment|null}>} */
  const best = new Map();
  for (const r of reus) {
    const k = cleReussite(r),
      jour = new Date(r.t).toDateString();
    let b = best.get(k);
    if (!b) {
      b = { max: r.r, jour, avant: -1, m: null };
      best.set(k, b);
      if (r.falaise)
        app.push({ cle: `croix:${r.d}`, t: r.t, sorte: 'croix', titre: M.croix(r.d, r.eq), source: r.seance, app: true, sante: false });
      continue;
    }
    if (jour !== b.jour) {
      b.jour = jour;
      b.avant = b.max;
      b.m = null;
    }
    if (r.r <= b.max) continue;
    b.max = r.r;
    if (b.avant < 0) continue; // encore le premier jour
    const m = {
      cle: `cote:${k}:${r.eq}`,
      t: r.t,
      sorte: /** @type {const} */ ('cote'),
      titre: M.cote(r.d, r.eq, r.falaise),
      source: r.seance,
      app: true,
      sante: false
    };
    if (b.m) Object.assign(b.m, m);
    else {
      b.m = m;
      app.push(m);
    }
  }
  for (const o of vivants(x.objectifs)) {
    const t = Number(lire(o, 'atteintLe', 0));
    if (t && !lire(o, 'abandonne', false))
      app.push({
        cle: `objectif:${o.id}`,
        t,
        sorte: 'objectif',
        titre: M.objectif(String(lire(o, 'titre', ''))),
        source: o.id,
        app: true,
        sante: false
      });
  }
  for (const test of x.tests) {
    if (test.cle === 'fc') continue; // une fréquence cardiaque n'est pas un record
    const vs = valeurs(test.nom, x.mesures);
    let mieux = vs[0]?.v;
    for (const v of vs.slice(1))
      if (test.sens === 'bas' ? v.v < mieux : v.v > mieux) {
        mieux = v.v;
        app.push({
          cle: `test:${v.id}`,
          t: v.date,
          sorte: 'test',
          titre: M.test(test.nom, ecrire(v.v, test.unite)),
          source: v.id,
          app: true,
          sante: true
        });
      }
  }
  for (const s of vivants(x.seances))
    if (estCompetition(s) && lire(s, 'fin', 0))
      app.push({
        cle: `competition:${s.id}`,
        t: Number(lire(s, 'debut', 0)),
        sorte: 'competition',
        titre: M.competition(titreSeance(s, x.trouver), Number(lire(s, 'rang', 0))),
        source: s.id,
        app: true,
        sante: false
      });
  const otes = new Set(
    vivants(x.moments)
      .filter(m => lire(m, 'ote', false))
      .map(m => String(lire(m, 'cle', '')))
  );
  /** @type {Moment[]} */
  const siens = [
    ...vivants(x.seances)
      .filter(s => lire(s, 'etoile', false) && !estCompetition(s))
      .map(s => ({
        cle: `seance:${s.id}`,
        t: Number(lire(s, 'debut', 0)),
        sorte: /** @type {const} */ ('seance'),
        titre: titreSeance(s, x.trouver),
        source: s.id,
        app: false,
        sante: false
      })),
    ...vivants(x.entrees)
      .filter(e => lire(e, 'etoile', false))
      .map(e => ({
        cle: `entree:${e.id}`,
        t: Number(lire(e, 'date', 0)),
        sorte: /** @type {const} */ ('entree'),
        titre: titreEntree(e),
        source: e.id,
        app: false,
        sante: true
      }))
  ];
  const tri = (/** @type {Moment[]} */ l) => l.sort((a, b) => b.t - a.t || a.cle.localeCompare(b.cle));
  return { moments: tri([...app.filter(m => !otes.has(m.cle)), ...siens]), otes: tri(app.filter(m => otes.has(m.cle))) };
}

/** « Lecture · L'escalade, un art ». @param {Element} e */
export function titreEntree(e) {
  const s = T.memoire.sortes[/** @type {SorteEntree} */ (String(lire(e, 'sorte', 'reflexion')))] ?? '';
  return [s, String(lire(e, 'titre', ''))].filter(Boolean).join(' · ');
}

/** Ce que des séances ont appris, écrit dans leur bilan. @param {Element[]} l */
const appris = l =>
  l
    .filter(s => String(lire(s, 'appris', '')).trim())
    .map(s => ({
      id: s.id,
      seance: true,
      texte: String(lire(s, 'appris', '')).trim(),
      titre: T.memoire.seanceDe(T.seance.activites[/** @type {'bloc'} */ (String(lire(s, 'activite', '')))] ?? T.memoire.autreActivite),
      t: Number(lire(s, 'debut', 0))
    }));

/**
 * Le résumé d'une période (Q382) : séances finies, temps, meilleure cote par discipline et par lieu, moments forts,
 * « ce que j'en garde ».
 * @param {{seances: Element[], entrees: Element[], reussites: Reussite[], moments: Moment[]}} x @param {number} de @param {number} a exclu
 */
export function resumer(x, de, a) {
  const dans = (/** @type {number} */ t) => t >= de && t < a;
  const seances = vivants(x.seances)
    .filter(s => lire(s, 'fin', 0) && dans(Number(lire(s, 'debut', 0))))
    .sort((p, q) => Number(lire(p, 'debut', 0)) - Number(lire(q, 'debut', 0)));
  /** @type {Map<string, Reussite>} */
  const m = new Map();
  for (const r of x.reussites)
    if (dans(r.t)) {
      const k = cleReussite(r);
      const d = m.get(k);
      if (!d || r.r > d.r) m.set(k, r);
    }
  const entrees = vivants(x.entrees)
    .filter(e => dans(Number(lire(e, 'date', 0))))
    .sort((p, q) => Number(lire(p, 'date', 0)) - Number(lire(q, 'date', 0)));
  return {
    de,
    a,
    seances: seances.length,
    temps: seances.reduce((n, s) => n + duree(s), 0),
    activites: seances.map(s => String(lire(s, 'activite', ''))),
    competitions: seances.filter(estCompetition).length,
    entrees: entrees.length,
    meilleures: ['bloc:salle', 'voie:salle', 'bloc:falaise', 'voie:falaise'].flatMap(k => {
      const r = m.get(k);
      return r ? [{ d: r.d, falaise: r.falaise, eq: r.eq }] : [];
    }),
    moments: x.moments.filter(k => dans(k.t)),
    gardes: [
      ...appris(seances),
      ...entrees
        .filter(e => String(lire(e, 'garde', '')).trim())

        .map(e => ({
          id: e.id,
          seance: false,
          texte: String(lire(e, 'garde', '')).trim(),
          titre: titreEntree(e),
          t: Number(lire(e, 'date', 0))
        }))
    ].sort((p, q) => p.t - q.t)
  };
}

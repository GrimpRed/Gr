// « Décaler la suite » (Gᴿ 1.5.1, Q447, toile page 30, N8) : malade, en voyage, en vacances, les séances à venir d'un
// cycle reculent toutes ensemble. Aucun DOM ; rien n'est écrit ici.
//
// Les séances faites, sautées ou passées ne bougent pas. Les semaines vides entrent dans le cycle, à l'endroit de la
// coupure ; le cycle suivant du même plan recule s'il serait mordu. Les dates des objectifs ne changent jamais seules.

import { JOUR, lundi, minuit, plusJours, prochainLundi } from './dates.js';
import { semainesNeuves } from './grille.js';
import { lire } from './modele.js';
import { etendre } from './parties.js';
import { finCycle, genreCycle, statut } from './plan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {{el: Element, valeurs: Record<string, unknown>}} Changement */

const num = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;

const decalerJour = (/** @type {number} */ t, /** @type {number} */ n) => plusJours(t, 7 * n);

/**
 * @param {Element} c
 * @param {{prevues: Element[], seances: Element[], cycles: Element[], semaines: number, depuis: 'aujourdhui'|'lundi', maintenant?:
 * number}} x prevues, seances, cycles : tous ceux du carnet
 */
export function decalage(c, x) {
  const t = x.maintenant ?? Date.now(),
    n = Math.max(1, Math.round(x.semaines)),
    depuis = x.depuis === 'lundi' ? prochainLundi(t) : minuit(t);
  const debut = num(c, 'debut'),
    taille = num(c, 'semaines'),
    avenir = genreCycle(c, t) === 'avenir' || debut >= depuis;
  const mobile = (/** @type {Element} */ p) => ['avenir', 'aujourdhui'].includes(statut(p, x.seances, t));
  const siennes = (/** @type {Element} */ cy) => x.prevues.filter(p => lire(p, 'cycle', '') === cy.id && mobile(p));
  const bougent = siennes(c)
    .filter(p => avenir || num(p, 'jour') >= depuis)
    .sort((a, b) => num(a, 'jour') - num(b, 'jour'));
  /** @type {Changement[]} */
  const changements = [];
  let fin = finCycle(c);
  if (avenir) {
    // pas encore commencé : il recule en entier
    changements.push(
      { el: c, valeurs: { debut: decalerJour(debut, n) } },
      ...bougent.map(p => ({ el: p, valeurs: { jour: decalerJour(num(p, 'jour'), n) } }))
    );
  } else {
    const k = Math.max(0, Math.min(taille, Math.round((lundi(depuis) - debut) / (7 * JOUR)))),
      entiere = lundi(depuis) === depuis;
    // la semaine coupée garde sa place pour ce qui est déjà fait ; ce qui reste recommence n semaines plus loin
    const phases = [.../** @type {string[]} */ (lire(c, 'phases', []))],
      vides = Array(entiere ? n : n - 1).fill('respiration');
    const nouvelles = entiere
      ? [...phases.slice(0, k), ...vides, ...phases.slice(k)]
      : [...phases.slice(0, k + 1), ...vides, ...phases.slice(k)];
    const exceptions = /** @type {Record<string, unknown>} */ (lire(c, 'exceptions', {}));
    /** @type {Record<string, unknown>} */
    const deplacees = {};
    for (const [cle, v] of Object.entries(exceptions)) {
      const [w, ...reste] = cle.split('|'),
        i = Number(w);
      if (i < k || (i === k && !entiere)) deplacees[cle] = v;
      if (i >= k) deplacees[[i + n, ...reste].join('|')] = v;
    }
    // 1.9.1 : les semaines sans une séance (la grille) reculent avec les autres ; les semaines ajoutées restent vides
    const absentes = /** @type {string[]} */ (lire(c, 'absentes', [])),
      reculees = absentes.flatMap(cle => {
        const [w, ...reste] = cle.split('|'),
          i = Number(w);
        return [...(i < k || (i === k && !entiere) ? [cle] : []), ...(i >= k ? [[i + n, ...reste].join('|')] : [])];
      });
    const grille = /** @type {any} */ ({
      jours: lire(c, 'jours', {}),
      seances: lire(c, 'seances', {}),
      exceptions: deplacees,
      phases: nouvelles,
      absentes: reculees
    });
    if (absentes.length)
      semainesNeuves(
        grille,
        Array.from({ length: entiere ? n : n - 1 }, (_, i) => k + i + (entiere ? 0 : 1))
      );
    // 1.6 : le dosage par semaine s'ouvre au même endroit ; les semaines vides reprennent le nombre de la semaine d'après
    const seances = /** @type {Record<string, import('./plan.js').Gabarit>} */ (lire(c, 'seances', {})),
      avecParties = Object.values(seances).some(g => g.parties?.length);
    const ouvrir = (/** @type {number[]} */ l) => {
      if (l.length < 2) return l;
      const d = etendre(l, taille),
        i = Math.min(k, taille - 1);
      return [...d.slice(0, k), ...Array(n).fill(d[i]), ...d.slice(k)];
    };
    const dosees = Object.fromEntries(
      Object.entries(seances).map(([cle, g]) => [
        cle,
        g.parties?.length ? { ...g, parties: g.parties.map(p => ({ ...p, lignes: p.lignes.map(l => ({ ...l, n: ouvrir(l.n) })) })) } : g
      ])
    );
    changements.push({
      el: c,
      valeurs: {
        semaines: taille + n,
        phases: nouvelles,
        exceptions: deplacees,
        ...(absentes.length ? { absentes: grille.absentes } : {}),
        ...(avecParties ? { seances: dosees } : {})
      }
    });
    for (const p of bougent) {
      const [w, ...reste] = String(lire(p, 'cle', '')).split('|'),
        s = num(p, 'semaine');
      changements.push({
        el: p,
        valeurs: {
          jour: decalerJour(num(p, 'jour'), n),
          semaine: s + n,
          ...(reste.length ? { cle: [Number(w) + n, ...reste].join('|') } : {})
        }
      });
    }
  }
  const avant = fin;
  fin = decalerJour(fin, n);
  // les cycles d'après, dans le même plan : juste ce qu'il faut pour ne pas se chevaucher
  const meme = (/** @type {Element} */ y) =>
    y.id !== c.id &&
    String(lire(y, 'source', 'moi')) === String(lire(c, 'source', 'moi')) &&
    String(lire(y, 'coach', '')) === String(lire(c, 'coach', ''));
  /** @type {Array<{cycle: Element, avant: number, apres: number, semaines: number}>} */
  const suivants = [];
  let limite = fin,
    plancher = avant;
  for (const y of x.cycles
    .filter(z => meme(z) && genreCycle(z, t) === 'avenir' && num(z, 'debut') >= avant)
    .sort((a, b) => num(a, 'debut') - num(b, 'debut'))) {
    const d = num(y, 'debut');
    if (d < plancher) continue;
    const m = Math.ceil((limite - d) / (7 * JOUR) - 0.1);
    if (m <= 0) break;
    suivants.push({ cycle: y, avant: d, apres: decalerJour(d, m), semaines: m });
    changements.push(
      { el: y, valeurs: { debut: decalerJour(d, m) } },
      ...siennes(y).map(p => ({ el: p, valeurs: { jour: decalerJour(num(p, 'jour'), m) } }))
    );
    plancher = finCycle(y);
    limite = decalerJour(finCycle(y), m);
  }
  return {
    n,
    depuis,
    bougent: bougent.length,
    prochaine: bougent[0] ? { avant: num(bougent[0], 'jour'), apres: decalerJour(num(bougent[0], 'jour'), n) } : null,
    fin: { avant, apres: fin },
    suivants,
    changements
  };
}

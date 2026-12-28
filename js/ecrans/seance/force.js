// Noter la force (Gᴿ 1.9, PR2). Cocher suffit toujours. Sous un exercice coché, la dernière fois est en gris : un toucher la
// confirme, ✎ la change à la roue ; sans confirmation, rien n'est gardé. La fiche de l'exercice montre la courbe et la meilleure
// fois, et ce que l'exercice compte.

import * as K from '../../noyau/charges.js';
import { date } from '../../noyau/dates.js';
import { ficheCitee, mesFiches } from '../../noyau/fiches.js';
import { lire } from '../../noyau/modele.js';
import { etapesDe } from '../../noyau/plan.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { courbe } from '../commun/graphes.js';
import { mesDeparts, mesSeances, touteLaCarriere } from '../commun/mesdonnees.js';
import { nombres, roueEnLigne } from '../commun/roue.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/fiches.js').FicheSuivie} FicheSuivie */
/** @typedef {K.Serie} Serie */

const X = T.force;

/** @param {FicheSuivie} f */
export const mesureDe = f => K.mesureDe(f, mesDeparts().kilos);

const jourCourt = (/** @type {number} */ t) =>
  date(t, { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });

/**
 * Écrit les séries d'une étape ; une liste vide les retire.
 * @param {string} idSeance
 * @param {number} i
 * @param {Serie[]} l
 */
async function garder(idSeance, i, l) {
  const s = coffre.trouver(idSeance);
  if (!s) return;
  const tout = { .../** @type {Record<string, unknown>} */ (lire(s, 'series', {})) };
  if (l.length) tout[i] = K.nettoyer(K.regrouper(l));
  else delete tout[i];
  await changer(s, { series: tout });
}

/** Les kilos d'une roue : pas de 1 au milieu, plus larges aux bords. */
const KILOS = (() => {
  const l = [];
  for (let k = -60; k <= 150; k += k < -20 || k >= 60 ? 2.5 : 0.5) l.push(k);
  return l.map(k => ({ v: k, t: k === 0 ? '0 kg' : `${k > 0 ? '+' : '−'}${String(Math.abs(k)).replace('.', ',')} kg` }));
})();

const SECONDES = [...nombres(1, 60).map(x => x.v), ...nombres(65, 180, 5).map(x => x.v), ...nombres(190, 600, 10).map(x => x.v)].map(v => ({
  v,
  t: `${v} s`
}));

/** La valeur de la roue la plus proche. @param {Array<{v: number}>} l @param {number} v */
const proche = (l, v) => l.reduce((a, b) => (Math.abs(b.v - v) < Math.abs(a.v - v) ? b : a)).v;

/**
 * @param {string} nom
 * @param {K.Mesure} m
 * @param {Serie[]} depart
 * @param {(l: Serie[]) => void|Promise<void>} fini
 */
function panneauSeries(nom, m, depart, fini) {
  const cotes = /** @type {Array<'g'|'d'|undefined>} */ (m.cotes ? ['g', 'd'] : [undefined]);
  /** @type {Map<string, Serie[]>} */
  const l = new Map(
    cotes.map(c => [
      c ?? '',
      (depart.filter(x => (x.cote ?? '') === (c ?? '')).length ? depart.filter(x => (x.cote ?? '') === (c ?? '')) : depart.slice(0, 1)).map(
        x => ({ s: x.s, v: x.v, ...(m.kilos ? { kg: x.kg ?? 0 } : {}) })
      )
    ])
  );
  let separees = [...l.values()].some(x => x.length > 1);
  const uneParUne = (/** @type {Serie[]} */ g) =>
    g.flatMap(x => Array.from({ length: x.s }, () => ({ ...x, s: 1 }))).slice(0, K.BORNES.s[1]);
  // 1.9.1 : « 8 / 8 / 6 » est gardé en « 2 × 8, 1 × 6 » : trois lignes, pas deux
  if (separees) for (const [c, g] of l) l.set(c, uneParUne(g));
  panneau(nom, fermer => {
    const zone = h('div.zone-regle');
    const dessiner = () =>
      zone.replaceChildren(
        h(
          'div.segments',
          { role: 'group', 'aria-label': X.series },
          ...[false, true].map(v =>
            h(
              'button',
              {
                'aria-pressed': String(separees === v),
                'data-nom': v ? 'separees' : 'pareilles',
                on: {
                  click: () => {
                    separees = v;
                    for (const [c, g] of l) l.set(c, v ? uneParUne(g) : [{ ...g[0], s: g.reduce((n, x) => n + x.s, 0) }]);
                    dessiner();
                  }
                }
              },
              v ? X.separees : X.pareilles
            )
          )
        ),
        ...cotes
          .flatMap(c => {
            const g = /** @type {Serie[]} */ (l.get(c ?? ''));
            return [
              c && h('span.etiquette', T.seance.cotes[c === 'g' ? 'gauche' : 'droite']),
              ...g.map((x, i) =>
                h(
                  'div.une-serie',
                  separees && h('span.num-serie', String(i + 1)),
                  roueEnLigne(
                    `${nom}${c ? ` ${c}` : ''} ${separees ? i + 1 : ''}`,
                    [
                      ...(separees ? [] : [{ valeurs: nombres(...K.BORNES.s), choix: x.s }]),
                      m.compte === 'duree'
                        ? { valeurs: SECONDES, choix: proche(SECONDES, x.v) }
                        : { valeurs: nombres(...K.BORNES.reps), choix: x.v },
                      ...(m.kilos ? [{ valeurs: KILOS, choix: proche(KILOS, x.kg ?? 0) }] : [])
                    ],
                    v => {
                      const n = v.map(Number);
                      g[i] = { s: separees ? 1 : n[0], v: n[separees ? 0 : 1], ...(m.kilos ? { kg: n[separees ? 1 : 2] } : {}) };
                    },
                    {
                      entetes: separees
                        ? undefined
                        : [X.nSeries, m.compte === 'duree' ? X.secondes : X.reps, ...(m.kilos ? [X.kilos] : [])],
                      nom: `series-${c ?? 'x'}-${i}`
                    }
                  )
                )
              ),
              separees &&
                h(
                  'div.rangee.deux',
                  h(
                    'button.btn',
                    {
                      disabled: g.length < 2,
                      on: {
                        click: () => {
                          g.pop();
                          dessiner();
                        }
                      }
                    },
                    X.moinsSerie
                  ),
                  h(
                    'button.btn',
                    {
                      'data-nom': 'plus-serie',
                      disabled: g.length > 29,
                      on: {
                        click: () => {
                          g.push({ ...g[g.length - 1] });
                          dessiner();
                        }
                      }
                    },
                    X.plusSerie
                  )
                )
            ];
          })
          .filter(x => x instanceof Node)
      );
    dessiner();
    return [
      zone,
      m.kilos && h('p.petit', { style: 'margin:0' }, X.kilosAide),
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-series',
          on: {
            click: async () => {
              fermer();
              await fini(cotes.flatMap(c => /** @type {Serie[]} */ (l.get(c ?? '')).map(x => ({ ...x, ...(c ? { cote: c } : {}) }))));
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

/** Les fiches, sans relire les séances. */
const fiches = () => mesFiches(coffre.liste('fiche'), []);

/**
 * La ligne sous un exercice coché ; null si l'exercice ne compte rien.
 * @param {Element} seance
 * @param {number} i l'étape
 * @param {string} etape
 * @param {() => void} apres
 */
export function ligneForce(seance, i, etape, apres) {
  const f = ficheCitee(etape, fiches());
  if (!f) return null;
  const m = mesureDe(f);
  if (!m.compte) return null;
  const s = coffre.trouver(seance.id) ?? seance,
    faites = K.seriesDe(s, i),
    t = Number(lire(s, 'debut', 0));
  const avant = K.performances(
    mesSeances().filter(x => x.id !== s.id && Number(lire(x, 'debut', 0)) <= t),
    [f.nom]
  ).at(-1);
  const dose = K.lireDose(etape) ?? K.lireDose(f.dose),
    propose = avant ? K.nettoyer(avant.series) : dose ? [dose] : [],
    depart = faites.length ? faites : propose.length ? propose : [{ s: 3, v: m.compte === 'duree' ? 30 : 8 }];
  const ouvrir = () =>
    panneauSeries(f.nom, m, depart, async l => {
      await garder(s.id, i, l);
      apres();
    });
  const cote = propose.some(x => x.cote) === m.cotes; // des séries sans côté ne se confirment pas pour un exercice à deux côtés
  return h(
    'div.ligne-force',
    { 'data-force': String(i), class: faites.length ? 'notee' : '' },
    faites.length
      ? h('span.series', h('b', K.ecrireSeries(faites, m)))
      : propose.length && cote
        ? h(
            'button.series.grise',
            {
              'data-nom': 'confirmer-series',
              'aria-label': X.confirmer(K.ecrireSeries(propose, m)),
              on: {
                click: async () => {
                  await garder(
                    s.id,
                    i,
                    propose.map(x => ({ ...x, ...(m.kilos ? {} : { kg: undefined }) }))
                  );
                  apres();
                }
              }
            },
            h('span', K.ecrireSeries(propose, m)),
            h('span.petit', avant ? X.derniere(jourCourt(avant.t)) : X.prevu)
          )
        : h('span.series.petit', X.rien),
    h('button.crayon', { 'data-nom': 'changer-series', 'aria-label': X.changer(f.nom), on: { click: ouvrir } }, '✎')
  );
}

/**
 * Ce qui a été fait en force pendant une séance finie, à compléter ou à corriger (bilan, séance passée).
 * @param {Element} seance
 * @param {() => void} apres
 */
export function carteForce(seance, apres) {
  const s = coffre.trouver(seance.id) ?? seance,
    etapes = etapesDe(s),
    l = /** @type {number[]} */ (lire(s, 'etapesFaites', []))
      .filter(i => etapes[i])
      .sort((a, b) => a - b)
      .map(i => {
        const x = ligneForce(s, i, etapes[i], apres);
        return x ? h('div.une-force', h('span', ficheCitee(etapes[i], fiches())?.nom ?? ''), x) : null;
      })
      .filter(x => x !== null);
  return l.length ? h('section.carte', { 'data-nom': 'ma-force' }, h('h2', X.titre), ...l) : null;
}

/**
 * « Ma progression » et « Ce que je compte », sur la fiche d'un exercice.
 * @param {FicheSuivie} f
 * @param {(v: Record<string, unknown>) => Promise<void>} suivre
 * @param {() => void} ici
 */
export function cartesProgression(f, suivre, ici) {
  touteLaCarriere('[data-nom="fiche"]', ici);
  const m = mesureDe(f),
    l = K.performances(mesSeances(), [f.nom]),
    mieux = K.meilleure(l, m),
    c = K.courbeDe(l, m),
    v = c.pts.map(p => p.v);
  const mettre = async (/** @type {Partial<K.Mesure>} */ x) => {
    await suivre({ compter: { ...m, ...x } });
    ici();
  };
  const inter = (/** @type {'kilos'|'cotes'} */ k) =>
    h(
      'button.ligne',
      { role: 'switch', 'aria-checked': String(m[k]), 'data-nom': `compter-${k}`, on: { click: () => mettre({ [k]: !m[k] }) } },
      h('span.lib', X[k], h('span.petit', X.aides[k])),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    );
  return [
    m.compte &&
      l.length > 0 &&
      h(
        'section.carte',
        { 'data-nom': 'progression' },
        h('h2', X.progression, h('span.petit', X.nFois(l.length))),
        h(
          'div.grande-valeur',
          h('b', K.ecrireSeries(l[l.length - 1].series, m)),
          h(
            'span.petit',
            [X.le(jourCourt(l[l.length - 1].t)), mieux ? X.mieux(K.ecrireSeries(mieux.series, m), jourCourt(mieux.t)) : '']
              .filter(Boolean)
              .join(' · ')
          )
        ),
        c.pts.length > 1 &&
          courbe(c.pts, { min: Math.min(...v), max: Math.max(...v), classe: 'tests', haut: 90, aria: X.courbe(f.nom, v.join(', ')) }),
        c.pts.length > 1 && h('span.petit', c.kg ? X.courbeKg : m.compte === 'duree' ? X.courbeS : X.courbeReps),
        h(
          'div.lignes.lignes-plates',
          ...[...l]
            .reverse()
            .slice(0, 8)
            .map(p => h('div.ligne', h('span.lib', jourCourt(p.t)), h('b', K.ecrireSeries(p.series, m))))
        )
      ),
    h(
      'section.carte',
      { 'data-nom': 'compter' },
      h('h2', X.compter),
      h(
        'div.segments',
        { role: 'group', 'aria-label': X.compter },
        .../** @type {const} */ (['reps', 'duree', '']).map(k =>
          h(
            'button',
            { 'aria-pressed': String(m.compte === k), 'data-compte': k || 'rien', on: { click: () => mettre({ compte: k }) } },
            X.comptes[k || 'rien']
          )
        )
      ),
      m.compte && h('div.lignes.lignes-plates', inter('kilos'), inter('cotes'))
    )
  ].filter(x => x instanceof Node);
}

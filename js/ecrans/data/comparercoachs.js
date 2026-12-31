// Trois périodes côte à côte.

import { hm } from '../../noyau/calculs.js';
import { valeurs } from '../../noyau/capacites.js';
import * as K from '../../noyau/coachs.js';
import { depuisIso } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { mesCycles, mesEpisodes, mesMesures, mesPrevues, mesTests, monProfil } from '../commun/mesdonnees.js';
import { analyse, info, un } from './analyse.js';
import { duAu, etat, nomPeriode } from './coachcommun.js';

/** @typedef {import('../../noyau/coachs.js').Periode} Periode */

const C = T.coachs;

/** @param {Periode[]} l @param {() => void} ici @returns {Node[]} */
export function cartesComparaison(l, ici) {
  const parties = l.filter(p => p.de < Date.now());
  if (!parties.length) return [];
  const gardees = (etat.choisies ?? []).filter(i => parties.some(p => p.id === i));
  const ids = gardees.length ? gardees : K.parDefaut(parties);
  const ps = parties.filter(p => ids.includes(p.id));
  const x = analyse(),
    mesures = mesMesures(),
    tests = mesTests();
  const test = tests.find(t => t.nom === etat.test) ?? K.testParDefaut(tests, mesures, ps);
  const dg = String(lire(/** @type {any} */ (monProfil() ?? { champs: {} }), 'debutGrimpe', '')),
    debutGrimpe = /^\d{4}-\d{2}$/.test(dg) ? depuisIso(`${dg}-01`) : 0;
  const donnees = {
    bloc: x.chrono('bloc', 'salle'),
    voie: x.chrono('voie', 'salle'),
    faits: x.faits,
    prevues: mesPrevues(),
    mesures,
    episodes: mesEpisodes(),
    cycles: mesCycles(),
    debutGrimpe,
    test,
    toutes: l
  };
  const fs = ps.map(p => ({ p, f: K.faitsPeriode(p, donnees) }));
  const L = C.lignes;
  /**
   * @param {string} nom
   * @param {string} lib
   * @param {(f: ReturnType<typeof K.faitsPeriode>) => string|null|Array<Node|string>} f
   */
  const ligne = (nom, lib, f) => {
    const vals = fs.map(y => f(y.f));
    if (vals.every(v => v === null)) return null;
    return h(
      'div.ligne-comparer',
      { role: 'row', 'data-ligne': nom },
      h('span.lib', { role: 'rowheader' }, lib),
      ...vals.map(v =>
        h(
          'span.valeur',
          { role: 'cell' },
          h('b', ...(v === null ? ['—'] : Array.isArray(v) ? v.slice(0, 1) : [v])),
          Array.isArray(v) && v.slice(1)
        )
      )
    );
  };
  const niveau = (/** @type {{crans: number, parMois: number, courte: boolean}|null} */ n) =>
    n && [
      C.crans(n.crans),
      h('span.petit', { class: n.courte ? 'gris' : '' }, C.parMois(`${n.parMois < 0 ? '−' : ''}${un(Math.abs(n.parMois))}`))
    ];
  const pct = (/** @type {number} */ v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}\u00A0%`;
  const avecValeurs = tests.filter(t => valeurs(t.nom, mesures).length > 1);
  const choisirTest = () =>
    panneau(C.choisirTest, fermer => [
      h(
        'div.lignes',
        ...avecValeurs.map(t =>
          h(
            'button.ligne',
            {
              'aria-pressed': String(t.nom === test?.nom),
              on: {
                click: () => {
                  etat.test = t.nom;
                  fermer();
                  ici();
                }
              }
            },
            h('span.lib', t.nom),
            t.nom === test?.nom && h('span.val.choisie', '✓')
          )
        )
      )
    ]);
  const table = h(
    'div.comparer',
    { role: 'table', 'aria-label': C.coteACote, style: `--n:${ps.length}` },
    h(
      'div.ligne-comparer.noms',
      { role: 'row' },
      ...ps.map(p =>
        h('span.valeur', { role: 'columnheader' }, h('b.nom-col', p.coach ? C.avecNom(nomPeriode(p)) : C.seul), h('span.petit', duAu(p)))
      )
    ),
    ...[
      ligne('duree', L.duree, f => C.duree(f.jours)),
      ligne('bloc', L.bloc, f => niveau(f.bloc)),
      ligne('voie', L.voie, f => niveau(f.voie)),
      test && ligne('test', L.test(test.nom), f => (f.test === null ? null : pct(f.test))),
      ligne('seances', L.seances, f => (f.seances === null ? null : un(f.seances))),
      ligne('temps', L.temps, f => (f.temps === null ? null : hm(f.temps))),
      ligne('plan', L.plan, f => (f.plan === null ? null : `${Math.round(f.plan * 100)}\u00A0%`)),
      ligne('blessures', L.blessures, f => (f.blessures === null ? null : String(f.blessures))),
      ligne('ressenti', L.ressenti, f => (f.ressenti === null ? null : C.surCinq(un(f.ressenti))))
    ].filter(n => n instanceof Node)
  );
  const phrase = (/** @type {ReturnType<typeof K.faitsPeriode>['fausse'][number]} */ z) =>
    z.code === 'blessure'
      ? C.fausse.blessure(z.n ?? 1)
      : z.code === 'chevauche' && z.avec
        ? C.fausse.chevauche(
            nomPeriode(z.avec),
            z.avec.enCours ? '' : ` (${C.cadres[/** @type {'club'} */ (z.avec.cadre)]}, ${duAu(z.avec)})`
          )
        : String(C.fausse[/** @type {'courte'} */ (z.code)]);
  const fausses = fs.filter(y => y.f.fausse.length);
  return [
    h(
      'section.carte',
      { 'data-nom': 'cote-a-cote' },
      h('div.tete-stat', h('b', C.coteACote), info(C.coteACote, C.aide)),
      parties.length > 1 &&
        h(
          'button.ligne.choix-comparer',
          {
            'data-nom': 'choisir-periodes',
            on: {
              click: () =>
                choisirPeriodes(
                  parties,
                  ps.map(p => p.id),
                  ici
                )
            }
          },
          h('span.lib', C.comparees),
          h('span.val', C.nSur(ps.length, parties.length)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
      table,
      test &&
        avecValeurs.length > 1 &&
        h(
          'button.ligne.choix-comparer',
          { 'data-nom': 'choisir-test', on: { click: choisirTest } },
          h('span.lib', C.choisirTest),
          h('span.val', test.nom),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
    ),
    ...(fausses.length
      ? [
          h(
            'section.carte.carte-fausse',
            { 'data-nom': 'fausse' },
            h('h2', C.fausseTitre),
            ...fausses.map(y => h('span', h('b', nomPeriode(y.p)), ` : ${y.f.fausse.map(phrase).join(', ')}.`)),
            h('span.petit', C.pasUnJugement)
          )
        ]
      : [])
  ];
}

/**
 * Choisir jusqu'à trois périodes.
 * @param {Periode[]} l
 * @param {string[]} ids
 * @param {() => void} ici
 */
function choisirPeriodes(l, ids, ici) {
  const v = new Set(ids);
  panneau(C.comparees, fermer => {
    const zone = h('div.lignes'),
      err = h('p.erreur', { role: 'alert' });
    const dessiner = () =>
      zone.replaceChildren(
        ...[...l].reverse().map(p =>
          h(
            'button.ligne',
            {
              role: 'checkbox',
              'aria-checked': String(v.has(p.id)),
              on: {
                click: () => {
                  err.textContent = '';
                  if (v.has(p.id)) v.delete(p.id);
                  else if (v.size >= 3) {
                    err.textContent = C.troisAuPlus;
                    return;
                  } else v.add(p.id);
                  dessiner();
                }
              }
            },
            h('span.case-periode', { 'aria-hidden': 'true' }, v.has(p.id) ? '✓' : ''),
            h(
              'span.lib',
              nomPeriode(p),
              h('span.petit', [C.cadres[/** @type {'club'} */ (p.cadre)] ?? '', duAu(p)].filter(Boolean).join(' · '))
            )
          )
        )
      );
    dessiner();
    return [
      h('p.petit', { style: 'margin:0' }, C.comparerAide),
      zone,
      err,
      h(
        'button.btn.principal',
        {
          on: {
            click: () => {
              etat.choisies = v.size ? [...v] : null;
              fermer();
              ici();
            }
          }
        },
        C.appliquer
      )
    ];
  });
}

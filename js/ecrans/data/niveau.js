// Mon niveau (Gᴿ 1.7, R46, toile page 33, Y1 et Y3) : la carte de Progrès › Évolution, et sa fiche : la courbe de toute la carrière,
// les étapes, et ce qu'il manque pour la suite. La règle du niveau reste celle de l'athlète (Q402).

import { etatObjectif } from '../../noyau/cap.js';
import { date, jm, jma, JOUR } from '../../noyau/dates.js';
import { COMMUNE, rang } from '../../noyau/echelles.js';
import { etapes } from '../../noyau/evolution.js';
import { lire } from '../../noyau/modele.js';
import * as N from '../../noyau/stats.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { contexte } from '../cap/capcommun.js';
import { afficher, h } from '../commun/dom.js';
import { listeVoir, petiteListe } from '../commun/filtres.js';
import { courbeNiveau } from '../commun/graphes.js';
import { affiche, mesObjectifs, monProfil, touteLaCarriere } from '../commun/mesdonnees.js';
import { analyse, info, maRegle } from './analyse.js';
import { coachLe, zonesCoachs } from './coachcommun.js';
import { panneauRegle } from './regleniveau.js';

/** @typedef {{lib: string, classe: string, d: 'bloc'|'voie', lieu: 'salle'|'falaise'}} Serie */

const S = T.stats;

const D = T.data;

/** Ce qu'on regarde, gardé tant que l'app tourne. */
const etat = {
  quoi: '',
  sorte: /** @type {import('../../noyau/stats.js').Raccourci} */ ('1a'),
  voir: /** @type {import('../../noyau/stats.js').Raccourci} */ ('tout')
};

/**
 * Ce que l'athlète a le plus essayé en salle.
 * @param {ReturnType<typeof analyse>} x
 * @param {number} de
 * @param {number} a
 * @returns {'bloc'|'voie'}
 */
export const principale = (x, de, a) => {
  const n = (/** @type {'bloc'|'voie'} */ d) => N.entre(N.essaisDe(x.notes, d, 'salle'), de, a).length;
  return n('voie') > n('bloc') ? 'voie' : 'bloc';
};

/**
 * Les niveaux qui existent : la salle, puis la falaise.
 * @param {ReturnType<typeof analyse>} x
 * @returns {Serie[]}
 */
export function series(x) {
  const l = /** @type {Serie[]} */ ([
    { lib: S.bloc, classe: 'bloc', d: 'bloc', lieu: 'salle' },
    { lib: S.voie, classe: 'voie', d: 'voie', lieu: 'salle' },
    { lib: S.falaise, classe: 'falaise', d: 'voie', lieu: 'falaise' },
    { lib: S.blocFalaise, classe: 'falaise', d: 'bloc', lieu: 'falaise' }
  ]);
  return l.filter(
    k => (k.lieu === 'salle' || affiche('falaise')) && x.notes.some(n => n.d === k.d && n.falaise === (k.lieu === 'falaise'))
  );
}

/** 1.9 (PR1) : les séries où quelque chose est réussi ; le niveau tenu peut encore manquer. @param {ReturnType<typeof analyse>} x */
export const connues = x => series(x).filter(k => N.plusDur(x.notes, k.d, k.lieu) !== null);

/** Où et quand le plus dur a été réussi : « Ligne Neuve · 2 mai 2026 ». @param {NonNullable<ReturnType<typeof N.plusDur>>} p */
export function ouPlusDur(p) {
  const b = p.bloc ? coffre.trouver(p.bloc) : undefined,
    s = p.seance ? coffre.trouver(p.seance) : undefined,
    lieu = coffre.trouver(String(lire(b ?? s ?? /** @type {any} */ ({ champs: {} }), 'salle', '')));
  const nom = b ? String(lire(b, 'nom', '')).trim() : '';
  return [
    nom || (lieu ? String(lire(lieu, 'nom', '')) : s ? String(lire(s, 'titre', '')) : ''),
    date(p.t, { day: 'numeric', month: 'long', ...(new Date(p.t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Le niveau tenu en quelques mots, ou ce qu'il lui manque.
 * @param {Serie} k
 * @param {ReturnType<typeof N.etatNiveau>} e
 */
const phraseTenu = (k, e) =>
  !e.cote
    ? D.tenuManque(Math.max(1, (e.manque?.sur ?? 1) - (e.manque?.n ?? 0)), k.d === 'voie')
    : e.mot === 'ancien'
      ? D.revuLe(jm(e.derniere))
      : D.tenuDepuis(lePas(e.depuis));

/**
 * Le premier objectif daté qui vise une cote plus dure.
 * @param {Serie} k
 * @param {number} r
 * @param {number} max
 */
function butDe(k, r, max) {
  const x = contexte();
  /** @type {Array<{t: number, r: number}>} */
  const l = mesObjectifs()
    .filter(o => ['encours', 'avenir'].includes(etatObjectif(o, x)) && Number(lire(o, 'echeance', 0)) > Date.now())
    .flatMap(o =>
      /** @type {Array<{type: string, cote?: string, discipline?: string, lieu?: string}>} */ (lire(o, 'criteres', []))
        .filter(c => c.type === 'cote' && c.discipline === k.d && (c.lieu === 'falaise') === (k.lieu === 'falaise'))
        .map(c => ({ t: Number(lire(o, 'echeance', 0)), r: rang(k.d, String(c.cote)) }))
    );
  return l.filter(b => b.r > r && b.t <= max).sort((a, b) => a.t - b.t || a.r - b.r)[0] ?? null;
}

const texteRegle = () => {
  const rb = maRegle('bloc'),
    rv = maRegle('voie'),
    rf = maRegle('voie', 'falaise');
  return S.niveauAide(
    `${S.bloc.toLowerCase()}, ${S.regleTexte(rb.n, rb.semaines, false)}${T.auTaux(rb.taux)}`,
    `${S.voie.toLowerCase()}, ${S.regleTexte(rv.n, rv.semaines, true)}${T.auTaux(rv.taux)} ; ${S.falaise.toLowerCase()}, ${S.regleTexte(rf.n, rf.semaines, true)}${T.auTaux(rf.taux)}`,
    N.plateauDe(monProfil())
  );
};

const lePas = (/** @type {number} */ t) =>
  new Date(t).getFullYear() === new Date().getFullYear() ? date(t, { day: 'numeric', month: 'long' }) : jma(t);

const mot = (/** @type {ReturnType<typeof N.etatNiveau>} */ e) =>
  e.mot === 'ancien' ? D.niveauAncien(e.cote, jm(e.derniere)) : D.coteDepuis(e.cote, lePas(e.depuis));

/**
 * « 6B · mars » : ce qui s'écrit au plus haut de la courbe.
 * @param {Serie} k
 * @param {Array<{t: number, r: number}>} pts
 */
function libRecord(k, pts) {
  if (!pts.length) return '';
  const p = pts.reduce((m, q) => (q.r > m.r ? q : m));
  return `${COMMUNE[k.d][p.r]} · ${date(p.t, { month: 'short', ...(new Date(p.t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })}`;
}

/**
 * 1.11 (RS11) : la courbe commence à la première séance notée quand il y a moins à montrer que la période ; au moins huit semaines.
 * @param {{de: number, a: number}} p
 * @param {ReturnType<typeof analyse>} x
 */
const depuisDebut = (p, x) => ({ de: Math.min(p.a - 56 * JOUR, Math.max(p.de, (x.faits[0]?.t ?? p.de) - 3 * JOUR)), a: p.a });

/** @param {HTMLElement} racine @param {ReturnType<typeof analyse>} x @param {() => void} retour */
export function carteMonNiveau(racine, x, retour) {
  const l = connues(x),
    k = l.find(y => y.classe + y.d === etat.quoi) ?? l[0],
    c = x.chrono(k.d, k.lieu),
    { de, a } = depuisDebut(N.periodeDe(etat.sorte, c.pas[0]?.t ?? 0), x),
    e = N.etatNiveau(c, de, a, N.plateauDe(monProfil())),
    dur = /** @type {NonNullable<ReturnType<typeof N.plusDur>>} */ (N.plusDur(x.notes, k.d, k.lieu));
  const pareil = e.cote === dur.cote;
  const but = butDe(k, e.rang, a + (a - de) * 0.75);
  return h(
    'section.carte.carte-auber.relief',
    { 'data-nom': 'niveau' },
    h(
      'div.ligne-titre-carte',
      h('b', S.monNiveau),
      petiteListe(
        'periode-niveau',
        S.periode,
        /** @type {const} */ (['3m', '1a', 'tout']).map(q => ({ k: q, lib: D.periodes[q] })),
        etat.sorte,
        q => {
          etat.sorte = /** @type {'1a'} */ (q);
          retour();
        },
        true
      )
    ),
    l.length > 1 &&
      h(
        'div.segments',
        { role: 'group', 'aria-label': S.discipline, 'data-nom': 'quoi-niveau' },
        ...l.map(y =>
          h(
            'button',
            {
              'aria-pressed': String(y === k),
              on: {
                click: () => {
                  etat.quoi = y.classe + y.d;
                  retour();
                }
              }
            },
            y.lib
          )
        )
      ),
    // 1.9 (PR1) : le plus dur réussi en très grand, le niveau tenu à côté
    // 1.11 (RS9) : les deux égaux, une seule cote ; sinon le niveau tenu a sa ligne
    h(
      'div.niveau-roi',
      { 'data-nom': 'plus-dur' },
      h('b', dur.cote),
      h('span', h('b.lib-roi', pareil ? D.plusDurEtTenu : D.plusDur), h('span', ouPlusDur(dur)), pareil && h('span', phraseTenu(k, e)))
    ),
    !pareil &&
      h(
        'div.niveau-tenu',
        { 'data-nom': 'niveau-tenu' },
        h('span.lib', D.niveauTenu),
        e.cote && h('b', e.cote),
        h('span', phraseTenu(k, e))
      ),
    e.courbe.length > 0 &&
      courbeNiveau([{ classe: k.classe, pts: e.courbe, lib: libRecord(k, e.courbe) }], {
        de,
        a,
        cotes: COMMUNE[k.d],
        aria: `${S.courbe(k.lib)}. ${mot(e)}`,
        but,
        aujourdhui: D.auj
      }),
    h(
      'button.pied-niveau',
      { 'data-nom': 'detail-niveau', on: { click: () => ecranNiveau(racine, retour) } },
      h('span.lib', D.detail),
      h('span', { 'aria-hidden': 'true' }, '›')
    )
  );
}

/** La fiche « Mon niveau » (Y3). @param {HTMLElement} racine @param {() => void} retour */
export function ecranNiveau(racine, retour) {
  const ici = () => ecranNiveau(racine, retour);
  touteLaCarriere('[data-nom="fiche-niveau"]', ici);
  const x = analyse(),
    l = connues(x);
  const premier = Math.min(...l.map(k => x.chrono(k.d, k.lieu).pas[0]?.t ?? Date.now()), Date.now()),
    { de, a } = depuisDebut(N.periodeDe(etat.voir, premier), x);
  const es = l.map(k => ({ k, e: N.etatNiveau(x.chrono(k.d, k.lieu), de, a, N.plateauDe(monProfil())) }));
  // l'échelle des voies et celle des blocs ne sont pas les mêmes : une courbe par échelle
  const dessins = /** @type {const} */ (['bloc', 'voie']).map(d => es.filter(y => y.k.d === d && y.e.courbe.length)).filter(y => y.length);
  const marches = l.flatMap(k => etapes(x.chrono(k.d, k.lieu)).map(m => ({ ...m, k }))).sort((m, n) => n.t - m.t),
    vus = etat_tous.v ? marches : marches.slice(0, 6);
  const duree = (/** @type {number} */ j) => T.coachs.duree(Math.round(j / JOUR));
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'fiche-niveau', 'data-ecran': 'niveau', 'data-barre': '1' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.monNiveau)),
      h(
        'div.contenu',
        listeVoir(
          'voir-niveau',
          /** @type {const} */ (['3m', '1a', 'tout']).map(q => ({ k: q, lib: D.voirPeriodes[q] })),
          etat.voir,
          q => {
            etat.voir = /** @type {'tout'} */ (q);
            ici();
          }
        ),
        ...dessins.map((ys, i) =>
          h(
            'section.carte.carte-auber',
            { 'data-nom': `courbe-${ys[0].k.d}` },
            courbeNiveau(
              ys.map(({ k, e }) => ({ classe: k.classe, pts: e.courbe, lib: ys.length === 1 ? libRecord(k, e.courbe) : '' })),
              {
                de,
                a,
                cotes: COMMUNE[ys[0].k.d],
                aria: ys.map(y => `${y.k.lib} : ${mot(y.e)}`).join(' ; '),
                zones: affiche('coachs') ? zonesCoachs() : []
              }
            ),
            h(
              'div.legende-stat',
              ...ys.map(({ k }) => h('span', h('span.trait-leg', { class: ys.length === 1 ? 'seule' : k.classe }), k.lib)),
              i === 0 && h('span', h('span.point-leg'), D.record)
            )
          )
        ),
        h(
          'section.carte',
          { 'data-nom': 'deux-niveaux' },
          h('h2', D.plusDur),
          ...es.map(({ k, e }) => {
            const p = /** @type {NonNullable<ReturnType<typeof N.plusDur>>} */ (N.plusDur(x.notes, k.d, k.lieu));
            return h(
              'div.ligne-dur',
              { 'data-niveau': `${k.d}-${k.lieu}` },
              h('b.cote-dur', p.cote),
              h(
                'span.lib',
                h('b', k.lib),
                h('span.petit', ouPlusDur(p)),
                h('span.petit', e.cote ? D.tenuEn(e.cote, phraseTenu(k, e)) : `${D.niveauTenu} : ${phraseTenu(k, e)}`)
              )
            );
          })
        ),
        marches.length > 0 &&
          h(
            'section.carte',
            { 'data-nom': 'etapes-niveau' },
            h('h2', D.mesEtapes),
            ...vus.map(m => {
              const co = affiche('coachs') ? coachLe(m.t) : '';
              return h(
                'div.ligne-signe',
                h(
                  'span.lib',
                  h('b', D.coteEn(m.cote, m.k.lib.toLowerCase())),
                  h(
                    'span.petit',
                    [
                      date(m.t, { day: 'numeric', month: 'long', year: 'numeric' }),
                      m.avant >= 0 ? D.apres(duree(m.t - m.depuis), COMMUNE[m.d][m.avant]) : '',
                      co ? D.avecQui(co) : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  )
                )
              );
            }),
            marches.length > vus.length &&
              h(
                'button.btn.petit-btn',
                {
                  style: 'align-self:center',
                  on: {
                    click: () => {
                      etat_tous.v = true;
                      ici();
                    }
                  }
                },
                S.autres(marches.length - vus.length)
              )
          ),
        h(
          'section.carte',
          { 'data-nom': 'suite-niveau' },
          h('div.tete-stat', h('b', D.versSuite), info(S.monNiveau, texteRegle())),
          ...es.map(({ k, e }) =>
            e.vers
              ? h(
                  'div.vers-suite',
                  { 'data-niveau': `${k.d}-${k.lieu}` },
                  h('b', `${es.length > 1 ? `${k.lib} · ` : ''}${D.prochaineCote(e.vers.cote, e.vers.n, e.vers.sur, k.d === 'voie')}`),
                  h(
                    'span.barre-obj.epaisse',
                    { 'aria-hidden': 'true' },
                    h('span', { class: k.classe, style: `width:${Math.round((e.vers.n / e.vers.sur) * 100)}%` })
                  ),
                  e.vers.taux && e.vers.pct !== null ? h('span.petit', S.versTaux(e.vers.pct, e.vers.taux).replace(/^ · /, '')) : null
                )
              : null
          ),
          ...l.map(k => {
            const g = maRegle(k.d, k.lieu);
            return h('span', `${k.lib} : ${S.regleTexte(g.n, g.semaines, k.d === 'voie')}.`);
          }),
          h('button.btn', { 'data-nom': 'ma-regle', on: { click: () => panneauRegle(x, a, ici) } }, D.reglerRegle)
        )
      )
    )
  );
}

const etat_tous = { v: false };

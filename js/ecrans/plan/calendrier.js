// Le calendrier de Plan, et déplacer une séance en touchant un jour.

import { date, debutMois, decalageMois, ecartSemaines, iso, minuit, plusJours, semainesEntre } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { C, classeAct, lettreAct, majuscule, nomCycle, nomPhase, P, pointsJour, sourceDe, titrePrevue } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesCycles, mesPrevues, mesSeances } from '../commun/mesdonnees.js';
import { deplacerVers } from './bougerprevue.js';
import { etat } from './etatplan.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./etatplan.js').Nav} Nav */

/** « Octobre 2026 » : le mois d'un calendrier s'écrit en entier (1.14, R72). @param {number} t */
export const titreMois = t => majuscule(date(t, { month: 'long', year: 'numeric' }));

/**
 * Une seule semaine : « 5 – 11 oct. 2026 », « 28 sept. – 4 oct. 2026 », « 28 déc. 2026 – 3 janv. 2027 » (1.14, R72).
 * @param {number} l lundi
 */
export function titreSemaineCal(l) {
  const f = plusJours(l, 6),
    x = new Date(l),
    y = new Date(f);
  const de =
    x.getMonth() === y.getMonth()
      ? { day: 'numeric' }
      : { day: 'numeric', month: 'short', ...(x.getFullYear() === y.getFullYear() ? {} : { year: 'numeric' }) };
  return `${date(l, /** @type {any} */ (de))} – ${date(f, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** Une semaine hors cycle, au début de sa ligne : un signe discret, qui se touche (1.14, à la place de « sem. »). */
export const signeSemaine = () => h('span.num-phase.hors', { 'aria-hidden': 'true' }, '›');

/**
 * Le titre d'un calendrier, à toucher pour montrer une semaine ou le mois (1.12, 1.14).
 * @param {string} nom
 * @param {string} titre
 * @param {boolean} ouvert
 * @param {() => void} f
 */
export const titreDeplie = (nom, titre, ouvert, f) =>
  h(
    'button.petite-liste.titre-cal',
    {
      'data-nom': nom,
      'aria-expanded': String(ouvert),
      'aria-label': `${titre}. ${ouvert ? P.uneSemaine : P.voirMois}`,
      on: { click: f }
    },
    titre,
    picto(PICTOS.chevron, { taille: 16, trait: 2.6, classe: ouvert ? 'retourne' : '' })
  );

/**
 * Le calendrier : une semaine, ou un vrai mois (1.14). La ligne d'une semaine commence par S1, S2… sur la couleur de sa phase ; la toucher choisit la
 * semaine entière (1.11, RS31), même hors cycle.
 * @param {Nav} nav @param {number} l0 premier lundi @param {number} n semaines @param {Element|undefined} aDeplacer
 */
export function calendrier(nav, l0, n, aDeplacer) {
  const auj = minuit(Date.now()),
    seances = mesSeances(),
    fin = plusJours(l0, 7 * n),
    prevues = PL.prevuesEntre(mesPrevues(), l0, fin);
  const vivantes = mesPrevues().filter(x => !['sautee', 'passee'].includes(PL.statut(x, seances)) && x.id !== aDeplacer?.id),
    depart = aDeplacer ? minuit(Number(lire(aDeplacer, 'jour', 0))) : 0;
  const conseilles = aDeplacer
    ? PL.joursConseilles(
        depart,
        new Set([...vivantes.map(x => minuit(Number(lire(x, 'jour', 0)))), ...seances.map(s => minuit(Number(lire(s, 'debut', 0))))]),
        auj
      )
    : [];
  /**
   * Q327 : plusieurs séances prévues ce jour-là → on choisit laquelle déplacer.
   * @param {Element[]} l
   * @param {number} jt
   */
  const prendre = (l, jt) => {
    const partir = (/** @type {Element} */ x) => {
      etat.deplacer = x.id;
      etat.jour = jt;
      etat.ouvert = true;
      nav.revenir();
    };
    if (l.length === 1) {
      partir(l[0]);
      return;
    }
    panneau(P.laquelle, fermer => [
      h(
        'div.lignes',
        ...l.map(x =>
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  partir(x);
                }
              }
            },
            lettreAct(String(lire(x, 'activite', 'bloc'))),
            h('span.lib', titrePrevue(x), h('span.petit', sourceDe(x).long)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      )
    ]);
  };
  const mois = etat.ouvert ? debutMois(plusJours(l0, 6)) : 0;
  const jour = (/** @type {number} */ jt) => {
    const f = seances.filter(s => minuit(Number(lire(s, 'debut', 0))) === jt),
      pr = prevues.filter(x => minuit(Number(lire(x, 'jour', 0))) === jt && !['faite', 'en-cours'].includes(PL.statut(x, seances)));
    const saute = (/** @type {Element} */ x) => ['sautee', 'passee'].includes(PL.statut(x, seances)),
      libres = pr.filter(x => !saute(x));
    const pts = [
      ...f.map(s => `${classeAct(String(lire(s, 'activite', '')))} fait`),
      ...pr.map(x => `${classeAct(String(lire(x, 'activite', '')))} ${saute(x) ? 'saute' : 'prevu'}`)
    ];
    const mots = [
      f.length ? P.nFaitesCourt(f.length) : '',
      libres.length ? P.nPrevues(libres.length) : '',
      pr.length > libres.length ? P.nManquees(pr.length - libres.length) : ''
    ]
      .filter(Boolean)
      .join(', ');
    let appui = 0;
    const laisser = () => {
      if (appui > 0) {
        clearTimeout(appui);
        appui = 0;
      }
    };
    return h(
      'button.jour-mois',
      {
        class: [
          mois && debutMois(jt) !== mois ? 'hors-mois' : '',
          jt === auj ? 'aujourdhui' : '',
          jt === (aDeplacer ? depart : etat.semaineChoisie ? 0 : etat.jour) ? 'choisi' : '',
          conseilles.includes(jt) ? 'conseille' : ''
        ]
          .filter(Boolean)
          .join(' '),
        'data-jour': iso(jt),
        'aria-pressed': String(!etat.semaineChoisie && jt === etat.jour),
        'aria-label': [date(jt, { weekday: 'long', day: 'numeric', month: 'long' }), mots, conseilles.includes(jt) ? P.conseille : '']
          .filter(Boolean)
          .join(', '),
        on: {
          pointerdown: () => {
            if (libres.length && !aDeplacer)
              appui = window.setTimeout(() => {
                appui = -1;
                prendre(libres, jt);
              }, 600);
          },
          pointerup: laisser,
          pointerleave: laisser,
          pointercancel: laisser,
          contextmenu: (/** @type {Event} */ e) => e.preventDefault(),
          click: () => {
            if (appui === -1) {
              appui = 0;
              return;
            }
            if (aDeplacer) {
              deposer(nav, aDeplacer, jt);
              return;
            }
            etat.jour = jt;
            etat.semaineChoisie = 0;
            nav.revenir();
          }
        }
      },
      h('b', String(new Date(jt).getDate())),
      pointsJour(pts)
    );
  };
  const lignes = Array.from({ length: n }, (_, k) => {
    const l = plusJours(l0, 7 * k),
      ph = phaseDeLaSemaine(l);
    const choisie = !aDeplacer && etat.semaineChoisie === l;
    return h(
      'div.ligne-cal',
      { class: choisie ? 'semaine-choisie' : '' },
      h(
        'button.num-semaine',
        {
          'data-semaine-cal': iso(l),
          'aria-pressed': String(choisie),
          'aria-label': [
            P.semaineEntiere(date(l, { day: 'numeric', month: 'long' })),
            ph ? `${nomCycle(ph.cycle)}, S${ph.k + 1}${ph.phase ? `, ${nomPhase(ph.phase)}` : ''}` : ''
          ]
            .filter(Boolean)
            .join(', '),
          disabled: !!aDeplacer,
          on: {
            click: () => {
              etat.semaineChoisie = choisie ? 0 : l;
              nav.revenir();
            }
          }
        },
        ph ? h('span.num-phase', { class: ph.phase }, `S${ph.k + 1}`) : signeSemaine()
      ),
      ...Array.from({ length: 7 }, (_x, i) => jour(plusJours(l, i)))
    );
  });
  const sauter_ = (/** @type {number} */ sens) => () => {
    etat.decalage = mois ? decalageMois(debutMois(mois, sens)) : etat.decalage + sens;
    if (!aDeplacer) Object.assign(etat, { jour: 0, semaineChoisie: 0 });
    nav.revenir();
  };
  // en dépliant, le mois du jour choisi ; en repliant, sa semaine
  const deplier = () => {
    etat.ouvert = !etat.ouvert;
    const la = etat.semaineChoisie || etat.jour;
    if (!aDeplacer) etat.decalage = etat.ouvert && !etat.semaineChoisie ? decalageMois(la) : ecartSemaines(auj, la);
    nav.revenir();
  };
  return h(
    'section.carte.cal-mois',
    { 'data-nom': 'calendrier', class: etat.ouvert ? 'ouvert' : '' },
    h(
      'div.tete-mois',
      h('button.fleche-nav', { 'aria-label': mois ? P.moisAvant : P.semaineAvant, on: { click: sauter_(-1) } }, '‹'),
      titreDeplie('deplier', mois ? titreMois(mois) : titreSemaineCal(l0), etat.ouvert, deplier),
      h('button.fleche-nav', { 'aria-label': mois ? P.moisApres : P.semaineApres, on: { click: sauter_(1) } }, '›')
    ),
    h('div.ligne-cal.entete-cal', { 'aria-hidden': 'true' }, h('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', x))),
    ...lignes
  );
}

/**
 * Poser la séance prise sur un autre jour, après un oui.
 * @param {Nav} nav
 * @param {Element} p
 * @param {number} jt
 */
function deposer(nav, p, jt) {
  if (minuit(Number(lire(p, 'jour', 0))) === jt) {
    etat.deplacer = '';
    nav.revenir();
    return;
  }
  panneau(P.deplacerQ, fermer => [
    h('p', { style: 'margin:0' }, P.deplacerVers(titrePrevue(p), date(jt, { weekday: 'long', day: 'numeric', month: 'long' }))),
    h(
      'div.rangee',
      h('button.btn', { on: { click: fermer } }, C.annuler),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              fermer();
              etat.deplacer = '';
              await deplacerVers(p, jt);
              etat.jour = jt;
              nav.revenir();
            }
          }
        },
        P.deplacerBtn
      )
    )
  ]);
}

/**
 * W16 : la séance prise, et ce que veulent dire les pointillés.
 * @param {Nav} nav
 * @param {Element} p
 */
export function enDeplacement(nav, p) {
  return [
    h(
      'section.carte-jour.carte-deplacer',
      { 'data-nom': 'deplacement', role: 'status' },
      lettreAct(String(lire(p, 'activite', 'bloc'))),
      h(
        'span.lib',
        h('b', `${titrePrevue(p)} · ${date(Number(lire(p, 'jour', 0)), { weekday: 'long', day: 'numeric' })}`),
        h('span', P.nouveauJour)
      ),
      h(
        'button.btn.contour-nuit',
        {
          'data-nom': 'annuler-deplacement',
          on: {
            click: () => {
              etat.deplacer = '';
              nav.revenir();
            }
          }
        },
        C.annuler
      )
    ),
    h('div.rappel.pointilles-aide', h('span', h('b', P.jourConseille), ` : ${P.jourConseilleAide}`))
  ];
}

/** La phase (et le cycle) d'une semaine, d'après le premier cycle qui la couvre. @param {number} l lundi */
export function phaseDeLaSemaine(l) {
  for (const c of mesCycles()) {
    if (Number(lire(c, 'termine', 0)) && Number(lire(c, 'termine', 0)) < l) continue;
    const d = Number(lire(c, 'debut', 0));
    const k = semainesEntre(d, l);
    const n = Number(lire(c, 'semaines', 0));
    if (k >= 0 && k < n) return { cycle: c, k, phase: String(/** @type {string[]} */ (lire(c, 'phases', []))[k] ?? '') };
  }
  return null;
}

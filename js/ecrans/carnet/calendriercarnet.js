// Le calendrier du Journal : une semaine, cinq, ou un mois entier ; les jours où quelque chose est fait. Et le jour vide qu'on touche.

import { date, minuit, plusJours } from '../../noyau/dates.js';
import { FORME } from '../../noyau/forme.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { classeAct, majuscule, nomCycle, pointsJour } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesSeances } from '../commun/mesdonnees.js';
import { cleDuJour, jourDe, panneauForme } from '../corps/jourcommun.js';
import { panneauNuit } from '../corps/monjour.js';
import { phaseDeLaSemaine, titreCal, titreDeplie } from '../plan/calendrier.js';
import { vue } from './etatcarnet.js';
import { auPresent, choisirSemaine, debutMois } from './periode.js';

const C = T.carnet;

/**
 * La semaine la plus récente en haut ; les flèches vont vers le passé, jamais vers l'avenir.
 * @param {number} l0
 * @param {number} l1
 * @param {number} n
 * @param {() => void} ici
 */
export function calendrier(l0, l1, n, ici) {
  const auj = minuit(Date.now()),
    l = mesSeances().filter(s => {
      const t = Number(lire(s, 'debut', 0));
      return t >= l0 && t < l1;
    });
  const jour = (/** @type {number} */ jt) => {
    const f = l.filter(s => minuit(Number(lire(s, 'debut', 0))) === jt),
      pts = f.map(s => `${classeAct(String(lire(s, 'activite', '')))} fait`);
    return h(
      'button.jour-mois',
      {
        class: [
          vue.periode === 'mois' && new Date(jt).getMonth() !== new Date(vue.ref).getMonth() ? 'hors-mois' : '',
          jt === auj ? 'aujourdhui' : '',
          jt === vue.jour ? 'choisi' : ''
        ]
          .filter(Boolean)
          .join(' '),
        'data-jour': cleDuJour(jt),
        disabled: jt > auj,
        'aria-pressed': String(jt === vue.jour),
        'aria-label': [date(jt, { weekday: 'long', day: 'numeric', month: 'long' }), f.length ? T.plan.nFaitesCourt(f.length) : '']
          .filter(Boolean)
          .join(', '),
        on: {
          click: () => {
            if (jt === auj) return void auPresent(ici); // toucher aujourd'hui = le bouton « Auj. »
            vue.jour = vue.jour === jt ? 0 : jt;
            ici();
          }
        }
      },
      h('b', String(new Date(jt).getDate())),
      pointsJour(pts)
    );
  };
  const mois = vue.periode === 'mois';
  const aller = (/** @type {number} */ d) => () => {
    if (mois) {
      Object.assign(vue, { ref: debutMois(vue.ref, d), jour: 0 });
      ici();
      return;
    }
    vue.decalage = Math.min(0, vue.decalage + d * n);
    vue.jour = 0;
    vue.sem = 0;
    ici();
  };
  return h(
    'section.carte.cal-mois',
    { 'data-nom': 'calendrier-carnet', class: vue.ouvert ? 'ouvert' : '' },
    h(
      'div.tete-mois',
      h('button.fleche-nav', { 'aria-label': C.semainePrecedente, on: { click: aller(-1) } }, '‹'),
      mois
        ? h('b', majuscule(date(vue.ref, { month: 'long', year: 'numeric' })))
        : titreDeplie('deplier-carnet', titreCal(l0, plusJours(l1, -1)), vue.ouvert, () => {
            vue.ouvert = !vue.ouvert;
            ici();
          }),
      h(
        'button.fleche-nav',
        { 'aria-label': C.semaineSuivante, disabled: mois ? debutMois(vue.ref, 1) > auj : vue.decalage >= 0, on: { click: aller(1) } },
        '›'
      )
    ),
    h('div.ligne-cal.entete-cal', { 'aria-hidden': 'true' }, h('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', x))),
    ...Array.from({ length: n }, (_, k) => {
      const x = plusJours(l1, -7 * (k + 1)),
        ph = phaseDeLaSemaine(x);
      return h(
        'div.ligne-cal',
        { class: vue.periode === 'semaine' && !vue.jour && vue.sem === x ? 'semaine-choisie' : '' },
        h(
          'button.num-semaine',
          {
            disabled: x > auj,
            'aria-label': T.plan.semaineEntiere(date(x, { day: 'numeric', month: 'long' })),
            on: {
              click: () => {
                choisirSemaine(x);
                ici();
              }
            }
          },
          !ph && h('span.num-phase.hors', T.plan.semCourt),
          ph && h('span.num-phase', { class: ph.phase, 'aria-label': `${nomCycle(ph.cycle)}, S${ph.k + 1}` }, `S${ph.k + 1}`)
        ),
        ...Array.from({ length: 7 }, (_y, i) => jour(plusJours(x, i)))
      );
    })
  );
}

/** 1.5.1 : un jour vide n'a plus de ligne ; on choisit la date pour noter sa nuit ou sa forme. @param {() => void} apres */
export function choisirJour(apres) {
  const hier = new Date();
  hier.setDate(hier.getDate() - 1);
  panneau(C.unJour, fermer => {
    const d = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: cleDuJour(hier.getTime()), max: cleDuJour() }));
    return [
      h('label.champ', C.quelJour, d),
      h(
        'button.btn.principal',
        {
          on: {
            click: () => {
              if (!d.value) return;
              fermer();
              panneauJour(d.value, apres);
            }
          }
        },
        C.ouvrirJour
      )
    ];
  });
}

/**
 * Mon jour d'un jour passé : nuit et forme se notent aussi après coup.
 * @param {string} cle
 * @param {() => void} apres
 */
export function panneauJour(cle, apres) {
  const j = jourDe(cle);
  const nuit = j ? Number(lire(j, 'nuit', 0)) : 0;
  const forme = j ? Number(lire(j, 'forme', 0)) : 0;
  panneau(T.jour.titreDu(date(cle + 'T12:00', { weekday: 'long', day: 'numeric', month: 'short' })), fermer => [
    h(
      'div.lignes',
      h(
        'button.ligne',
        {
          on: {
            click: () => {
              fermer();
              panneauNuit(cle, apres);
            }
          }
        },
        picto(PICTOS.lune, { taille: 20 }),
        h('span.lib', T.jour.nuit, h('span.petit', nuit ? T.jour.nuitNotee(nuit, j ? Number(lire(j, 'heures', 0)) : 0) : T.jour.pasNotee)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      h(
        'button.ligne',
        {
          on: {
            click: () => {
              fermer();
              panneauForme(cle, apres);
            }
          }
        },
        forme ? h('span.pastille-forme', { style: `background:${FORME[forme - 1].fond}` }) : picto(PICTOS.moi, { taille: 20 }),
        h('span.lib', T.jour.forme, h('span.petit', forme ? T.jour.formes[/** @type {'1'} */ (String(forme))] : T.jour.pasNotee)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    )
  ]);
}

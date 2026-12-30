// Le calendrier du Journal : une semaine ou un vrai mois (1.14, R72) ; les jours où quelque chose est fait. Et le jour vide qu'on touche.

import { date, debutMois, decalageMois, ecartSemaines, minuit, moisMontre, plusJours } from '../../noyau/dates.js';
import { FORME } from '../../noyau/forme.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { classeAct, nomCycle, pointsJour } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesSeances } from '../commun/mesdonnees.js';
import { cleDuJour, jourDe, panneauForme } from '../corps/jourcommun.js';
import { panneauNuit } from '../corps/monjour.js';
import { phaseDeLaSemaine, signeSemaine, titreDeplie, titreMois, titreSemaineCal } from '../plan/calendrier.js';
import { vue } from './etatcarnet.js';
import { auPresent, choisirSemaine } from './periode.js';

const C = T.carnet;

/**
 * Les semaines dans l'ordre d'un calendrier ; les flèches vont de mois en mois (ou de semaine en semaine), jamais vers l'avenir.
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
  const parMois = vue.periode === 'mois',
    montre = parMois ? debutMois(vue.ref) : vue.ouvert ? moisMontre(vue.decalage) : 0;
  const jour = (/** @type {number} */ jt) => {
    const f = l.filter(s => minuit(Number(lire(s, 'debut', 0))) === jt),
      pts = f.map(s => `${classeAct(String(lire(s, 'activite', '')))} fait`);
    return h(
      'button.jour-mois',
      {
        class: [
          montre && debutMois(jt) !== montre ? 'hors-mois' : '',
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
  const aller = (/** @type {number} */ d) => () => {
    if (parMois) {
      Object.assign(vue, { ref: debutMois(vue.ref, d), jour: 0 });
      ici();
      return;
    }
    vue.decalage = Math.min(0, montre ? decalageMois(debutMois(montre, d)) : vue.decalage + d);
    vue.jour = 0;
    vue.sem = 0;
    ici();
  };
  return h(
    'section.carte.cal-mois',
    { 'data-nom': 'calendrier-carnet', class: vue.ouvert ? 'ouvert' : '' },
    h(
      'div.tete-mois',
      h('button.fleche-nav', { 'aria-label': montre ? T.plan.moisAvant : C.semainePrecedente, on: { click: aller(-1) } }, '‹'),
      parMois
        ? h('b', titreMois(vue.ref))
        : titreDeplie('deplier-carnet', montre ? titreMois(montre) : titreSemaineCal(l0), vue.ouvert, () => {
            vue.ouvert = !vue.ouvert;
            // en dépliant, le mois du jour choisi ; en repliant, sa semaine
            const la = vue.jour || (vue.periode === 'semaine' ? vue.sem : 0);
            if (la) vue.decalage = Math.min(0, vue.ouvert && vue.jour ? decalageMois(la) : ecartSemaines(auj, la));
            ici();
          }),
      h(
        'button.fleche-nav',
        {
          'aria-label': montre ? T.plan.moisApres : C.semaineSuivante,
          disabled: montre ? debutMois(montre, 1) > auj : vue.decalage >= 0,
          on: { click: aller(1) }
        },
        '›'
      )
    ),
    h('div.ligne-cal.entete-cal', { 'aria-hidden': 'true' }, h('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', x))),
    ...Array.from({ length: n }, (_, k) => {
      const x = plusJours(l0, 7 * k),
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
          !ph && signeSemaine(),
          ph && h('span.num-phase', { class: ph.phase, 'aria-label': `${nomCycle(ph.cycle)}, S${ph.k + 1}` }, `S${ph.k + 1}`)
        ),
        ...Array.from({ length: 7 }, (_y, i) => jour(plusJours(x, i)))
      );
    })
  );
}

/** 1.5.1 : un jour vide n'a plus de ligne ; on choisit la date pour noter sa nuit ou sa forme. @param {() => void} apres @param {number} [jour] */
export function choisirJour(apres, jour = 0) {
  const hier = new Date();
  hier.setDate(hier.getDate() - 1);
  panneau(C.unJour, fermer => {
    const d = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: cleDuJour(jour || hier.getTime()), max: cleDuJour() }));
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

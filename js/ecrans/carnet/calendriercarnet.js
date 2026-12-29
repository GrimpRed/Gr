// Le calendrier du Carnet : la semaine, cinq semaines, et le jour touché.

import { date, minuit, plusJours } from '../../noyau/dates.js';
import { FORME } from '../../noyau/forme.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { classeAct, nomCycle, pointsJour } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesSeances } from '../commun/mesdonnees.js';
import { cleDuJour, jourDe, panneauForme } from '../corps/jourcommun.js';
import { panneauNuit } from '../corps/monjour.js';
import { phaseDeLaSemaine, titreCal } from '../plan/calendrier.js';

/** @typedef {import('./carnet.js').Filtre} Filtre */

const C = T.carnet;

/** La page, la semaine la plus récente affichée (décalage depuis celle-ci), le jour choisi et le filtre, gardés tant que l'app tourne. */
export const N_SEMAINES = 5;

export const vue = {
  page: /** @type {'journal'|'bilans'} */ ('journal'),
  decalage: 0,
  ouvert: false,
  jour: 0,
  /** 1.11 (RS32) : arrivé ici depuis un bilan */
  retour: false,
  filtre: /** @type {Filtre} */ ('tout')
};

/**
 * La semaine la plus récente en haut ; « Voir 5 semaines » déplie vers le passé.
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
        class: [jt === auj ? 'aujourdhui' : '', jt === vue.jour ? 'choisi' : ''].filter(Boolean).join(' '),
        'data-jour': cleDuJour(jt),
        disabled: jt > auj,
        'aria-pressed': String(jt === vue.jour),
        'aria-label': [date(jt, { weekday: 'long', day: 'numeric', month: 'long' }), f.length ? T.plan.nFaitesCourt(f.length) : '']
          .filter(Boolean)
          .join(', '),
        on: {
          click: () => {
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
    vue.decalage = Math.min(0, vue.decalage + d * n);
    vue.jour = 0;
    ici();
  };
  return h(
    'section.carte.cal-mois',
    { 'data-nom': 'calendrier-carnet', class: vue.ouvert ? 'ouvert' : '' },
    h(
      'div.tete-mois',
      h('button.fleche-nav', { 'aria-label': C.semainePrecedente, on: { click: aller(-1) } }, '‹'),
      h('b', titreCal(l0, plusJours(l1, -1))),
      h('button.fleche-nav', { 'aria-label': C.semaineSuivante, disabled: vue.decalage >= 0, on: { click: aller(1) } }, '›')
    ),
    h('div.ligne-cal.entete-cal', { 'aria-hidden': 'true' }, h('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', x))),
    ...Array.from({ length: n }, (_, k) => {
      const x = plusJours(l1, -7 * (k + 1)),
        ph = phaseDeLaSemaine(x);
      return h(
        'div.ligne-cal',
        h(
          'span.num-semaine',
          ph && h('span.num-phase', { class: ph.phase, 'aria-label': `${nomCycle(ph.cycle)}, S${ph.k + 1}` }, `S${ph.k + 1}`)
        ),
        ...Array.from({ length: 7 }, (_y, i) => jour(plusJours(x, i)))
      );
    }),
    h(
      'div.pied-cal',
      vue.decalage < 0 &&
        h(
          'button.btn-texte',
          {
            'data-nom': 'cette-semaine',
            on: {
              click: () => {
                Object.assign(vue, { decalage: 0, jour: 0 });
                ici();
              }
            }
          },
          C.cetteSemaine
        ),
      h(
        'button.btn-texte',
        {
          'data-nom': 'deplier-carnet',
          'aria-expanded': String(vue.ouvert),
          on: {
            click: () => {
              vue.ouvert = !vue.ouvert;
              ici();
            }
          }
        },
        vue.ouvert ? T.plan.uneSemaine : T.plan.voirN(N_SEMAINES),
        picto(PICTOS.chevron, { taille: 16, trait: 2.6, classe: vue.ouvert ? 'retourne' : '' })
      )
    )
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

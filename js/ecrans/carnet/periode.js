// La période du Journal (1.12) : récent (deux mois, puis la suite), une semaine, un mois, une année ou deux dates.

import { date, JOUR, lundi, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { h, panneau, PICTOS } from '../commun/dom.js';
import { mesSeances } from '../commun/mesdonnees.js';
import { cleDuJour } from '../corps/jourcommun.js';
import { N_SEMAINES, vue } from './etatcarnet.js';

/** @typedef {import('./etatcarnet.js').Periode} Periode */

const C = T.carnet;

/** Le premier du mois, `d` mois plus loin. @param {number} t @param {number} d */
export const debutMois = (t, d = 0) => new Date(new Date(t).getFullYear(), new Date(t).getMonth() + d, 1).getTime();

/** Le premier janvier, `d` ans plus loin. @param {number} t @param {number} d */
const debutAnnee = (t, d = 0) => new Date(new Date(t).getFullYear() + d, 0, 1).getTime();

/** La semaine la plus récente du calendrier : au milieu de la semaine, puis son lundi ; un changement d'heure ne décale rien. */
const semaineMontree = (maintenant = Date.now()) => lundi(lundi(maintenant) + (vue.decalage * 7 + 3) * JOUR);

/** Combien de semaines séparent celle-ci d'une autre. @param {number} t */
export const decalageDe = t => Math.round((lundi(t) - lundi(Date.now())) / (7 * JOUR));

/**
 * Ce que montrent le calendrier (`cal0` à `cal1`, `semaines` lignes) et la liste (`debut` à `fin`, exclue).
 * @param {number} [maintenant]
 */
export function bornes(maintenant = Date.now()) {
  const p = vue.periode;
  let cal0 = plusJours(semaineMontree(maintenant), vue.ouvert ? -7 * (N_SEMAINES - 1) : 0),
    cal1 = plusJours(semaineMontree(maintenant), 7);
  if (p === 'mois') {
    cal0 = lundi(vue.ref);
    cal1 = plusJours(lundi(plusJours(debutMois(vue.ref, 1), -1)), 7);
  } else if (p === 'annee') {
    cal0 = debutAnnee(vue.ref);
    cal1 = debutAnnee(vue.ref, 1);
  } else if (p === 'dates') {
    cal0 = vue.d1;
    cal1 = plusJours(vue.d2, 1);
  }
  if (vue.jour && (vue.jour < cal0 || vue.jour >= cal1)) vue.jour = 0;
  if (p === 'semaine' && (vue.sem < cal0 || vue.sem >= cal1)) vue.sem = semaineMontree(maintenant);
  const semaines = Math.round((cal1 - cal0) / (7 * JOUR)),
    /** @type {Record<Periode, [number, number]>} */
    de = {
      recent: [debutMois(Math.min(plusJours(cal1, -1), maintenant), 1 - vue.nMois), cal1],
      semaine: [vue.sem, plusJours(vue.sem, 7)],
      mois: [debutMois(vue.ref), debutMois(vue.ref, 1)],
      annee: [cal0, cal1],
      dates: [cal0, cal1]
    };
  const [debut, fin] = vue.jour ? [vue.jour, plusJours(vue.jour, 1)] : de[p];
  return { cal0, cal1, semaines, debut, fin };
}

/** Le Journal montre-t-il la période d'aujourd'hui ? */
export function estAuPresent() {
  const auj = Date.now();
  if (vue.jour) return false;
  if (vue.periode === 'semaine') return vue.sem === lundi(auj);
  if (vue.periode === 'mois') return vue.ref === debutMois(auj);
  if (vue.periode === 'annee') return vue.ref === debutAnnee(auj);
  return vue.periode === 'recent' && vue.decalage === 0;
}

/** « Auj. » : la même période, à aujourd'hui ; depuis deux dates choisies, le plus récent. @param {() => void} ici */
export function auPresent(ici) {
  const auj = Date.now();
  if (vue.periode === 'dates') vue.periode = 'recent';
  Object.assign(vue, { decalage: 0, jour: 0, sem: lundi(auj), ref: vue.periode === 'annee' ? debutAnnee(auj) : debutMois(auj) });
  ici();
}

/** Une semaine seule, depuis le calendrier ou un bilan ; touchée une deuxième fois, le récent revient. @param {number} l lundi */
export function choisirSemaine(l) {
  const deja = vue.periode === 'semaine' && vue.sem === l && !vue.jour;
  if (vue.periode === 'mois') Object.assign(vue, { ouvert: false, decalage: decalageDe(l) });
  Object.assign(vue, { periode: deja ? 'recent' : 'semaine', sem: deja ? 0 : l, jour: 0 });
}

/** Changer de période en restant là où on regarde. @param {Periode} p */
function changerPeriode(p) {
  const auj = Date.now(),
    regarde = vue.jour || (vue.periode === 'mois' || vue.periode === 'annee' ? vue.ref : vue.sem || semaineMontree()),
    t = Math.min(auj, Math.min(auj, regarde) + (vue.jour || p === 'semaine' ? 0 : 3 * JOUR));
  Object.assign(vue, {
    periode: p,
    jour: 0,
    nMois: 2,
    ouvert: false,
    sem: lundi(t),
    decalage: p === 'recent' ? 0 : decalageDe(t),
    ref: p === 'annee' ? debutAnnee(t) : debutMois(t)
  });
}

/** La liste « Période », à côté du filtre. @param {() => void} ici */
export const listePeriode = ici => ({
  nom: 'periode-journal',
  aria: C.periode,
  signe: PICTOS.plan,
  mise: vue.periode !== 'recent',
  choix: Object.entries(C.periodes).map(([k, lib]) => ({ k, lib })),
  choisi: vue.periode,
  choisir: (/** @type {string} */ k) => {
    if (k === 'dates') {
      choisirDates(ici);
      return;
    }
    changerPeriode(/** @type {Periode} */ (k));
    ici();
  }
});

/** @param {() => void} ici */
function choisirDates(ici) {
  panneau(C.deuxDates, fermer => {
    const champ = (/** @type {number} */ t) =>
      /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', max: cleDuJour(), value: cleDuJour(t) }));
    const a = champ(vue.d1 || plusJours(Date.now(), -30)),
      b = champ(vue.d2 || Date.now()),
      err = h('p.erreur', { role: 'alert' });
    return [
      h('label.champ', C.du, a),
      h('label.champ', C.au, b),
      err,
      h(
        'button.btn.principal',
        {
          'data-nom': 'voir-dates',
          on: {
            click: () => {
              if (!a.value || !b.value || a.value > b.value) {
                err.textContent = C.datesInversees;
                return;
              }
              const jour = (/** @type {string} */ v) => minuit(new Date(`${v}T12:00`).getTime());
              Object.assign(vue, { periode: 'dates', d1: jour(a.value), d2: jour(b.value), jour: 0 });
              fermer();
              ici();
            }
          }
        },
        C.voir
      )
    ];
  });
}

/** Une année (douze mois et leur nombre de séances) ou deux dates, à la place du calendrier. @param {() => void} ici */
export function cartePeriode(ici) {
  if (vue.periode === 'dates') {
    const d = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
    return h(
      'section.carte.carte-dates',
      { 'data-nom': 'dates-journal' },
      h('button.btn', { 'data-nom': 'changer-dates', on: { click: () => choisirDates(ici) } }, `${d(vue.d1)} → ${d(vue.d2)} ✎`)
    );
  }
  const annee = new Date(vue.ref).getFullYear(),
    n = /** @type {number[]} */ (Array(12).fill(0));
  for (const s of mesSeances()) {
    const t = new Date(Number(lire(s, 'debut', 0)));
    if (t.getFullYear() === annee) n[t.getMonth()]++;
  }
  const aller = (/** @type {number} */ d) => () => {
    vue.ref = debutAnnee(vue.ref, d);
    ici();
  };
  return h(
    'section.carte.cal-mois',
    { 'data-nom': 'annee-journal' },
    h(
      'div.tete-mois',
      h('button.fleche-nav', { 'aria-label': C.anneeAvant, on: { click: aller(-1) } }, '‹'),
      h('b', String(annee)),
      h('button.fleche-nav', { 'aria-label': C.anneeApres, disabled: annee >= new Date().getFullYear(), on: { click: aller(1) } }, '›')
    ),
    h(
      'div.douze-mois',
      ...n.map((k, m) => {
        const t = new Date(annee, m, 1).getTime();
        return h(
          'button.un-mois',
          {
            disabled: t > Date.now(),
            'aria-label': C.moisCompte(date(t, { month: 'long' }), k),
            on: {
              click: () => {
                Object.assign(vue, { periode: 'mois', ref: t });
                ici();
              }
            }
          },
          h('span', date(t, { month: 'short' })),
          h('b', k ? String(k) : '–')
        );
      })
    )
  );
}

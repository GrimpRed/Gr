// Les dernières étapes de l'assistant : feux verts et résumé.

import { combien, seul } from '../../noyau/memejour.js';
import { date, JOUR, jourMois, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import * as coffre from '../../stockage/coffre.js';
import { bandePhases, C, nomCycle, P, titrePrevue } from '../commun/activite.js';
import { h, picto } from '../commun/dom.js';
import { mesCycles, mesPrevues, mesSeances, nomAct, prevuesDu } from '../commun/mesdonnees.js';
import { limitesDuMoment } from '../plan/conseils.js';
import { objectifsCap, pourquoi } from './etapesassistant.js';
import { JOURS3 } from './jours.js';
import { etapeDesFeux } from './feux.js';
import { mesNiveaux } from './gabarits.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/plan.js').Feu} Feu */
/** @typedef {import('./assistant.js').Atelier} Atelier */

/**
 * Des feux de départ (1.6) : ce que vise l'objectif du cycle, la régularité, et toujours la douleur.
 * @param {Atelier} A
 * @returns {Feu[]}
 */
const feuxProposes = A => {
  const n = PL.seancesEnTout(A.b),
    but = A.b.objectifs
      .map(i => coffre.trouver(i))
      .flatMap(x => (x ? /** @type {any[]} */ (lire(x, 'criteres', [])) : []))
      .find(c => c?.type === 'cote');
  const niveaux = mesNiveaux(),
    d = /** @type {'bloc'|'voie'} */ (
      but?.discipline ??
        (Object.values(A.b.jours).flat().includes('bloc') || !Object.values(A.b.jours).flat().includes('voie') ? 'bloc' : 'voie')
    ),
    cote = but?.cote ?? niveaux[d];
  return [
    ...(cote
      ? [
          /** @type {Feu} */ ({
            type: 'cote',
            discipline: d,
            cote,
            blocs: Math.min(3, but?.n ?? 3),
            depuis: 'cycle',
            ...(but?.lieu === 'falaise' ? { lieu: 'falaise' } : {}),
            ...(but?.assurage ? { assurage: 'tete' } : {})
          })
        ]
      : []),
    ...(cote && A.b.theme === 'devers'
      ? [/** @type {Feu} */ ({ type: 'cote', discipline: d, cote, blocs: 1, inclinaison: 'devers', depuis: 'cycle' })]
      : []),
    ...(n ? [/** @type {Feu} */ ({ type: 'seances', n: Math.max(1, Math.round(n * 0.75)) })] : []),
    { type: 'douleur', zone: 'doigts', max: 2, semaines: Math.min(2, A.b.semaines), obligatoire: true }
  ];
};

export const etapeFeux = (/** @type {Atelier} */ A) => [
  ...etapeDesFeux(
    A.b,
    A.marquer,
    A.ici,
    () => objectifsCap(A),
    () => feuxProposes(A)
  ),
  pourquoi(C.pourquoiFeux)
];

/** « 2 × bloc, course ». @param {string[]} l les séances d'un jour */
const activitesDuJour = l =>
  [...new Set(l.map(seul))].map(a => `${combien(l, a) > 1 ? `${combien(l, a)} × ` : ''}${nomAct(a).toLowerCase()}`).join(', ');

/** Ce que l'enregistrement fera des séances changées à part (Q528) : elles gardent leur contenu ; sans jour dans le cycle, elles partent. @param {Atelier} A */
function carteAPart(A) {
  if (!A.existant || lire(A.existant, 'aConstruire', false)) return null;
  const cycle = coffre.trouver(A.existant.id) ?? A.existant,
    { gardees, retirer } = PL.planifier(A.b, prevuesDu(cycle), mesSeances(), Date.now(), A.defaut(), PL.brouillonDe(cycle)),
    partent = retirer.filter(p => lire(p, 'aPart', false));
  if (!gardees.length && !partent.length) return null;
  const ligne = (/** @type {Element} */ p) =>
    h(
      'span.ligne-a-part',
      h('b', date(Number(lire(p, 'jour', 0)), { weekday: 'short', day: 'numeric', month: 'short' })),
      ` · ${titrePrevue(p)}`
    );
  return h(
    'section.carte',
    { style: 'gap:8px', 'data-nom': 'a-part' },
    h('h2', C.aPart),
    gardees.length > 0 && h('span.petit', C.aPartGardent(gardees.length)),
    ...gardees.map(ligne),
    partent.length > 0 && h('span.petit', C.aPartPartent(partent.length)),
    ...partent.map(ligne)
  );
}

export const etapeRecap = (/** @type {Atelier} */ A) => {
  const prevues = PL.seancesDuBrouillon(A.b, A.defaut());
  const fin = plusJours(A.b.debut, 7 * A.b.semaines);
  const autres = mesPrevues()
    .filter(p => (A.existant ? lire(p, 'cycle', '') !== A.existant.id : true))
    .map(p => ({ jour: Number(lire(p, 'jour', 0)), activite: String(lire(p, 'activite', '')) }))
    .filter(p => p.jour >= A.b.debut && p.jour < fin);
  const alertes = PL.alertesPlan([...prevues.map(p => ({ jour: p.jour, activite: p.activite })), ...autres], A.b, limitesDuMoment());
  const chevauche = mesCycles().filter(
    c => c.id !== A.existant?.id && PL.genreCycle(c) !== 'passe' && Number(lire(c, 'debut', 0)) < fin && PL.finCycle(c) > A.b.debut
  );
  const coach = coffre.trouver(A.b.coach);
  const jours = JOURS3.map((n, j) => ((A.b.jours[String(j)] ?? []).length ? `${n} ${activitesDuJour(A.b.jours[String(j)])}` : ''))
    .filter(Boolean)
    .join(' · ');
  return [
    carteAPart(A),
    h(
      'section.carte.recap',
      { style: 'gap:6px' },
      h('b.titre-recap', A.b.nom.trim() || C.sansNom),
      h(
        'span.petit',
        [
          A.b.source === 'coach' ? P.source.coachLong(coach ? String(lire(coach, 'nom', '')) : P.sansNomCoach) : P.source.moi,
          P.du(jourMois(A.b.debut), date(fin - JOUR, { day: 'numeric', month: 'short', year: 'numeric' })),
          P.nSemaines(A.b.semaines)
        ].join(' · ')
      ),
      bandePhases(A.b.phases),
      h('span', { style: 'font-size:calc(15px*var(--t))' }, C.joursLigne(jours)),
      h('span', { style: 'font-size:calc(15px*var(--t))' }, C.recapSeances(prevues.length)),
      A.b.objectif && h('span', { style: 'font-size:calc(15px*var(--t))' }, `${P.sert} ${A.b.objectif}`),
      A.b.objectifs.length > 0 &&
        h(
          'span',
          { style: 'font-size:calc(15px*var(--t))' },
          `${P.sert} ${A.b.objectifs
            .map(i => coffre.trouver(i))
            .filter(Boolean)
            .map(x => String(lire(/** @type {Element} */ (x), 'titre', '')))
            .join(' · ')}`
        ),
      A.b.feux.length > 0 && h('span', { style: 'font-size:calc(15px*var(--t))' }, P.nFeuxVerts(A.b.feux.length))
    ),
    h(
      'section.carte',
      { style: 'gap:6px' },
      h('h2', C.alertesTitre),
      ...(alertes.length || chevauche.length
        ? [
            ...alertesRegroupees(alertes),
            ...chevauche.map(c => h('span.petit', C.seChevauche(nomCycle(c))))
          ]
        : [h('span.petit', C.aucuneAlerte)])
    ),
    !A.existant &&
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            role: 'switch',
            'aria-checked': String(A.etat.aussiModele),
            on: {
              click: () => {
                A.etat.aussiModele = !A.etat.aussiModele;
                A.garder();
                A.ici();
              }
            }
          },
          h('span.lib', C.aussiModele),
          h('span.interrupteur', { 'aria-hidden': 'true' })
        )
      ),
    h('p.petit', { style: 'margin:0' }, C.recapAide)
  ];
};

/** @typedef {{code: string, jour?: number, n?: number}} Alerte */

const triangle = () => picto('M12 3l10 18H2zM12 10v5M12 18v.5', { taille: 16 });

/**
 * 1.15 (RS64) : une ligne par sorte d'alerte ; quand la même revient, la toucher ouvre ses dates dessous.
 * @param {Alerte[]} alertes
 */
export function alertesRegroupees(alertes) {
  const G = P.alertes,
    jour = (/** @type {number|undefined} */ t) => date(t ?? 0, { day: 'numeric', month: 'short' });
  // la ligne dit déjà de quelle alerte il s'agit : dessous, seulement les dates
  const quand = (/** @type {Alerte} */ a) =>
    a.code === 'colles' ? date(a.jour ?? 0, { weekday: 'short', day: 'numeric', month: 'short' }) : texteAlerte(a);
  return [...new Set(alertes.map(a => a.code))].flatMap(code => {
    const l = alertes.filter(a => a.code === code);
    if (l.length === 1) return [h('span.alerte-ligne', triangle(), texteAlerte(l[0]))];
    const dates = h('div.dates-alerte', { hidden: true }, ...l.map(a => h('span', quand(a)))),
      fleche = h('span.fleche', { 'aria-hidden': 'true' }, '›');
    const tete = h(
      'button.ligne.alerte-groupe',
      {
        'aria-expanded': 'false',
        'data-alerte': code,
        on: {
          click: () => {
            dates.hidden = !dates.hidden;
            tete.setAttribute('aria-expanded', String(!dates.hidden));
            fleche.textContent = dates.hidden ? '›' : '▾';
          }
        }
      },
      triangle(),
      h(
        'span.lib',
        G.groupes[/** @type {'colles'} */ (code)],
        h(
          'span.petit',
          code === 'semaine'
            ? G.foisSemaine(l.length, Math.max(...l.map(a => a.n ?? 0)))
            : G.fois(l.length, jour(l[0].jour), jour(l[l.length - 1].jour))
        )
      ),
      fleche
    );
    return [tete, dates];
  });
}

/** Texte d'une alerte du plan. @param {{code: string, jour?: number, n?: number}} a */
export function texteAlerte(a) {
  const A = P.alertes;
  const j = a.jour ? date(a.jour, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  if (a.code === 'colles') return A.colles(j);
  if (a.code === 'jour') return A.jour(j, a.n ?? 0);
  if (a.code === 'semaine') return A.semaine(date(a.jour ?? 0, { day: 'numeric', month: 'short' }), a.n ?? 0);
  return A.decharge;
}

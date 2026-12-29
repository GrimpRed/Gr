// « Me proposer une semaine » (Gᴿ 1.6, toile page 32, W11) : ses jours, son temps, son matériel ; l'app propose, dit pourquoi,
// et l'athlète change ce qu'il veut. Dans l'étape Jours de l'assistant.

import { proposerSemaine } from '../../noyau/programme.js';
import { T } from '../../textes.js';
import { lettreAct, P } from '../commun/activite.js';
import { h } from '../commun/dom.js';
import { activitesProposees } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';

/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */
/**
 * @typedef {{jours: number[], minutes: number, maison: string[], pratique: 'bloc'|'voie'|'mixte', course: boolean, variante: number, ouvert: boolean}} Dispo
 */

const X = T.programme;

const JOURS3 = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];

const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const NOMS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/**
 * Ce qu'on sait déjà : les jours et les activités du cycle.
 * @param {Brouillon} b
 * @returns {Dispo}
 */
export function dispoDe(b) {
  const acts = Object.values(b.jours).flat(),
    jours = Object.entries(b.jours)
      .filter(([, l]) => l.length)
      .map(([j]) => Number(j));
  const voie = acts.includes('voie'),
    bloc = acts.includes('bloc');
  return {
    jours,
    minutes: 120,
    maison: ['elastique'],
    pratique: voie && bloc ? 'mixte' : voie ? 'voie' : 'bloc',
    course: acts.includes('course'),
    variante: 0,
    ouvert: jours.length === 0
  };
}

/**
 * @param {Brouillon} b @param {Dispo} d gardé par l'assistant @param {() => void} marquer @param {() => void} ici
 */
export function carteSemaine(b, d, marquer, ici) {
  const maj = () => {
    marquer();
    ici();
  };
  if (!d.ouvert)
    return h(
      'button.btn.ajout',
      {
        'data-nom': 'proposer-semaine',
        on: {
          click: () => {
            d.ouvert = true;
            ici();
          }
        }
      },
      X.proposer
    );
  const permises = activitesProposees().map(a => a.cle),
    p = proposerSemaine({ ...d, maison: d.maison.length > 0 || true, course: d.course && permises.includes('course') });
  const poses = p.poses.filter(x => permises.includes(x.activite));
  const seg = (
    /** @type {string} */ aria,
    /** @type {Array<[string, string]>} */ l,
    /** @type {(k: string) => boolean} */ on,
    /** @type {(k: string) => void} */ f
  ) =>
    h(
      'div.segments',
      { role: 'group', 'aria-label': aria },
      ...l.map(([k, t]) =>
        h(
          'button',
          {
            'aria-pressed': String(on(k)),
            on: {
              click: () => {
                f(k);
                d.variante = 0;
                maj();
              }
            }
          },
          t
        )
      )
    );
  const theme = b.theme ? X.themes[/** @type {'devers'} */ (b.theme)] : '';
  return h(
    'section.carte',
    { style: 'gap:10px', 'data-nom': 'semaine-proposee' },
    h('h2', X.maSemaine),
    h('b', X.jePeux),
    h(
      'div.jours-dispo',
      { role: 'group', 'aria-label': X.jePeux },
      ...LETTRES.map((l, j) =>
        h(
          'button',
          {
            'aria-pressed': String(d.jours.includes(j)),
            'aria-label': NOMS[j],
            on: {
              click: () => {
                d.jours = d.jours.includes(j) ? d.jours.filter(x => x !== j) : [...d.jours, j];
                d.variante = 0;
                maj();
              }
            }
          },
          l
        )
      )
    ),
    h(
      'div.lignes.lignes-plates',
      h(
        'button.ligne',
        {
          on: {
            click: () =>
              roue(X.longueur, [{ valeurs: nombres(45, 240, 15, n => P.environ(n)), choix: d.minutes }], ([v]) => {
                d.minutes = Number(v);
                maj();
              })
          }
        },
        h('span.lib', X.longueur),
        h('span.val', P.environ(d.minutes)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      permises.includes('course') &&
        h(
          'button.ligne',
          {
            role: 'switch',
            'aria-checked': String(d.course),
            on: {
              click: () => {
                d.course = !d.course;
                d.variante = 0;
                maj();
              }
            }
          },
          h('span.lib', X.course),
          h('span.interrupteur', { 'aria-hidden': 'true' })
        )
    ),
    h('b', X.pratique),
    seg(
      X.pratique,
      [
        ['bloc', X.pratiques.bloc],
        ['voie', X.pratiques.voie],
        ['mixte', X.pratiques.mixte]
      ],
      k => d.pratique === k,
      k => {
        d.pratique = /** @type {'bloc'} */ (k);
      }
    ),
    h('b', X.maison),
    seg(
      X.maison,
      [
        ['elastique', X.materiel.elastique],
        ['barre', X.materiel.barre]
      ],
      k => d.maison.includes(k),
      k => {
        d.maison = d.maison.includes(k) ? d.maison.filter(x => x !== k) : [...d.maison, k];
      }
    ),
    poses.length > 0 &&
      h(
        'div.semaine-type',
        { 'data-nom': 'proposition-semaine' },
        ...JOURS3.map((j, i) => {
          const x = poses.find(y => y.jour === i);
          return h(
            'div.jour-type',
            { class: x ? '' : 'repos' },
            h('span.j', j),
            x ? lettreAct(x.activite) : h('span.sans-seance'),
            h('span.lib', x ? h('b', nomRole(x.activite, x.role)) : X.repos, x?.role === 'dur' && h('span.petit', X.compte))
          );
        })
      ),
    poses.length > 0 &&
      h(
        'div.pourquoi-semaine',
        h('b', X.pourquoi),
        h(
          'span.petit',
          [
            ...p.raisons.map(r => X.raisons[r]),
            theme && poses.some(x => x.activite === 'bloc' || x.activite === 'voie') ? X.raisonTheme(theme.toLocaleLowerCase('fr')) : '',
            X.raisonSouple
          ]
            .filter(Boolean)
            .join(' ')
        )
      ),
    poses.length > 0 &&
      h(
        'div.rangee.deux',
        h(
          'button.btn',
          {
            'data-nom': 'autre-semaine',
            on: {
              click: () => {
                d.variante++;
                maj();
              }
            }
          },
          X.autreProposition
        ),
        h(
          'button.btn.principal',
          {
            'data-nom': 'prendre-semaine',
            on: {
              click: () => {
                b.jours = Object.fromEntries(
                  [0, 1, 2, 3, 4, 5, 6].map(j => [String(j), poses.filter(x => x.jour === j).map(x => x.activite)])
                );
                b.roles = Object.fromEntries(poses.map(x => [`${x.jour}|${x.activite}`, x.role]));
                d.ouvert = false;
                maj();
              }
            }
          },
          X.prendre
        )
      ),
    h('span.petit', X.changerJour)
  );
}

/** Le nom d'une séance d'après son rôle. @param {string} act @param {string} role */
const nomRole = (act, role) =>
  /** @type {Record<string, Record<string, string>>} */ (X.roles)[act]?.[role] ?? T.seance.activites[/** @type {'bloc'} */ (act)] ?? act;

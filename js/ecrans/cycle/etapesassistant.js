// Les premières étapes de l'assistant : départ, objectif, jours, phases. Chacune reçoit l'atelier (Atelier, assistant.js).

import { JOURS } from './jours.js';
import { cartesJoursPleins, panneauDeuxFois } from './memejour.js';
import { combien } from '../../noyau/memejour.js';
import { date, iso, jourMois, lundi, plusJours, prochainLundi } from '../../noyau/dates.js';
import { semainesNeuves } from '../../noyau/grille.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { rolesDe, THEMES } from '../../noyau/programme.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { C, classeAct, initialeAct, nomPhase, P, sousObjectif } from '../commun/activite.js';
import { champDate } from '../commun/champdate.js';
import { h } from '../commun/dom.js';
import { activitesProposees, mesCoachs, nomAct } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { choisirCoach } from './choixcoach.js';
import { tousModeles } from './modeles.js';
import { carteSemaine } from './semaine.js';
import { choisirTheme } from './theme.js';

/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */
/** @typedef {import('./assistant.js').Atelier} Atelier */

/** Petit « ▸ Pourquoi ? » qui s'ouvre sur place. @param {string} texte */
export function pourquoi(texte) {
  const corps = h('p.petit', { style: 'margin:4px 0 0;line-height:1.45', hidden: true }, texte);
  const b = h(
    'button.btn-pourquoi',
    {
      'aria-expanded': 'false',
      on: {
        click: () => {
          corps.hidden = !corps.hidden;
          b.setAttribute('aria-expanded', String(!corps.hidden));
          b.firstChild && (b.firstChild.textContent = corps.hidden ? '▸ ' : '▾ ');
        }
      }
    },
    h('span', '▸ '),
    C.pourquoi
  );
  return h('div.pourquoi', b, corps);
}

// ---- les étapes ----
const champTexte = (
  /** @type {Atelier} */ A,
  /** @type {'nom'|'objectif'|'filRouge'} */ k,
  /** @type {string} */ lib,
  /** @type {string} */ aide,
  max = 120
) => {
  const el = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: max,
      placeholder: aide,
      'aria-label': lib,
      on: {
        input: (/** @type {Event} */ e) => {
          A.b[k] = /** @type {HTMLInputElement} */ (e.target).value;
          A.marquer();
        }
      }
    })
  );
  el.value = A.b[k];
  return h('label.champ', lib, el);
};

export const etapeDepart = (/** @type {Atelier} */ A) => {
  const coach = coffre.trouver(A.b.coach);
  // 1.5.3 (R33) : le calendrier reste ouvert ; à sa fermeture, le champ montre le lundi retenu
  const quandDebut = h('span.petit', { role: 'status' }),
    direDebut = () => {
      quandDebut.textContent = C.lundiRetenu(date(A.b.debut, { day: 'numeric', month: 'long', year: 'numeric' }));
    };
  const debutEl = champDate({
    valeur: A.b.debut,
    aria: C.debut,
    nom: 'debut-cycle',
    repos: prochainLundi,
    change: t => {
      A.b.debut = lundi(t);
      A.marquer();
      direDebut();
    },
    fini: el => {
      el.value = iso(A.b.debut);
    }
  });
  direDebut();
  const texte = /** @type {HTMLTextAreaElement} */ (
    h('textarea.texte', {
      rows: 5,
      maxlength: 4000,
      'aria-label': C.texteCoach,
      on: {
        input: (/** @type {Event} */ e) => {
          A.b.texteCoach = /** @type {HTMLTextAreaElement} */ (e.target).value;
          A.marquer();
        }
      }
    })
  );
  texte.value = A.b.texteCoach;
  const choisirDepart = (/** @type {Brouillon['depart']} */ d) => {
    A.marquer();
    if (d === 'precedent') {
      A.dePrecedent();
    } else if (d === 'coach') {
      A.b.depart = 'coach';
      A.b.source = 'coach';
      A.b.vides = true;
      if (!A.b.coach) A.b.coach = mesCoachs().at(-1)?.id ?? '';
    } else {
      A.b.depart = d;
      if (A.b.source === 'coach' && d !== 'modele') A.b.source = 'moi';
    }
    A.ici();
  };
  return [
    A.remplir &&
      A.existant &&
      h(
        'p.petit',
        { style: 'margin:0', 'data-nom': 'remplir-garde' },
        C.remplirGarde(
          P.du(jourMois(A.b.debut), jourMois(plusJours(A.b.debut, 7 * A.b.semaines - 1))),
          A.b.semaines,
          [...new Set(A.b.phases)].map(nomPhase).join(', ')
        )
      ),
    (!A.existant || A.remplir) &&
      h(
        'div.boites.departs',
        { role: 'group', 'aria-label': C.etapes[0] },
        .../** @type {const} */ (['zero', 'modele', 'precedent', 'coach']).map(d =>
          h(
            'button.boite.depart',
            {
              'aria-pressed': String(A.b.depart === d),
              disabled: d === 'precedent' && !A.precedent,
              on: { click: () => choisirDepart(d) }
            },
            h('b', C.departs[d][0]),
            h('span.petit', d === 'precedent' && !A.precedent ? C.pasDePrecedent : C.departs[d][1])
          )
        )
      ),
    A.b.depart === 'modele' &&
      (!A.existant || A.remplir) &&
      h(
        'section.carte',
        { style: 'gap:6px' },
        h('h2', C.lesModeles),
        h(
          'div.lignes.lignes-plates',
          ...tousModeles().map(m =>
            h(
              'button.ligne',
              {
                'aria-pressed': String(A.b.modele === m.id),
                on: {
                  click: () => {
                    A.marquer();
                    A.appliquerModele(m.id);
                    A.ici();
                  }
                }
              },
              h('span.lib', m.nom, h('span.petit', m.sous)),
              h('span.val', { class: A.b.modele === m.id ? 'choisie' : '' }, A.b.modele === m.id ? '✓' : '›')
            )
          )
        )
      ),
    (A.b.depart === 'coach' || A.b.source === 'coach') &&
      h(
        'section.carte',
        { style: 'gap:10px' },
        h('h2', C.departs.coach[0]),
        h(
          'div.lignes.lignes-plates',
          h(
            'button.ligne',
            {
              on: {
                click: () =>
                  choisirCoach(A.b.coach, id => {
                    A.b.coach = id;
                    A.b.source = 'coach';
                    A.marquer();
                    A.ici();
                  })
              }
            },
            coach &&
              h(
                'span.rond-source.coach',
                String(lire(coach, 'nom', '?'))
                  .slice(0, 1)
                  .toUpperCase()
              ),
            h('span.lib', C.coach),
            h('span.val', coach ? String(lire(coach, 'nom', '')) : C.coachAucun),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        ),
        h('button.btn', { 'data-nom': 'ouvrir-grille', on: { click: A.grille } }, T.grille.ouvrir),
        h('p.petit', { style: 'margin:0' }, T.grille.ouvrirAide),
        h('label.champ', C.texteCoach, texte),
        h('p.petit', { style: 'margin:0' }, C.texteCoachAide)
      ),
    h(
      'div',
      { style: 'display:flex;flex-direction:column;gap:10px' },
      champTexte(A, 'nom', C.nom, C.nomAide, 60),
      h('label.champ', C.debut, debutEl),
      quandDebut,
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () =>
                roue(C.duree, [{ valeurs: nombres(1, 16, 1, C.semaines), choix: A.b.semaines }], ([n]) => {
                  const avant = A.b.semaines;
                  A.b.semaines = Number(n);
                  A.b.phases = PL.ajusterPhases(A.b.phases, A.b.semaines);
                  A.etat.semaine = Math.min(A.etat.semaine, A.b.semaines - 1);
                  if (A.b.semaines > avant)
                    semainesNeuves(
                      A.b,
                      Array.from({ length: A.b.semaines - avant }, (_, i) => avant + i)
                    );
                  A.marquer();
                  A.ici();
                })
            }
          },
          h('span.lib', C.duree),
          h('span.val', C.semaines(A.b.semaines)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    ),
    pourquoi(C.pourquoiDepart)
  ];
};

// 0.3 : l'étape Objectif rattache le cycle aux objectifs de Cap (facultatif, plusieurs possibles)
export const objectifsCap = (/** @type {Atelier} */ A) =>
  coffre
    .liste('objectif')
    .filter(
      x => x.carnet === monCarnet() && !lire(x, 'abandonne', false) && (!Number(lire(x, 'atteintLe', 0)) || A.b.objectifs.includes(x.id))
    )
    .sort((x, y) => (Number(lire(x, 'echeance', 0)) || 9e15) - (Number(lire(y, 'echeance', 0)) || 9e15));

export const etapeObjectif = (/** @type {Atelier} */ A) => [
  h(
    'section.carte',
    { style: 'gap:6px', 'data-nom': 'objectifs-cap' },
    h('h2', C.objectifsCap),
    h('p.petit', { style: 'margin:0' }, C.objectifsCapAide),
    objectifsCap(A).length
      ? h(
          'div.lignes.lignes-plates',
          ...objectifsCap(A).map(x =>
            h(
              'button.ligne',
              {
                role: 'switch',
                'aria-checked': String(A.b.objectifs.includes(x.id)),
                on: {
                  click: () => {
                    A.b.objectifs = A.b.objectifs.includes(x.id) ? A.b.objectifs.filter(i => i !== x.id) : [...A.b.objectifs, x.id];
                    A.marquer();
                    A.ici();
                  }
                }
              },
              h('span.lib', String(lire(x, 'titre', '')), h('span.petit', sousObjectif(x))),
              h('span.interrupteur', { 'aria-hidden': 'true' })
            )
          )
        )
      : h('p.aide', C.aucunObjectifCap)
  ),
  champTexte(A, 'objectif', C.objectif, C.objectifAide, 200),
  champTexte(A, 'filRouge', C.filRouge, C.filRougeAide, 120),
  A.b.enParties &&
    h(
      'div.lignes',
      h(
        'button.ligne',
        {
          'data-nom': 'theme-cycle',
          on: {
            click: () =>
              choisirTheme(A.b.theme, t => {
                const avant = A.b.theme ? THEMES[/** @type {'devers'} */ (A.b.theme)]?.fil : '';
                A.b.theme = t;
                if (!A.b.filRouge.trim() || A.b.filRouge === avant) A.b.filRouge = t ? THEMES[/** @type {'devers'} */ (t)].fil : '';
                A.marquer();
                A.ici();
              })
          }
        },
        h('span.lib', T.programme.changerTheme),
        h('span.val', A.b.theme ? T.programme.themes[/** @type {'devers'} */ (A.b.theme)] : T.programme.sansTheme),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    ),
  pourquoi(C.pourquoiObjectif)
];

export const etapeJours = (/** @type {Atelier} */ A) => [
  A.b.enParties && carteSemaine(A.b, A.dispo, A.marquer, A.ici),
  h('p.petit', { style: 'margin:0' }, C.joursAide),
  h(
    'section.carte.jours-cycle',
    { style: 'gap:0' },
    ...JOURS.map((nom, j) => {
      const liste = A.b.jours[String(j)] ?? [];
      return h(
        'div.ligne-jour-cycle',
        h('b', nom),
        h(
          'div.puces-act',
          { role: 'group', 'aria-label': nom },
          ...activitesProposees(Object.values(A.b.jours).flat())
            .map(x => x.cle)
            .map(a =>
              h(
                'button.puce-act',
                {
                  class: classeAct(a),
                  'aria-pressed': String(liste.includes(a)),
                  'aria-label': `${nom} : ${nomAct(a)}${combien(liste, a) > 1 ? `, ${C.nFois(combien(liste, a))}` : ''}`,
                  on: {
                    click: () => {
                      const l = A.b.jours[String(j)] ?? [];
                      if (combien(l, a) > 1) {
                        const d = String(l.filter(x => x.startsWith(`${a}#`)).at(-1)); // la dernière ajoutée part
                        A.b.jours[String(j)] = l.filter(x => x !== d);
                        delete A.b.moments?.[`${j}|${d}`];
                      } else A.b.jours[String(j)] = l.includes(a) ? l.filter(x => x !== a) : [...l, a].slice(0, 4);
                      A.b.roles = rolesDe(A.b.jours, A.b.roles);
                      A.marquer();
                      A.ici();
                    }
                  }
                },
                initialeAct(a),
                combien(liste, a) > 1 && h('span.fois', `×${combien(liste, a)}`)
              )
            )
        )
      );
    }),
    PL.seancesParSemaine(A.b.jours) > 0 &&
      h('button.btn.ajout', { 'data-nom': 'deux-fois', style: 'margin-top:8px', on: { click: () => panneauDeuxFois(A) } }, C.deuxFois)
  ),
  ...cartesJoursPleins(A),
  h('b', C.parSemaine(PL.seancesParSemaine(A.b.jours))),
  pourquoi(C.pourquoiJours)
];

export const etapePhases = (/** @type {Atelier} */ A) => [
  h('p.petit', { style: 'margin:0' }, C.phasesAide),
  h(
    'div.legende-phases',
    { role: 'group', 'aria-label': C.etapes[3] },
    ...PL.PHASES.map(p =>
      h(
        'button.puce-phase',
        {
          class: p,
          'aria-pressed': String(A.etat.pinceau === p),
          on: {
            click: () => {
              A.etat.pinceau = p;
              A.ici();
            }
          }
        },
        nomPhase(p)
      )
    )
  ),
  h(
    'div.semaines-phases',
    ...A.b.phases.map((p, i) =>
      h(
        'button.case-phase',
        {
          class: p,
          'aria-label': `S${i + 1} : ${nomPhase(p)}`,
          on: {
            click: () => {
              A.b.phases[i] = /** @type {any} */ (A.etat.pinceau);
              A.marquer();
              A.ici();
            }
          }
        },
        h('b', `S${i + 1}`),
        h('span', C.phasesCourt[/** @type {'base'} */ (p)] ?? '')
      )
    )
  ),
  h(
    'button.btn.tonal',
    {
      on: {
        click: () => {
          A.b.phases = PL.phasesParDefaut(A.b.semaines);
          A.marquer();
          A.ici();
        }
      }
    },
    C.phasesDefaut
  ),
  pourquoi(C.pourquoiPhases)
];

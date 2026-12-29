// L'étape Séances de l'assistant : une séance pour tout le cycle, pour une phase ou pour une seule semaine, en parties ou en
// texte.

import { momentDuCycle, ordreMoment, seul } from '../../noyau/memejour.js';
import { date, plusJours } from '../../noyau/dates.js';
import { duJour as duJourGrille } from '../../noyau/grille.js';
import { REPERES } from '../../noyau/modeles.js';
import { minutesDe } from '../../noyau/parties.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { C, lettreAct, nomPhase, P } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { nomAct } from '../commun/mesdonnees.js';
import { roue } from '../commun/roue.js';
import { ecrans } from '../registre.js';
import { pourquoi } from './etapesassistant.js';
import { JOURS, JOURS3 } from './jours.js';
import { momentEcrit } from './memejour.js';
import { defautDe, gabaritTests } from './gabarits.js';
import { partirDe, texteEnParties } from './partirde.js';

/** @typedef {import('../../noyau/plan.js').Gabarit} Gabarit */
/** @typedef {import('./assistant.js').Atelier} Atelier */

/** Une séance écrite en texte. @typedef {{titre: string, consigne: string, etapes: string, planB: string, duree: number}} Ecrit */

/**
 * Une séance écrite pour tout le cycle, ou la proposition de l'app.
 * @param {Atelier} A
 * @param {number} j
 * @param {string} a
 */
const pourTout = (A, j, a) => A.b.seances[PL.cleGabarit(PL.TOUTES, j, a)] ?? A.defaut()(a, '', j);

/** Les séances de la semaine, dans l'ordre. @param {Atelier} A */
export const lesSeances = A => {
  const l = [];
  for (let j = 0; j < 7; j++) {
    const ordre = (/** @type {string} */ a) => ordreMoment(momentDuCycle(A.b, j, a));
    for (const a of (A.b.jours[String(j)] ?? []).slice().sort((x, y) => ordre(x) - ordre(y))) l.push({ j, a });
  }
  return l;
};

/**
 * Une séance d'avant, une par phase, en texte ?
 * @param {Atelier} A
 * @param {number} j
 * @param {string} a
 */
export const parPhase = (A, j, a) =>
  !A.b.seances[PL.cleGabarit(PL.TOUTES, j, a)] && (!A.b.enParties || Object.keys(A.b.seances).some(k => k.endsWith(`|${j}|${a}`)));

const dureeEcrite = (/** @type {Atelier} */ A, /** @type {Gabarit} */ g) => {
  const m = g.duree || minutesDe(g.parties ?? []);
  return m ? P.environ(m) : '';
};

/**
 * Ouvre une séance de tout le cycle ; `semaine` : une seule.
 * @param {Atelier} A
 * @param {number} j
 * @param {string} a
 * @param {number} [semaine]
 * @param {Gabarit} [g]
 */
const ouvrirSeance = (A, j, a, semaine, g) => {
  const ex = semaine === undefined ? undefined : A.b.exceptions[PL.cleException(semaine, j, a)];
  const depart =
    g ?? (semaine === undefined ? pourTout(A, j, a) : (ex ?? PL.pourLaSemaine(PL.gabaritDe(A.b, semaine, j, a, A.defaut()), semaine)));
  if (!g && !depart.parties?.length && PL.etapesDe(depart).length && !A.b.enParties) {
    editerGabarit(A, semaine ?? A.etat.semaine, j, a);
    return;
  }
  if (!g && !depart.parties?.length && PL.etapesDe(depart).length) {
    editerTexte(A, j, a, semaine);
    return;
  }
  ecrans.ecranSeanceEnParties(A.racine, {
    titre: g?.titre || depart.titre || nomAct(a),
    sous: [JOURS[j].toLowerCase(), momentEcrit(A.b, j, a), semaine === undefined ? T.parties.pourTout : T.parties.seuleSemaine(semaine + 1)]
      .filter(Boolean)
      .join(' · '),
    gabarit: depart,
    cadre: { act: seul(a), semaines: A.b.semaines, phases: A.b.phases },
    semaine,
    b: A.b,
    proposee: () =>
      semaine === undefined
        ? defautDe({ ...A.b, enParties: true })(a, '', j)
        : PL.pourLaSemaine(defautDe({ ...A.b, enParties: true })(a, '', j), semaine),
    retour: A.ici,
    finir: n => {
      if (semaine === undefined) poserPourTout(A, j, a, n);
      else A.b.exceptions[PL.cleException(semaine, j, a)] = n;
      A.marquer();
      A.ici();
    },
    seulement: k => ouvrirSeance(A, j, a, k),
    enTexte: () => editerTexte(A, j, a, semaine)
  });
};

/**
 * Écrite pour tout le cycle, elle remplace celles des phases ; une semaine à part garde la sienne.
 * @param {Atelier} A
 * @param {number} j
 * @param {string} a
 * @param {Gabarit} n
 */
const poserPourTout = (A, j, a, n) => {
  for (const k of Object.keys(A.b.seances)) if (k.endsWith(`|${j}|${a}`)) delete A.b.seances[k];
  A.b.seances[PL.cleGabarit(PL.TOUTES, j, a)] = n;
};

/**
 * La même, en texte : une étape par ligne.
 * @param {Atelier} A
 * @param {number} j
 * @param {string} a
 * @param {number} [semaine]
 */
const editerTexte = (A, j, a, semaine) => {
  const g =
    semaine === undefined
      ? pourTout(A, j, a)
      : (A.b.exceptions[PL.cleException(semaine, j, a)] ?? PL.pourLaSemaine(PL.gabaritDe(A.b, semaine, j, a, A.defaut()), semaine));
  const v = {
    titre: g.titre ?? '',
    consigne: g.consigne ?? '',
    etapes: PL.etapesDe(g.parties?.length ? PL.pourLaSemaine(g, semaine ?? 0) : g).join('\n'),
    planB: g.planB ?? '',
    duree: g.duree ?? 0
  };
  panneau(C.seanceDe(JOURS[j], nomAct(a)), fermer => [
    ...champsTexte(A, v),
    h(
      'button.btn.moyen',
      {
        'data-nom': 'en-parties',
        on: {
          click: () => {
            fermer();
            ouvrirSeance(A, j, a, semaine, { ...v, etapes: [], parties: texteEnParties(PL.etapesDe({ etapes: v.etapes })) });
          }
        }
      },
      T.parties.enParties
    ),
    h(
      'button.btn.principal',
      {
        on: {
          click: () => {
            const n = gabaritEcrit(A, v);
            if (semaine === undefined) poserPourTout(A, j, a, n);
            else A.b.exceptions[PL.cleException(semaine, j, a)] = n;
            A.marquer();
            fermer();
            A.ici();
          }
        }
      },
      T.enregistrer
    )
  ]);
};

/** @param {Atelier} A @param {Ecrit} v @returns {Gabarit} */
const gabaritEcrit = (A, v) => ({
  titre: v.titre.trim(),
  consigne: v.consigne.trim(),
  etapes: PL.etapesDe({ etapes: v.etapes }),
  planB: v.planB.trim(),
  duree: Math.max(0, Math.min(600, Number(v.duree) || 0))
});

/** @param {Atelier} A @param {Ecrit} v */
const champsTexte = (A, v) => {
  const ch = (/** @type {'titre'|'consigne'|'etapes'|'planB'} */ k, /** @type {string} */ lib, multi = false) => {
    const el = /** @type {HTMLInputElement} */ (
      h(multi ? 'textarea.texte' : 'input.texte', {
        rows: multi ? 5 : undefined,
        maxlength: multi ? 2000 : 80,
        'aria-label': lib,
        on: {
          input: () => {
            v[k] = el.value;
          }
        }
      })
    );
    el.value = v[k];
    return h('label.champ', lib, el);
  };
  const d = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'number',
      min: 0,
      max: 600,
      inputmode: 'numeric',
      value: v.duree ? String(v.duree) : '',
      'aria-label': C.dureeMin,
      on: {
        input: () => {
          v.duree = Number(d.value) || 0;
        }
      }
    })
  );
  return [
    ch('titre', C.titreSeance),
    ch('etapes', C.etapesUneParLigne, true),
    ch('consigne', C.consigne, true),
    ch('planB', C.planB),
    h('label.champ', C.dureeMin, d)
  ];
};

const reglerTests = (/** @type {Atelier} */ A) => {
  const X = T.programme,
    t = A.b.tests;
  if (!t.actif) {
    t.debut = PL.jourTestsDebut(A.b.jours);
    t.fin = PL.jourTestsFin(A.b.jours);
  }
  const quand = (/** @type {number} */ w, /** @type {number} */ j) =>
    date(plusJours(A.b.debut, 7 * w + j), { weekday: 'long', day: 'numeric', month: 'long' });
  const jour = (/** @type {'debut'|'fin'} */ k, /** @type {string} */ lib, /** @type {number} */ w) =>
    h(
      'button.ligne',
      {
        on: {
          click: () =>
            roue(lib, [{ valeurs: JOURS.map((x, i) => ({ v: i, t: x })), choix: t[k] }], ([v]) => {
              t[k] = Number(v);
              A.marquer();
              A.ici();
            })
        }
      },
      h('span.lib', lib),
      h('span.val', quand(w, t[k])),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  const noms = gabaritTests().etapes;
  return h(
    'section.carte',
    { style: 'gap:6px', 'data-nom': 'tests-cycle' },
    h(
      'button.tete-bascule',
      {
        role: 'switch',
        'aria-checked': String(t.actif),
        on: {
          click: () => {
            t.actif = !t.actif;
            A.marquer();
            A.ici();
          }
        }
      },
      h('h2', X.tester),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    ),
    t.actif &&
      h(
        'div.lignes.lignes-plates',
        jour('debut', X.auDebut, 0),
        A.b.semaines > 1 && jour('fin', X.aLaFin, A.b.semaines - 1),
        h(
          'button.ligne',
          { on: { click: () => ecrans.ecranBatterie(A.racine, A.ici) } },
          h('span.lib', X.mesTests, h('span.petit', noms.slice(0, 4).join(', ') + (noms.length > 4 ? '…' : ''))),
          h('span.val', String(noms.length)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      ),
    h('span.petit', X.testsAide)
  );
};

export const etapeSeances = (/** @type {Atelier} */ A) => {
  if (A.b.enParties) {
    const l = lesSeances(A);
    return [
      (A.b.source === 'coach' || A.b.absentes.length > 0) &&
        h('button.btn', { 'data-nom': 'ouvrir-grille', on: { click: A.grille } }, T.grille.ouvrir),
      l.length
        ? h(
            'div.lignes',
            { 'data-nom': 'seances-cycle' },
            ...l.flatMap(({ j, a }) => {
              const vieux = parPhase(A, j, a),
                g = vieux ? PL.gabaritDe(A.b, 0, j, a, A.defaut()) : pourTout(A, j, a),
                ecrite = vieux || Boolean(A.b.seances[PL.cleGabarit(PL.TOUTES, j, a)]);
              return [
                h(
                  'button.ligne',
                  {
                    'data-seance': `${j}|${a}`,
                    on: { click: () => (vieux ? editerGabarit(A, A.etat.semaine, j, a) : ouvrirSeance(A, j, a)) }
                  },
                  lettreAct(a),
                  h(
                    'span.lib',
                    h('b', g.titre || nomAct(a)),
                    h(
                      'span.petit',
                      [
                        JOURS[j].toLowerCase(),
                        momentEcrit(A.b, j, a),
                        dureeEcrite(A, g),
                        g.parties?.length ? T.parties.nParties(g.parties.length) : PL.etapesDe(g).length ? T.parties.ecrite : '',
                        ecrite ? '' : T.parties.proposee
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    )
                  ),
                  h('span.val', ecrite ? '✓' : '›')
                ),
                ...A.b.phases
                  .map((_, w) => w)
                  .filter(w => A.b.exceptions[PL.cleException(w, j, a)])
                  .map(w =>
                    h(
                      'div.ligne.ligne-exception',
                      h(
                        'button.lib',
                        { on: { click: () => ouvrirSeance(A, j, a, w) } },
                        T.parties.seuleSemaine(w + 1),
                        h('span.petit', A.b.exceptions[PL.cleException(w, j, a)].titre || nomAct(a))
                      ),
                      h(
                        'button.btn.petit-btn',
                        {
                          'aria-label': `${C.retirer} : ${T.parties.seuleSemaine(w + 1)}`,
                          on: {
                            click: () => {
                              delete A.b.exceptions[PL.cleException(w, j, a)];
                              A.marquer();
                              A.ici();
                            }
                          }
                        },
                        C.retirer
                      )
                    )
                  )
              ];
            })
          )
        : h('p.aide', C.sansJour),
      l.length > 0 &&
        h(
          'button.btn.ajout',
          {
            'data-nom': 'voir-dosage',
            on: {
              click: () =>
                ecrans.ecranDosage(
                  A.racine,
                  A.b,
                  l.filter(x => !parPhase(A, x.j, x.a)).map(x => ({ ...x, g: structuredClone(pourTout(A, x.j, x.a)) })),
                  (j, a, g) => {
                    poserPourTout(A, j, a, g);
                    A.marquer();
                  },
                  A.ici
                )
            }
          },
          T.parties.voirDosage(A.b.semaines)
        ),
      l.length > 0 && reglerTests(A),
      pourquoi(C.pourquoiSeances)
    ];
  }
  const w = Math.min(A.etat.semaine, A.b.semaines - 1);
  const ph = A.b.phases[w] ?? '';
  const duJour = [];
  for (let j = 0; j < 7; j++)
    for (const a of duJourGrille(A.b, w, j)) duJour.push({ j, a, g: PL.pourLaSemaine(PL.gabaritDe(A.b, w, j, a, A.defaut()), w) });
  return [
    h(
      'div.semaines-choix',
      { role: 'group', 'aria-label': C.etapes[4] },
      ...A.b.phases.map((p, i) =>
        h(
          'button.puce',
          {
            class: `phase-${p}`,
            'aria-pressed': String(i === w),
            on: {
              click: () => {
                A.etat.semaine = i;
                A.ici();
              }
            }
          },
          `S${i + 1}`
        )
      )
    ),
    h('div.ligne-titre-carte', h('b', `S${w + 1} · ${nomPhase(ph)}`), h('span.petit', C.parSemaine(duJour.length))),
    ph && h('div.rappel', { style: 'padding:10px 12px' }, h('span', C.conseil(nomPhase(ph), REPERES[ph] ?? ''))),
    duJour.length
      ? h(
          'div.lignes',
          ...duJour.map(x =>
            h(
              'button.ligne',
              {
                on: {
                  click: () =>
                    A.b.seances[PL.cleGabarit(PL.TOUTES, x.j, x.a)]?.parties?.length
                      ? ouvrirSeance(A, x.j, x.a)
                      : editerGabarit(A, w, x.j, x.a)
                }
              },
              lettreAct(x.a),
              h(
                'span.lib',
                h('b', JOURS3[x.j]),
                ` · ${x.g.titre || nomAct(x.a)}`,
                h(
                  'span.petit',
                  [
                    C.nEtapes(PL.etapesDe(x.g).length),
                    x.g.duree ? P.environ(x.g.duree) : '',
                    x.g.planB ? C.planBCourt : '',
                    A.b.exceptions[PL.cleException(w, x.j, x.a)] ? C.pourCetteSemaine(w + 1) : ''
                  ]
                    .filter(Boolean)
                    .join(' · ')
                )
              ),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
        )
      : h('p.aide', C.sansJour),
    h('p.petit', { style: 'margin:0' }, C.seancesAide),
    pourquoi(C.pourquoiSeances)
  ];
};

/**
 * Modifier la séance d'une semaine : pour toute la phase, ou cette semaine seulement.
 * @param {Atelier} A
 * @param {number} w
 * @param {number} j
 * @param {string} a
 */
const editerGabarit = (A, w, j, a) => {
  const ph = A.b.phases[w] ?? '';
  const g = PL.gabaritDe(A.b, w, j, a, A.defaut());
  const ex = Boolean(A.b.exceptions[PL.cleException(w, j, a)]);
  const v = {
    titre: g.titre ?? '',
    consigne: g.consigne ?? '',
    etapes: PL.etapesDe(g).join('\n'),
    planB: g.planB ?? '',
    duree: g.duree ?? 0,
    seule: ex
  };
  panneau(C.seanceDe(JOURS[j], nomAct(a)), fermer => {
    const memes = A.b.phases.map((p, i) => (p === ph ? i + 1 : 0)).filter(Boolean);
    const portee = h('div.boites.portee', { style: 'grid-template-columns:1fr 1fr', role: 'group', 'aria-label': C.etapes[4] });
    const dessinerPortee = () =>
      portee.replaceChildren(
        h(
          'button.boite.boite-fin',
          {
            'aria-pressed': String(!v.seule),
            on: {
              click: () => {
                v.seule = false;
                dessinerPortee();
              }
            }
          },
          h('b', C.pourToute(nomPhase(ph))),
          h('span.petit', memes.map(k => `S${k}`).join(', '))
        ),
        h(
          'button.boite.boite-fin',
          {
            'aria-pressed': String(v.seule),
            on: {
              click: () => {
                v.seule = true;
                dessinerPortee();
              }
            }
          },
          h('b', C.pourCetteSemaine(w + 1)),
          h('span.petit', C.pourCetteSemaineAide)
        )
      );
    dessinerPortee();
    return [
      ...champsTexte(A, v),
      portee,
      // 1.6 : la même séance, une fois pour tout le cycle, en parties
      h(
        'button.ligne',
        {
          'data-nom': 'en-parties',
          on: {
            click: () => {
              fermer();
              ouvrirSeance(A, j, a, undefined, {
                ...gabaritEcrit(A, v),
                etapes: [],
                parties: texteEnParties(PL.etapesDe({ etapes: v.etapes }))
              });
            }
          }
        },
        h('span.lib', T.parties.enParties, h('span.petit', T.parties.enPartiesAide)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      h(
        'button.ligne',
        {
          'data-nom': 'partir-de',
          on: {
            click: () => {
              fermer();
              partirDe(seul(a), A.b, undefined, x => {
                if (x.parties?.length) {
                  ouvrirSeance(A, j, a, undefined, x);
                  return;
                }
                A.b.seances[PL.cleGabarit(ph, j, a)] = structuredClone(x);
                A.marquer();
                editerGabarit(A, w, j, a);
              });
            }
          }
        },
        h('span.lib', T.parties.partirDe, h('span.petit', T.parties.partirAide)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      h(
        'button.btn.principal',
        {
          on: {
            click: () => {
              const n = gabaritEcrit(A, v);
              if (v.seule) A.b.exceptions[PL.cleException(w, j, a)] = n;
              else {
                A.b.seances[PL.cleGabarit(ph, j, a)] = n;
                delete A.b.exceptions[PL.cleException(w, j, a)];
              }
              A.marquer();
              fermer();
              A.ici();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
};

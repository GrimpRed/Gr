// Écrire ou modifier une séance prévue.

import { depuisIso, iso, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { enEtapes, lireParties, minutesDe, partiesDe, pourSemaine } from '../../noyau/parties.js';
import { MOMENTS } from '../../noyau/memejour.js';
import { etapesDe, prevuesEntre } from '../../noyau/plan.js';
import { ajouter, changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { choixActivite, P } from '../commun/activite.js';
import { afficher, h, message } from '../commun/dom.js';
import { mesPrevues } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { panneauCompetition } from '../competition/creer.js';
import { choisirCoach } from '../cycle/choixcoach.js';
import { partirDe, texteEnParties } from '../cycle/partirde.js';
import { zoneParties } from '../cycle/zoneparties.js';
import { mesSites } from '../lieux/falaisecommun.js';
import { disciplinesDe, sallesEnService } from '../lieux/sallecommun.js';
import { choisirExercice } from '../outils/choisirexercice.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const V = T.prevue;

/**
 * « Une séance seule » (P4) ou modifier une séance prévue : jour, activité, source, titre, salle,
 * durée, consigne, étapes (une par ligne), plan B ; répéter n semaines pour une nouvelle.
 * @param {HTMLElement} racine @param {() => void} retour
 * @param {{existante?: Element, jour?: number}} [o]
 */
export function editeurPrevue(racine, retour, o = {}) {
  const p = o.existante;
  if (p && String(lire(p, 'activite', '')) === 'competition') {
    panneauCompetition('prevoir', { existante: p }, retour);
    return;
  } // 1.3
  const v = (/** @type {string} */ k, /** @type {unknown} */ d) => (p ? lire(p, k, d) : d);
  const etat = {
    jour: Number(v('jour', 0)) || o.jour || minuit(Date.now()),
    activite: String(v('activite', 'bloc')),
    source: String(v('source', 'moi')),
    coach: String(v('coach', '')),
    titre: String(v('titre', '')),
    salle: String(v('salle', '')),
    duree: Number(v('duree', 0)),
    effort: Number(v('effort', 0)),
    consigne: String(v('consigne', '')),
    etapes: etapesDe(p ?? { etapes: [] }).join('\n'),
    planB: String(v('planB', '')),
    repeter: 1,
    moment: String(v('moment', '')),
    // 1.6 : une séance neuve s'écrit en parties ; une séance en texte le reste, sauf si on la change
    parties: p ? partiesDe(p) : [],
    mode: /** @type {'parties'|'texte'} */ (p && !partiesDe(p).length && etapesDe(p).length ? 'texte' : 'parties')
  };
  const enTexte = () => etat.mode === 'texte' || etat.activite === 'tests';
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const dessiner = () => {
    const salles = [
      ...sallesEnService(p ? String(lire(p, 'salle', '')) : '').filter(s => disciplinesDe(s).includes(/** @type {any} */ (etat.activite))),
      ...(['bloc', 'voie'].includes(etat.activite) ? mesSites() : [])
    ];
    const coach = coffre.trouver(etat.coach);
    const champ = (/** @type {string} */ lib, /** @type {HTMLElement} */ el) => h('label.champ', lib, el);
    const entree = (/** @type {'titre'|'consigne'|'etapes'|'planB'} */ k, /** @type {string} */ lib, multi = false) => {
      const el = /** @type {HTMLInputElement} */ (
        h(multi ? 'textarea.texte' : 'input.texte', {
          rows: multi ? 4 : undefined,
          maxlength: multi ? 2000 : 80,
          'aria-label': lib,
          on: {
            input: (/** @type {Event} */ e) => {
              etat[k] = /** @type {HTMLInputElement} */ (e.target).value;
            }
          }
        })
      );
      el.value = etat[k];
      return champ(lib, el);
    };
    const jourEl = /** @type {HTMLInputElement} */ (
      h('input.texte', {
        type: 'date',
        value: iso(etat.jour),
        'aria-label': V.jour,
        on: {
          change: (/** @type {Event} */ e) => {
            const x = /** @type {HTMLInputElement} */ (e.target).value;
            if (x) {
              etat.jour = depuisIso(x);
              dessiner();
            }
          }
        }
      })
    );
    zone.replaceChildren(
      ...[
        champ(V.jour, jourEl),
        // 1.9 (PR10) : seulement quand une autre séance tombe ce jour-là
        (etat.moment ||
          prevuesEntre(mesPrevues(), minuit(etat.jour), plusJours(minuit(etat.jour), 1)).some(
            x => x.id !== p?.id && !lire(x, 'sautee', false)
          )) &&
          h(
            'div',
            { style: 'display:flex;flex-direction:column;gap:6px', 'data-nom': 'moment' },
            h('span.etiquette', V.moment, h('span.petit', { style: 'font-weight:400;margin-left:6px' }, V.momentAide)),
            h(
              'div.segments',
              { role: 'group', 'aria-label': V.moment },
              ...MOMENTS.map(k =>
                h(
                  'button',
                  {
                    'aria-pressed': String(etat.moment === k),
                    'data-moment': k,
                    on: {
                      click: () => {
                        etat.moment = etat.moment === k ? '' : k;
                        dessiner();
                      }
                    }
                  },
                  V.moments[k]
                )
              )
            )
          ),
        etat.activite !== 'tests' &&
          choixActivite(
            etat.activite,
            a => {
              etat.activite = a;
              dessiner();
            },
            V.activite
          ),
        h(
          'div.lignes',
          h(
            'button.ligne',
            {
              on: {
                click: () =>
                  choisirCoach(
                    etat.source === 'coach' ? etat.coach : 'moi',
                    id => {
                      if (id === 'moi') {
                        etat.source = 'moi';
                        etat.coach = '';
                      } else {
                        etat.source = 'coach';
                        etat.coach = id;
                      }
                      dessiner();
                    },
                    true
                  )
              }
            },
            h('span.lib', V.source),
            h('span.val', etat.source === 'coach' ? (coach ? String(lire(coach, 'nom', '')) : '?') : V.moi),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          salles.length > 0 &&
            h(
              'button.ligne',
              {
                on: {
                  click: () =>
                    roue(
                      V.salle,
                      [
                        {
                          valeurs: [{ v: '', t: V.aucuneSalle }, ...salles.map(s => ({ v: s.id, t: String(lire(s, 'nom', '')) }))],
                          choix: etat.salle
                        }
                      ],
                      ([x]) => {
                        etat.salle = String(x);
                        dessiner();
                      }
                    )
                }
              },
              h('span.lib', V.salle),
              h(
                'span.val',
                salles.find(s => s.id === etat.salle)
                  ? String(lire(/** @type {Element} */ (salles.find(s => s.id === etat.salle)), 'nom', ''))
                  : V.aucuneSalle
              ),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
          h(
            'button.ligne',
            {
              on: {
                click: () =>
                  roue(
                    C2.dureeMin,
                    [{ valeurs: [{ v: 0, t: '—' }, ...nombres(15, 240, 15, n => P.environ(n))], choix: etat.duree }],
                    ([x]) => {
                      etat.duree = Number(x);
                      dessiner();
                    }
                  )
              }
            },
            h('span.lib', C2.dureeMin),
            h('span.val', etat.duree ? P.environ(etat.duree) : '—'),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          etat.activite !== 'tests' &&
            h(
              'button.ligne',
              {
                on: {
                  click: () =>
                    roue(T.recos.effortVise, [{ valeurs: [{ v: 0, t: '—' }, ...nombres(1, 10)], choix: etat.effort }], ([x]) => {
                      etat.effort = Number(x);
                      dessiner();
                    })
                }
              },
              h('span.lib', T.recos.effortVise),
              h('span.val', etat.effort ? String(etat.effort) : '—'),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
          !p &&
            h(
              'button.ligne',
              {
                on: {
                  click: () =>
                    roue(V.repeter, [{ valeurs: nombres(1, 12, 1, V.repeterN), choix: etat.repeter }], ([x]) => {
                      etat.repeter = Number(x);
                      dessiner();
                    })
                }
              },
              h('span.lib', V.repeter),
              h('span.val', V.repeterN(etat.repeter)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
        ),
        entree('titre', V.titreChamp),
        entree('consigne', V.consigne, true),
        enTexte() && entree('etapes', C2.etapesUneParLigne, true),
        !enTexte() && zoneParties(etat.parties, { act: etat.activite, semaines: 1, phases: [] }, () => {}),
        !enTexte() &&
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                'data-nom': 'partir-de',
                on: {
                  click: () =>
                    partirDe(etat.activite, undefined, undefined, g => {
                      etat.titre = g.titre ?? '';
                      etat.consigne = g.consigne ?? '';
                      etat.planB = g.planB ?? '';
                      etat.duree = g.duree ?? 0;
                      etat.parties = g.parties?.length
                        ? pourSemaine(lireParties(g.parties), 0)
                        : texteEnParties(etapesDe({ etapes: g.etapes }));
                      dessiner();
                    })
                }
              },
              h('span.lib', T.parties.partirDe, h('span.petit', T.parties.partirAide)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
            h(
              'button.ligne',
              {
                'data-nom': 'en-texte',
                on: {
                  click: () => {
                    etat.etapes = enEtapes(etat.parties).join('\n');
                    etat.mode = 'texte';
                    dessiner();
                  }
                }
              },
              h('span.lib', T.parties.enTexte, h('span.petit', T.parties.enTexteAide)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          ),
        enTexte() &&
          etat.activite !== 'tests' &&
          h(
            'button.btn.tonal',
            {
              'data-nom': 'en-parties',
              on: {
                click: () => {
                  etat.parties = texteEnParties(
                    etat.etapes
                      .split('\n')
                      .map(x => x.trim())
                      .filter(Boolean)
                  );
                  etat.mode = 'parties';
                  dessiner();
                }
              }
            },
            T.parties.enParties
          ),
        enTexte() &&
          etat.activite !== 'tests' &&
          h(
            'button.btn.tonal',
            {
              on: {
                click: () =>
                  choisirExercice(nom => {
                    etat.etapes = [etat.etapes.trimEnd(), `« ${nom} »`].filter(Boolean).join('\n');
                    dessiner();
                  })
              }
            },
            T.biblio.dansPlan
          ),
        entree('planB', C2.planB)
      ].filter(x => x instanceof Node)
    );
  };
  dessiner();
  const enregistrer = async () => {
    const valeurs = {
      activite: etat.activite,
      source: etat.source,
      coach: etat.source === 'coach' ? etat.coach : '',
      titre: etat.titre.trim(),
      salle: etat.salle,
      duree: etat.duree,
      effort: etat.effort,
      consigne: etat.consigne.trim(),
      planB: etat.planB.trim(),
      ...(etat.moment || (p && lire(p, 'moment', '')) ? { moment: etat.moment } : {})
    };
    const parties = enTexte() ? [] : etat.parties.filter(x => x.lignes.length);
    Object.assign(valeurs, {
      etapes: enTexte()
        ? etat.etapes
            .split('\n')
            .map(x => x.trim())
            .filter(Boolean)
        : enEtapes(parties),
      ...(parties.length || (p && partiesDe(p).length) ? { parties } : {}),
      ...(!valeurs.duree && parties.length ? { duree: minutesDe(parties) } : {})
    });
    if (p) {
      const el = coffre.trouver(p.id) ?? p;
      const jourChange = minuit(Number(lire(el, 'jour', 0))) !== minuit(etat.jour),
        change = Object.entries(valeurs).some(([k, x]) => JSON.stringify(x) !== JSON.stringify(lire(el, k, x === 0 ? 0 : '')));
      await changer(el, {
        ...valeurs,
        jour: minuit(etat.jour),
        ...(jourChange ? { deplacee: true } : {}),
        // 1.12 (Q528) : une séance du cycle changée ici garde ce changement quand le cycle est modifié
        ...(lire(el, 'cycle', '') && change ? { aPart: true } : {})
      });
      message(T.enregistrer + ' ✓');
    } else {
      await ensemble(async () => {
        for (let i = 0; i < etat.repeter; i++) await ajouter('prevue', { ...valeurs, jour: plusJours(etat.jour, 7 * i) });
      });
      message(etat.repeter > 1 ? V.creees(etat.repeter) : V.cree);
    }
    retour();
  };
  afficher(
    racine,
    h(
      'section.ecran',
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', p ? V.modifierTitre : V.nouvelle)
      ),
      h('div.contenu', zone),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, T.cycle.annuler),
        h('button.btn.principal', { on: { click: enregistrer } }, p ? T.enregistrer : V.creer)
      )
    )
  );
}

const C2 = T.cycle;

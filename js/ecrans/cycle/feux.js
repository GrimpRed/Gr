// Les feux verts d'un cycle (Gᴿ 1.6, toile page 32, W12 et W21) : leur texte, où ils en sont, et l'étape de l'assistant qui
// les règle : cote (en tête, depuis le début du cycle), séances faites, douleur, test, objectif de Cap, texte ; et la règle.

import { jourMois, plusJours } from '../../noyau/dates.js';
import { COMMUNE, INCLINAISONS } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { C, sousObjectif } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { mesDouleurs, mesMesures, mesReussites, mesSeances, mesTests, prevuesDu } from '../commun/mesdonnees.js';
import { colonneTaux, nombres, roue } from '../commun/roue.js';
import { zonesProposees } from '../corps/zones.js';
import { coteDepart, segLieu } from '../lieux/falaisecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/plan.js').Feu} Feu */
/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */

const X = T.programme;

/** Le texte d'un feu vert. @param {Feu} f */
export function texteFeu(f) {
  const o = f.type === 'objectif' ? coffre.trouver(f.objectif) : undefined;
  return T.feuEcrit(
    f,
    o ? String(lire(o, 'titre', '')) : '',
    f.type === 'cote' && f.inclinaison ? (INCLINAISONS[/** @type {'dalle'} */ (f.inclinaison)]?.nom.toLowerCase() ?? '') : ''
  );
}

/** Ce qu'un feu regarde dans un cycle. @param {Element} c */
export const duCycle = c => ({
  debut: Number(lire(c, 'debut', 0)),
  fin: PL.finCycle(c),
  prevues: prevuesDu(c),
  seances: mesSeances(),
  douleurs: mesDouleurs(),
  mesures: mesMesures()
});

/** Où en sont les feux d'un cycle. @param {Element} c */
export function etatsFeux(c) {
  const ps = mesReussites(),
    feux = /** @type {Feu[]} */ (lire(c, 'feux', [])),
    cy = duCycle(c);
  const etats = feux.map(f => PL.etatFeu(f, ps, coffre.trouver, Date.now(), cy)),
    regle = /** @type {{facultatifs: number}|null} */ (lire(c, 'regle', null));
  return {
    feux,
    etats,
    verts: etats.filter(e => e.atteint).length,
    regle,
    tenue: PL.regleTenue(
      feux,
      etats.map(e => e.atteint),
      regle
    )
  };
}

/**
 * Régler un feu, neuf ou pas.
 * @param {Feu['type']} type
 * @param {Feu|null} f
 * @param {(f: Feu) => void} fini
 * @param {() => Element[]} objectifs
 */
function panneauFeu(type, f, fini, objectifs) {
  const titre = X.feux[type][0],
    ligne = (/** @type {string} */ lib, /** @type {string} */ v, /** @type {() => void} */ g, nom = '', aide = '') =>
      h(
        'button.ligne',
        { 'data-nom': nom || undefined, on: { click: g } },
        h('span.lib', lib, aide && h('span.petit', aide)),
        h('span.val', v),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      );
  const garde = f?.obligatoire ? { obligatoire: true } : {};
  if (type === 'objectif') {
    const l = objectifs();
    panneau(titre, fermer => [
      h('p.petit', { style: 'margin:0' }, C.feuObjectifAide),
      l.length
        ? h(
            'div.lignes',
            ...l.map(x =>
              h(
                'button.ligne',
                {
                  on: {
                    click: () => {
                      fermer();
                      fini({ type: 'objectif', objectif: x.id });
                    }
                  }
                },
                h('span.lib', String(lire(x, 'titre', '')), h('span.petit', sousObjectif(x))),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            )
          )
        : h('p.aide', C.aucunObjectifCap)
    ]);
    return;
  }
  if (type === 'texte') {
    panneau(C.feuTexte, fermer => {
      const t = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'text', maxlength: 200, 'aria-label': C.critere, value: f?.type === 'texte' ? f.texte : '' })
      );
      return [
        h('label.champ', C.critere, t),
        h(
          'button.btn.principal',
          {
            on: {
              click: () => {
                if (!t.value.trim()) return;
                fermer();
                fini({ type: 'texte', texte: t.value.trim(), ...garde });
              }
            }
          },
          T.enregistrer
        )
      ];
    });
    return;
  }
  panneau(titre, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:11px' }),
      ok = (/** @type {() => Feu|null} */ g) =>
        h(
          'button.btn.principal',
          {
            'data-nom': 'ok-feu',
            on: {
              click: () => {
                const x = g();
                if (x) {
                  fermer();
                  fini({ ...x, ...garde });
                }
              }
            }
          },
          T.enregistrer
        );
    if (type === 'cote') {
      const v =
        f?.type === 'cote'
          ? {
              discipline: f.discipline,
              cote: f.cote,
              blocs: f.blocs,
              lieu: f.lieu ?? /** @type {'salle'} */ ('salle'),
              taux: f.taux ?? 0,
              inclinaison: f.inclinaison ?? '',
              tete: f.assurage === 'tete',
              cycle: f.depuis === 'cycle'
            }
          : {
              discipline: /** @type {'bloc'|'voie'} */ ('bloc'),
              cote: '6A',
              blocs: 3,
              lieu: /** @type {'salle'|'falaise'} */ ('salle'),
              taux: 0,
              inclinaison: '',
              tete: false,
              cycle: true
            };
      const radio = (
        /** @type {string} */ t,
        /** @type {string} */ aide,
        /** @type {boolean} */ on,
        /** @type {() => void} */ g,
        nom = ''
      ) =>
        h(
          'button.ligne',
          {
            role: 'radio',
            'aria-checked': String(on),
            'data-nom': nom || undefined,
            on: {
              click: () => {
                g();
                d();
              }
            }
          },
          h('span.radio-rond', { 'aria-hidden': 'true' }),
          h('span.lib', t, aide && h('span.petit', aide))
        );
      const d = () =>
        zone.replaceChildren(
          ...[
            h(
              'div.segments',
              { role: 'group', 'aria-label': C.discipline },
              .../** @type {const} */ (['bloc', 'voie']).map(x =>
                h(
                  'button',
                  {
                    'aria-pressed': String(v.discipline === x),
                    on: {
                      click: () => {
                        v.discipline = x;
                        v.cote = coteDepart(x, v.cote);
                        d();
                      }
                    }
                  },
                  T.seance.activites[x]
                )
              )
            ),
            segLieu(v.lieu, l => {
              v.lieu = l;
              d();
            }),
            h(
              'div.lignes',
              ligne(C.combien, String(v.blocs), () =>
                roue(C.combien, [{ valeurs: nombres(1, 20), choix: v.blocs }], ([x]) => {
                  v.blocs = Number(x);
                  d();
                })
              ),
              ligne(C.cote, v.cote, () =>
                roue(C.cote, [{ valeurs: COMMUNE[v.discipline].map(x => ({ v: x, t: x })), choix: v.cote }], ([x]) => {
                  v.cote = String(x);
                  d();
                })
              ),
              ligne(
                T.parties.inclinaison,
                v.inclinaison ? INCLINAISONS[/** @type {'dalle'} */ (v.inclinaison)].nom.toLowerCase() : T.parties.toutes,
                () =>
                  roue(
                    T.parties.inclinaison,
                    [
                      {
                        valeurs: [{ v: '', t: T.parties.toutes }, ...Object.entries(INCLINAISONS).map(([k, i]) => ({ v: k, t: i.nom }))],
                        choix: v.inclinaison
                      }
                    ],
                    ([x]) => {
                      v.inclinaison = String(x);
                      d();
                    }
                  )
              ),
              ligne(
                T.stats.tauxTitre,
                v.taux ? `${v.taux} %` : T.stats.tauxSans,
                () =>
                  roue(
                    T.stats.tauxTitre,
                    [colonneTaux(v.taux)],
                    ([x]) => {
                      v.taux = Number(x);
                      d();
                    },
                    { aide: T.stats.tauxAide }
                  ),
                'taux'
              )
            ),
            v.discipline === 'voie' && v.lieu === 'salle' && h('b', `${T.parties.comment} ?`),
            v.discipline === 'voie' &&
              v.lieu === 'salle' &&
              h(
                'div.lignes',
                { role: 'radiogroup' },
                radio(T.parties.peuImporte, '', !v.tete, () => {
                  v.tete = false;
                }),
                radio(
                  `${T.parties.enTete} seulement`,
                  X.enTeteAide,
                  v.tete,
                  () => {
                    v.tete = true;
                  },
                  'en-tete'
                )
              ),
            h('b', X.compteDepuis),
            h(
              'div.lignes',
              { role: 'radiogroup' },
              radio(
                X.debutCycle,
                X.debutCycleAide,
                v.cycle,
                () => {
                  v.cycle = true;
                },
                'depuis-cycle'
              ),
              radio(
                X.quatre,
                '',
                !v.cycle,
                () => {
                  v.cycle = false;
                },
                'depuis-4'
              )
            ),
            ok(() => ({
              type: 'cote',
              discipline: v.discipline,
              cote: coteDepart(v.discipline, v.cote),
              blocs: v.blocs,
              ...(v.lieu === 'falaise' ? { lieu: v.lieu } : {}),
              ...(v.taux ? { taux: v.taux } : {}),
              ...(v.inclinaison ? { inclinaison: v.inclinaison } : {}),
              ...(v.discipline === 'voie' && v.lieu === 'salle' && v.tete ? { assurage: 'tete' } : {}),
              ...(v.cycle ? { depuis: 'cycle' } : {})
            }))
          ].filter(x => x instanceof Node)
        );
      d();
    } else if (type === 'seances') {
      const v = { n: f?.type === 'seances' ? f.n : 12, grimpe: f?.type === 'seances' && f.quoi === 'grimpe' };
      const d = () =>
        zone.replaceChildren(
          h(
            'div.lignes',
            ligne(X.seancesFaites, String(v.n), () =>
              roue(X.seancesFaites, [{ valeurs: nombres(1, 120), choix: v.n }], ([x]) => {
                v.n = Number(x);
                d();
              })
            )
          ),
          h('span.etiquette', X.compter),
          h(
            'div.segments',
            { role: 'group', 'aria-label': X.compter, 'data-nom': 'quelles-seances' },
            ...[false, true].map(g =>
              h(
                'button',
                {
                  'aria-pressed': String(v.grimpe === g),
                  on: {
                    click: () => {
                      v.grimpe = g;
                      d();
                    }
                  }
                },
                g ? X.grimpeSeule : X.toutesSeances
              )
            )
          ),
          ok(() => ({ type: 'seances', n: v.n, ...(v.grimpe ? { quoi: 'grimpe' } : {}) }))
        );
      d();
    } else if (type === 'douleur') {
      const v = f?.type === 'douleur' ? { ...f } : { zone: 'doigts', max: 2, semaines: 2 },
        zones = [{ v: '', t: C.feuPartout }, ...zonesProposees().map(([k, t]) => ({ v: k, t }))];
      const d = () =>
        zone.replaceChildren(
          h(
            'div.lignes',
            ligne(X.zone, zones.find(z => z.v === v.zone)?.t ?? '', () =>
              roue(X.zone, [{ valeurs: zones, choix: v.zone }], ([x]) => {
                v.zone = String(x);
                d();
              })
            ),
            ligne(X.max, `${v.max} sur 10`, () =>
              roue(X.max, [{ valeurs: nombres(0, 6, 1, n => `${n} sur 10`), choix: v.max }], ([x]) => {
                v.max = Number(x);
                d();
              })
            ),
            ligne(X.pendant, X.dernieres(v.semaines), () =>
              roue(X.pendant, [{ valeurs: nombres(1, 12, 1, X.dernieres), choix: v.semaines }], ([x]) => {
                v.semaines = Number(x);
                d();
              })
            )
          ),
          ok(() => ({ type: 'douleur', zone: v.zone, max: v.max, semaines: v.semaines }))
        );
      d();
    } else {
      const l = mesTests(),
        v = { test: f?.type === 'test' ? f.test : (l[0]?.nom ?? '') },
        cible = /** @type {HTMLInputElement} */ (
          h('input.texte', {
            type: 'text',
            inputmode: 'decimal',
            maxlength: 8,
            'aria-label': X.viser,
            value: f?.type === 'test' ? String(f.cible).replace('.', ',') : ''
          })
        );
      const d = () => {
        const t = l.find(x => x.nom === v.test);
        zone.replaceChildren(
          h(
            'div.lignes',
            ligne(X.quelTest, v.test, () =>
              roue(X.quelTest, [{ valeurs: l.map(x => ({ v: x.nom, t: x.nom })), choix: v.test }], ([x]) => {
                v.test = String(x);
                d();
              })
            )
          ),
          h('label.champ', `${X.viser}${t?.unite ? ` (${t.unite})` : ''} · ${t?.sens === 'bas' ? '≤' : '≥'}`, cible),
          ok(() => {
            const n = Number(cible.value.replace(',', '.'));
            return cible.value.trim() && Number.isFinite(n) && t
              ? { type: 'test', test: t.nom, cible: n, unite: t.unite, sens: t.sens }
              : null;
          })
        );
      };
      d();
    }
    return [zone];
  });
}

/**
 * L'étape « Feux verts » : la liste, un feu à ajouter, la règle.
 * @param {Brouillon} b
 * @param {() => void} marquer
 * @param {() => void} ici
 * @param {() => Element[]} objectifs ceux de Cap
 * @param {() => Feu[]} proposes
 * @returns {Array<Node|string|false>}
 */
export function etapeDesFeux(b, marquer, ici, objectifs, proposes) {
  const poser = (/** @type {Feu} */ f, i = -1) => {
    if (i < 0) b.feux.push(f);
    else b.feux[i] = f;
    if (f.type === 'objectif' && !b.objectifs.includes(f.objectif)) b.objectifs.push(f.objectif);
    marquer();
    ici();
  };
  const ajouter = () =>
    panneau(X.quelFeu, fermer => [
      h(
        'div.lignes',
        .../** @type {const} */ (['cote', 'seances', 'douleur', 'test', 'objectif', 'texte']).map(k =>
          h(
            'button.ligne',
            {
              'data-feu': k,
              on: {
                click: () => {
                  fermer();
                  panneauFeu(
                    k,
                    null,
                    f => poser(f),
                    () => objectifs().filter(x => !b.feux.some(f => f.type === 'objectif' && f.objectif === x.id))
                  );
                }
              }
            },
            h('span.lib', X.feux[k][0], h('span.petit', X.feux[k][1])),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      )
    ]);
  const fac = b.feux.filter(f => !f.obligatoire).length,
    obl = b.feux.length - fac,
    n = b.regle ? Math.min(b.regle.facultatifs, fac) : fac;
  return [
    h('p.petit', { style: 'margin:0' }, X.vers(jourMois(plusJours(b.debut, 7 * b.semaines - 1)))),
    b.feux.length > 0 &&
      h(
        'section.carte',
        { style: 'gap:0', 'data-nom': 'mes-feux' },
        h('h2', X.mesFeux, h('span.petit', String(b.feux.length))),
        ...b.feux.map((f, i) =>
          h(
            'div.feu-reglable',
            h(
              'button.lib',
              { on: { click: () => (f.type === 'objectif' ? undefined : panneauFeu(f.type, f, x => poser(x, i), objectifs)) } },
              h('b', texteFeu(f)),
              h('span.petit', X.feux[f.type][1])
            ),
            h(
              'button.bascule-feu',
              {
                'aria-pressed': String(Boolean(f.obligatoire)),
                'aria-label': `${texteFeu(f)} : ${f.obligatoire ? X.obligatoire : X.facultatif}`,
                on: {
                  click: () => {
                    const { obligatoire, ...reste } = f;
                    b.feux[i] = /** @type {Feu} */ (obligatoire ? reste : { ...f, obligatoire: true });
                    marquer();
                    ici();
                  }
                }
              },
              f.obligatoire ? X.obligatoire : X.facultatif
            ),
            h(
              'button.retirer-feu',
              {
                'aria-label': `${C.retirer} : ${texteFeu(f)}`,
                on: {
                  click: () => {
                    b.feux.splice(i, 1);
                    marquer();
                    ici();
                  }
                }
              },
              '✕'
            )
          )
        )
      ),
    b.feux.length === 0 && h('p.aide', C.aucunFeu),
    b.feux.length === 0 &&
      h(
        'button.btn.tonal',
        {
          'data-nom': 'proposer-feux',
          on: {
            click: () => {
              b.feux.push(...proposes());
              marquer();
              ici();
            }
          }
        },
        X.proposerFeux
      ),
    h('button.btn.ajout', { 'data-nom': 'plus-feu', on: { click: ajouter } }, X.plusFeu),
    fac > 0 &&
      b.feux.length > 1 &&
      h(
        'section.carte',
        { style: 'gap:8px', 'data-nom': 'regle' },
        h('h2', X.maRegle),
        h(
          'div.phrase-regle',
          h('span', obl ? X.regleAvant : X.regleAvantSans),
          h(
            'button.nombre-regle',
            {
              'aria-label': `${X.combienFac} : ${n}`,
              on: {
                click: () =>
                  roue(X.combienFac, [{ valeurs: nombres(0, fac), choix: n }], ([v]) => {
                    b.regle = { facultatifs: Number(v) };
                    marquer();
                    ici();
                  })
              }
            },
            String(n)
          ),
          h('span', obl ? X.regleApres(fac) : X.regleApresSans(fac))
        ),
        h('span.petit', X.regleAide)
      )
  ];
}

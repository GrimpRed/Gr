// Une ligne d'une partie : ce qu'on y fait, et combien, semaine par semaine.

import { ROUTINES } from '../../noyau/bibliotheque.js';
import { COMMUNE, INCLINAISONS } from '../../noyau/echelles.js';
import * as PA from '../../noyau/parties.js';
import { dosePour } from '../../noyau/programme.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { mesTests } from '../commun/mesdonnees.js';
import { nombres, roue, roueEnLigne } from '../commun/roue.js';
import { choisirExercice } from '../outils/choisirexercice.js';
import { exemples } from '../commun/exemples.js';
import { doseDe, mesNiveaux } from './gabarits.js';
import { dejaEcrit, retenirEcrit } from './dejaecrit.js';

/** @typedef {import('../../noyau/parties.js').Partie} Partie */
/** @typedef {import('../../noyau/parties.js').Ligne} Ligne */

const X = T.parties;

/**
 * Où s'écrit la séance : les semaines du cycle (1 hors cycle), leurs phases, l'activité.
 * @typedef {{act: string, semaines: number, phases: string[]}} Cadre
 */

// ---- Une séance : ses parties ----
/**
 * Le bas d'un nombre par semaine, écrit : « 6 · 6 · 8 · 8 · 10 · 0 » (rien s'il ne change pas).
 * @param {Ligne} l
 * @param {number} semaines
 */
export const suite = (l, semaines) =>
  semaines > 1 && l.n.length && PA.varie({ n: PA.etendre(l.n, semaines) }) ? PA.etendre(l.n, semaines).join(' · ') : '';

/**
 * Ajouter dans une partie (W4).
 * @param {Partie} p
 * @param {Cadre} c
 * @param {(l: Ligne) => void} fini
 */
export function panneauAjouterLigne(p, c, fini) {
  const d = /** @type {'bloc'|'voie'} */ (c.act === 'voie' ? 'voie' : 'bloc'),
    grimpe = c.act === 'bloc' || c.act === 'voie';
  const nomme = (/** @type {'routine'|'test'} */ type, /** @type {string} */ titre, /** @type {string[]} */ noms) =>
    panneau(titre, fermer => [
      h(
        'div.lignes',
        ...noms.map(n =>
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  fini({ type, nom: n, n: [] });
                }
              }
            },
            h('span.lib', n),
            h('span.val', '+')
          )
        )
      )
    ]);
  /** @type {Record<string, () => void>} */
  const faire = {
    grimper: () => {
      const n = mesNiveaux()[d];
      const l = PA.grimper(d, COMMUNE[d][Math.max(0, (n ? COMMUNE[d].indexOf(n) : 5) - 1)]);
      panneauLigne(
        l,
        c,
        x => {
          if (x) fini(x);
        },
        true
      );
    },
    exercice: () =>
      choisirExercice(nom => {
        const l = PA.exercice(nom, dosePour(doseDe(nom), c.act));
        fini({ ...l, n: PA.etendre(l.n, c.semaines) });
      }),
    routine: () =>
      nomme(
        'routine',
        X.choisirRoutine,
        ROUTINES.map(r => r.nom)
      ),
    test: () =>
      nomme(
        'test',
        X.choisirTest,
        mesTests().map(t => t.nom)
      ),
    texte: () =>
      panneauLigne(
        { type: 'texte', texte: '', unite: '', n: [] },
        c,
        x => {
          if (x) fini(x);
        },
        true
      )
  };
  const ordre =
    p.sorte === 'grimpe' && grimpe
      ? ['grimper', 'exercice', 'routine', 'test', 'texte']
      : p.sorte === 'echauffement'
        ? ['routine', 'exercice', ...(grimpe ? ['grimper'] : []), 'texte']
        : ['exercice', 'routine', 'test', 'texte'];
  panneau(X.ajouterDans(X.sortes[p.sorte]), fermer => [
    h(
      'div.lignes',
      ...ordre.map(k => {
        const t = X.ajouts[/** @type {'grimper'} */ (k)];
        return h(
          'button.ligne',
          {
            'data-ajout': k,
            on: {
              click: () => {
                fermer();
                faire[k]();
              }
            }
          },
          h('span.lib', h('b', t[0]), h('span.petit', t[1])),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        );
      })
    )
  ]);
}

/**
 * Régler une ligne (W3) : ce qu'on fait, puis combien, semaine par semaine.
 * @param {Ligne} ligne @param {Cadre} c @param {(l: Ligne|null) => void} fini null : retirer @param {boolean} [neuve]
 */
export function panneauLigne(ligne, c, fini, neuve = false) {
  const l = /** @type {Ligne} */ (structuredClone(ligne));
  if (l.n.length) l.n = PA.etendre(l.n, c.semaines);
  const etat = { semaine: 0 };
  const ligneChoix = (/** @type {string} */ lib, /** @type {string} */ v, /** @type {() => void} */ f, nom = '') =>
    h(
      'button.ligne',
      { 'data-nom': nom || undefined, on: { click: f } },
      h('span.lib', lib),
      h('span.val', v),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  const champ = (
    /** @type {string} */ lib,
    /** @type {string} */ v,
    /** @type {(t: string) => void} */ f,
    /** @type {Array<{titre: string, l: readonly string[]}>} */ aides = [],
    max = 160
  ) => {
    const el = /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'text', maxlength: max, 'aria-label': lib, on: { input: () => f(el.value) } })
    );
    el.value = v;
    return h('div.champ-exemples', h('label.champ', lib, el), exemples(el, aides));
  };
  const err = h('p.erreur', { role: 'alert' });
  panneau(l.type === 'grimper' ? X.ajouts.grimper[0] : l.type === 'texte' ? X.ajouts.texte[0] : l.nom, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:11px' }),
      titre = h('b.titre-ligne', { role: 'status' });
    const dire = () => {
      titre.textContent = PA.titreLigne(l, l.n.length ? etat.semaine : undefined);
    };
    /** Les semaines où la ligne est là, sans nombre. */
    const presence = () => {
      const n = l.n.length ? l.n : Array(c.semaines).fill(1);
      return [
        h('b', X.quand),
        h(
          'div.cases-dosage',
          { role: 'group', 'aria-label': X.quand },
          ...n.map((v, i) =>
            h(
              'button.case-dosage',
              {
                class: c.phases[i] ?? '',
                'aria-pressed': String(v > 0),
                'aria-label': X.semaineN(i + 1, v ? '✓' : X.pasLa),
                on: {
                  click: () => {
                    const m = [...n];
                    m[i] = v ? 0 : 1;
                    l.n = m.every(Boolean) ? [] : m;
                    // 1.14 (B39) : ce sont des semaines, pas des séries
                    if (l.type === 'exercice') l.sansSerie = l.n.length > 0;
                    d();
                  }
                }
              },
              h('span', `S${i + 1}`),
              h('b', v ? '✓' : '–')
            )
          )
        )
      ];
    };
    const dosage = () => {
      const unite =
        l.type === 'grimper'
          ? l.mode === 'essais'
            ? X.essais
            : l.mode === 'duree'
              ? X.min
              : l.discipline === 'voie'
                ? T.seance.activites.voie.toLowerCase() + 's'
                : T.seance.activites.bloc.toLowerCase() + 's'
          : l.type === 'exercice'
            ? X.series
            : l.type === 'texte'
              ? l.unite
              : X.fois;
      const cases = h('div.cases-dosage', { role: 'group', 'aria-label': X.combien });
      const dc = () =>
        cases.replaceChildren(
          ...l.n.map((v, i) =>
            h(
              'button.case-dosage',
              {
                class: c.phases[i] ?? '',
                'aria-pressed': String(i === etat.semaine),
                'aria-label': X.semaineN(i + 1, v ? `${v} ${unite}` : X.pasLa),
                on: {
                  click: () => {
                    etat.semaine = i;
                    dc();
                    poser();
                    dire();
                  }
                }
              },
              h('span', `S${i + 1}`),
              h('b', String(v))
            )
          )
        );
      const max = l.type === 'grimper' && l.mode === 'duree' ? 120 : l.type === 'texte' ? 120 : X.nMax,
        zr = h('div');
      const poser = () =>
        zr.replaceChildren(
          roueEnLigne(
            X.combien,
            [{ valeurs: nombres(c.semaines > 1 ? 0 : 1, Math.max(max, ...l.n), 1, n => `${n} ${unite}`), choix: l.n[etat.semaine] }],
            ([v]) => {
              l.n[etat.semaine] = Number(v);
              dc();
              dire();
            },
            { nom: 'combien' }
          )
        );
      dc();
      poser();
      const leg = c.phases.lastIndexOf('decharge');
      return [
        h('b', c.semaines > 1 ? X.combien : X.combienSeul),
        c.semaines > 1 && cases,
        zr,
        c.semaines > 1 &&
          h(
            'div.rangee.deux',
            h(
              'button.btn.moyen',
              {
                'data-nom': 'pareil',
                on: {
                  click: () => {
                    l.n = l.n.map(() => l.n[etat.semaine]);
                    dc();
                    dire();
                  }
                }
              },
              X.pareil
            ),
            leg > 0 &&
              h(
                'button.btn.moyen',
                {
                  'data-nom': 'alleger',
                  on: {
                    click: () => {
                      const autres = l.n.filter((_, i) => i !== leg),
                        m = autres.reduce((a, b) => a + b, 0) / autres.length;
                      l.n[leg] = l.type === 'grimper' && l.mode === 'essais' ? 0 : Math.max(1, Math.round(m / 2));
                      etat.semaine = leg;
                      dc();
                      poser();
                      dire();
                    }
                  }
                },
                X.alleger(`S${leg + 1}`)
              )
          ),
        c.semaines > 1 && h('span.petit', X.zero)
      ];
    };
    const d = () => {
      dire();
      /** @type {Array<Node|string|false|null|undefined>} */
      let haut = [];
      if (l.type === 'grimper') {
        const cotes = COMMUNE[l.discipline];
        haut = [
          h(
            'div.segments',
            { role: 'group', 'aria-label': X.mode },
            ...PA.MODES.map(m =>
              h(
                'button',
                {
                  'aria-pressed': String(l.mode === m),
                  'data-mode': m,
                  on: {
                    click: () => {
                      l.mode = m;
                      d();
                    }
                  }
                },
                X.modes[m]
              )
            )
          ),
          h(
            'div.lignes.lignes-plates',
            ligneChoix(
              X.cote,
              PA.coteEcrite(l),
              () =>
                roue(
                  X.cote,
                  [
                    { valeurs: cotes.map(v => ({ v, t: v })), choix: l.cote },
                    {
                      valeurs: [{ v: '', t: X.seulement }, ...cotes.slice(1).map(v => ({ v, t: v })), { v: 'plus', t: X.plusDur }],
                      choix: l.jusqua
                    }
                  ],
                  ([de, a]) => {
                    l.cote = String(de);
                    l.jusqua = a === 'plus' || cotes.indexOf(String(a)) > cotes.indexOf(l.cote) ? String(a) : '';
                    d();
                  },
                  { entetes: [X.de, X.a] }
                ),
              'cote-ligne'
            ),
            ligneChoix(
              X.inclinaison,
              l.inclinaison ? INCLINAISONS[/** @type {'dalle'} */ (l.inclinaison)].nom.toLowerCase() : X.toutes,
              () =>
                roue(
                  X.inclinaison,
                  [
                    {
                      valeurs: [{ v: '', t: X.toutes }, ...Object.entries(INCLINAISONS).map(([k, i]) => ({ v: k, t: i.nom }))],
                      choix: l.inclinaison
                    }
                  ],
                  ([v]) => {
                    l.inclinaison = String(v);
                    d();
                  }
                ),
              'inclinaison-ligne'
            ),
            l.discipline === 'voie' &&
              ligneChoix(
                X.comment,
                l.assurage ? X.enTete : X.peuImporte,
                () => {
                  l.assurage = l.assurage ? '' : 'tete';
                  d();
                },
                'assurage-ligne'
              )
          ),
          champ(
            X.note,
            l.note,
            t => {
              l.note = t;
            },
            [
              { titre: X.exemple, l: [X.noteAide] },
              { titre: X.dejaEcrit, l: dejaEcrit('note', l.discipline) }
            ]
          )
        ];
      } else if (l.type === 'exercice') {
        haut = [
          champ(
            X.dose,
            l.dose,
            t => {
              l.dose = t;
              dire();
            },
            [
              { titre: X.exemple, l: [X.doseAide] },
              { titre: X.dejaEcrit, l: dejaEcrit('dose', l.nom) }
            ]
          ),
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                role: 'switch',
                'aria-checked': String(compte()),
                'data-nom': 'compter-series',
                on: {
                  click: () => {
                    const oui = compte(),
                      la = l.n;
                    // les semaines sans l'exercice restent sans lui
                    l.n = oui ? [] : Array.from({ length: c.semaines }, (_, i) => (la.length && !la[i] ? 0 : 3));
                    l.sansSerie = false;
                    d();
                  }
                }
              },
              h('span.lib', X.compterSeries),
              h('span.interrupteur', { 'aria-hidden': 'true' })
            )
          )
        ];
      } else if (l.type === 'texte') {
        haut = [
          champ(
            X.texte,
            l.texte,
            t => {
              l.texte = t;
              dire();
            },
            [],
            200
          ),
          champ(
            X.unite,
            l.unite,
            t => {
              const avait = Boolean(l.unite);
              l.unite = t.trim();
              if (avait !== Boolean(l.unite)) {
                l.n = l.unite ? Array(c.semaines).fill(10) : [];
                suiteZone.replaceChildren(...corps());
              }
              dire();
            },
            [{ titre: X.exemple, l: X.unitesAide }],
            12
          )
        ];
      }
      suiteZone.replaceChildren(...corps());
      zone.replaceChildren(
        ...[...(l.type === 'grimper' || l.type === 'texte' ? [] : [titre]), ...haut, suiteZone, l.type === 'grimper' && titre].filter(
          x => x instanceof Node
        )
      );
    };
    const suiteZone = h('div', { style: 'display:flex;flex-direction:column;gap:9px' });
    const compte = () => l.type === 'grimper' || (l.type === 'exercice' && l.n.length > 0 && !l.sansSerie) || (l.type === 'texte' && Boolean(l.unite));
    const corps = () => /** @type {Node[]} */ ((compte() ? dosage() : c.semaines > 1 ? presence() : []).filter(x => x instanceof Node));
    d();
    return [
      zone,
      err,
      !neuve &&
        h(
          'button.btn.danger.moyen',
          {
            'data-nom': 'retirer-ligne',
            on: {
              click: () => {
                fermer();
                fini(null);
              }
            }
          },
          X.retirer
        ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'ok-ligne',
          on: {
            click: () => {
              if (l.type === 'texte' && !l.texte.trim()) {
                err.textContent = X.texte;
                return;
              }
              if (l.type === 'texte') l.texte = l.texte.trim();
              if (l.type === 'exercice') {
                l.dose = l.dose.trim();
                retenirEcrit('dose', l.nom, l.dose);
              }
              if (l.type === 'grimper') retenirEcrit('note', l.discipline, l.note);
              fermer();
              fini(l);
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

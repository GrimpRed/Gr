// Écrire un critère : cote, test, régularité, auto-évaluation, acquis, classement.

import * as K from '../../noyau/cap.js';
import { date } from '../../noyau/dates.js';
import { COMMUNE, INCLINAISONS } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { activitesProposees, mesMesures, mesPrevues, mesSeances, mesTests } from '../commun/mesdonnees.js';
import { colonneTaux, nombres, roue, roueEnLigne } from '../commun/roue.js';
import { nomCompetition } from '../competition/compcommun.js';
import { coteDepart, segLieu } from '../lieux/falaisecommun.js';
import { phraseCritere } from './capcommun.js';

/** @typedef {import('../../noyau/cap.js').Critere} Critere */

const CR = T.cap.c;

/**
 * 1.5.3 (change Q306, Red) : avec une échéance, un critère compte depuis le début de l'objectif ; sans, sur 4 semaines.
 * @param {number} echeance
 */
export const fenetreDeBase = echeance => (echeance > 0 ? 0 : K.SEMAINES_RESULTAT);

/**
 * La fenêtre d'un critère de résultat (1.0, Q306).
 * @param {number} choix
 * @param {(n: number) => void} fini
 */
export function choisirFenetre(choix, fini) {
  roue(CR.fenetre, [{ valeurs: K.FENETRES_RESULTAT.map(n => ({ v: n, t: CR.fenetreVal(n) })), choix }], ([n]) => fini(Number(n)));
}

/**
 * Régler un critère (Q264), puis le rendre.
 * @param {Critere['type']} type @param {(c: Critere, deLApp?: boolean) => void} fini deLApp : sa fenêtre est celle proposée
 * @param {number} debut d'où compte l'objectif @param {number} echeance
 */
export function editeurCritere(type, fini, debut, echeance) {
  if (type === 'acquis') {
    fini({ type: 'acquis' });
    return;
  }
  const titre = /** @type {Record<string, string>} */ (/** @type {unknown} */ (CR))[type === 'cote' ? 'typeCote' : type];
  panneau(titre, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const ok = (/** @type {Critere} */ c, deLApp = false) => {
      fermer();
      fini(c, deLApp);
    };
    if (type === 'cote') {
      const c = {
        discipline: /** @type {'bloc'|'voie'} */ ('bloc'),
        cote: '6A',
        n: 3,
        inclinaison: '',
        semaines: fenetreDeBase(echeance),
        lieu: /** @type {'salle'|'falaise'} */ ('salle'),
        taux: 0,
        tete: false
      };
      let deLApp = true;
      const d = () =>
        zone.replaceChildren(
          h(
            'div.segments',
            { role: 'group', 'aria-label': CR.discipline },
            .../** @type {const} */ (['bloc', 'voie']).map(x =>
              h(
                'button',
                {
                  'aria-pressed': String(c.discipline === x),
                  on: {
                    click: () => {
                      c.discipline = x;
                      c.cote = coteDepart(x, c.cote);
                      d();
                    }
                  }
                },
                CR[x]
              )
            )
          ),
          segLieu(c.lieu, l => {
            c.lieu = l;
            d();
          }),
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                on: {
                  click: () =>
                    roue(CR.cote, [{ valeurs: COMMUNE[c.discipline].map(k => ({ v: k, t: k })), choix: c.cote }], ([k]) => {
                      c.cote = String(k);
                      d();
                    })
                }
              },
              h('span.lib', CR.cote),
              h('span.val', c.cote),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
            h(
              'button.ligne',
              {
                on: {
                  click: () =>
                    roue(CR.combien, [{ valeurs: nombres(1, 50), choix: c.n }], ([k]) => {
                      c.n = Number(k);
                      d();
                    })
                }
              },
              h('span.lib', CR.combien),
              h('span.val', String(c.n)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
            h(
              'button.ligne',
              {
                'data-nom': 'taux',
                on: {
                  click: () =>
                    roue(
                      T.stats.tauxTitre,
                      [colonneTaux(c.taux)],
                      ([v]) => {
                        c.taux = Number(v);
                        d();
                      },
                      { aide: T.stats.tauxAide }
                    )
                }
              },
              h('span.lib', T.stats.tauxTitre),
              h('span.val', c.taux ? `${c.taux} %` : T.stats.tauxSans),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
            h(
              'button.ligne',
              {
                'data-nom': 'fenetre',
                on: {
                  click: () =>
                    choisirFenetre(c.semaines, n => {
                      c.semaines = n;
                      deLApp = false;
                      d();
                    })
                }
              },
              h('span.lib', CR.fenetre, h('span.petit', CR.fenetreAide)),
              h('span.val', CR.fenetreVal(c.semaines)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          ),
          c.discipline === 'voie' && c.lieu === 'salle'
            ? h(
                'div.lignes',
                h(
                  'button.ligne',
                  {
                    role: 'switch',
                    'aria-checked': String(c.tete),
                    'data-nom': 'en-tete',
                    on: {
                      click: () => {
                        c.tete = !c.tete;
                        d();
                      }
                    }
                  },
                  h('span.lib', `${T.parties.enTete} seulement`, h('span.petit', T.programme.enTeteAide)),
                  h('span.interrupteur', { 'aria-hidden': 'true' })
                )
              )
            : '',
          h('span.petit', CR.inclinaison),
          h(
            'div.boites',
            { style: 'grid-template-columns:repeat(5,1fr)', role: 'group', 'aria-label': CR.inclinaison },
            h(
              'button.boite',
              {
                'aria-pressed': String(!c.inclinaison),
                on: {
                  click: () => {
                    c.inclinaison = '';
                    d();
                  }
                }
              },
              CR.toute
            ),
            ...Object.entries(INCLINAISONS).map(([k, i]) =>
              h(
                'button.boite',
                {
                  'aria-pressed': String(c.inclinaison === k),
                  on: {
                    click: () => {
                      c.inclinaison = k;
                      d();
                    }
                  }
                },
                i.nom
              )
            )
          ),
          h(
            'p.petit',
            { style: 'margin:0' },
            phraseCritere({ type: 'cote', ...c, ...(c.tete && c.discipline === 'voie' && c.lieu === 'salle' ? { assurage: 'tete' } : {}) })
          ),
          h(
            'button.btn.principal',
            {
              'data-nom': 'ok-critere',
              on: {
                click: () =>
                  ok(
                    {
                      type: 'cote',
                      discipline: c.discipline,
                      cote: coteDepart(c.discipline, c.cote),
                      n: c.n,
                      ...(c.lieu === 'falaise' ? { lieu: c.lieu } : {}),
                      ...(c.inclinaison ? { inclinaison: c.inclinaison } : {}),
                      ...(c.taux ? { taux: c.taux } : {}),
                      ...(c.tete && c.discipline === 'voie' && c.lieu === 'salle' ? { assurage: 'tete' } : {}),
                      semaines: c.semaines
                    },
                    deLApp
                  )
              }
            },
            T.enregistrer
          )
        );
      d();
    } else if (type === 'classement') {
      // 1.4.1 (Ac5) : celles qui viennent, et celles faites depuis le début de l'objectif
      const c = { n: 10, competition: '' },
        seances = mesSeances();
      const quand = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'long', year: 'numeric' });
      const comps = [
        ...mesPrevues()
          .filter(p => String(lire(p, 'activite', '')) === 'competition' && ['aujourdhui', 'avenir'].includes(PL.statut(p, seances)))
          .map(p => ({ id: p.id, t: Number(lire(p, 'jour', 0)), nom: nomCompetition(p), sous: CR.prevueDansPlan })),
        ...seances
          .filter(s => String(lire(s, 'activite', '')) === 'competition' && lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= debut)
          .map(s => ({ id: s.id, t: Number(lire(s, 'debut', 0)), nom: nomCompetition(s), sous: CR.dejaFaite }))
      ].sort((p, q) => p.t - q.t);
      const choix = (/** @type {string} */ id, /** @type {string} */ nom, /** @type {string} */ sous) =>
        h(
          'button.choix-periode',
          {
            'aria-pressed': String(c.competition === id),
            on: {
              click: () => {
                c.competition = id;
                d();
              }
            }
          },
          h('span', h('b', nom), h('span.petit', sous)),
          c.competition === id && h('span', { 'aria-hidden': 'true' }, '✓')
        );
      const phrase = h('b'),
        dire = () => {
          phrase.textContent = phraseCritere({ type: 'classement', ...c });
        };
      const d = () =>
        zone.replaceChildren(
          h(
            'div.ligne-roue',
            h('b', CR.dansLes),
            roueEnLigne(
              CR.dansLes,
              [{ valeurs: nombres(1, 300), choix: c.n }],
              ([n]) => {
                c.n = Number(n);
                dire();
              },
              { nom: 'rang-vise' }
            )
          ),
          h('span.etiquette', CR.quelleCompetition),
          choix('', CR.nimporte, CR.nimporteAide),
          ...comps.map(x => choix(x.id, x.nom, `${quand(x.t)} · ${x.sous}`)),
          h('div.apercu-regle', phrase, h('span.petit', CR.classementAide)),
          h(
            'button.btn.principal',
            {
              'data-nom': 'ok-critere',
              on: { click: () => ok({ type: 'classement', n: c.n, ...(c.competition ? { competition: c.competition } : {}) }) }
            },
            T.enregistrer
          )
        );
      dire();
      d();
    } else if (type === 'coche') {
      const t = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'text', maxlength: 160, placeholder: CR.texteAide, 'aria-label': CR.texte })
      );
      zone.append(
        h('label.champ', CR.texte, t),
        h(
          'button.btn.principal',
          {
            'data-nom': 'ok-critere',
            on: {
              click: () => {
                if (t.value.trim()) ok({ type: 'coche', texte: t.value.trim(), fait: false });
              }
            }
          },
          T.enregistrer
        )
      );
    } else if (type === 'test') {
      const connus = [
        ...mesTests().map(t => ({ test: t.nom, unite: t.unite, sens: t.sens })),
        ...K.testsConnus(mesMesures()).map(t => ({ ...t, sens: 'haut' }))
      ].filter((t, i, l) => l.findIndex(x => x.test.toLowerCase() === t.test.toLowerCase()) === i);
      const liste = h('datalist', { id: 'tests-connus' }, ...connus.map(c => h('option', { value: c.test })));
      const nom = /** @type {HTMLInputElement} */ (
        h('input.texte', {
          type: 'text',
          maxlength: 60,
          list: 'tests-connus',
          placeholder: CR.nomTestAide,
          'aria-label': CR.nomTest,
          on: {
            change: () => {
              const c = connus.find(x => x.test.toLowerCase() === nom.value.trim().toLowerCase());
              if (c && !unite.value) unite.value = c.unite;
              if (c) {
                s.sens = c.sens === 'bas' ? 'bas' : 'haut';
                ds();
              }
            }
          }
        })
      );
      const cible = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'decimal', 'aria-label': CR.cible }));
      const unite = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'text', maxlength: 12, placeholder: CR.uniteAide, 'aria-label': CR.unite })
      );
      const s = { sens: /** @type {'haut'|'bas'} */ ('haut') };
      const seg = h('div.segments', { role: 'group', 'aria-label': CR.sens });
      const ds = () =>
        seg.replaceChildren(
          .../** @type {const} */ (['haut', 'bas']).map(k =>
            h(
              'button',
              {
                'aria-pressed': String(s.sens === k),
                on: {
                  click: () => {
                    s.sens = k;
                    ds();
                  }
                }
              },
              CR[k]
            )
          )
        );
      ds();
      zone.append(
        liste,
        h('label.champ', CR.nomTest, nom),
        h('label.champ', CR.cible, cible),
        h('label.champ', CR.unite, unite),
        h('span.petit', CR.sens),
        seg,
        h(
          'button.btn.principal',
          {
            'data-nom': 'ok-critere',
            on: {
              click: () => {
                const n = Number(cible.value.replace(',', '.'));
                if (!nom.value.trim() || !Number.isFinite(n) || !cible.value.trim()) return;
                ok({ type: 'test', test: nom.value.trim(), cible: n, unite: unite.value.trim(), sens: s.sens });
              }
            }
          },
          T.enregistrer
        )
      );
    } else if (type === 'regularite') {
      const c = { n: 3, activite: '' };
      const d = () =>
        zone.replaceChildren(
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                on: {
                  click: () =>
                    roue(CR.seancesSem, [{ valeurs: nombres(1, 10), choix: c.n }], ([k]) => {
                      c.n = Number(k);
                      d();
                    })
                }
              },
              h('span.lib', CR.seancesSem),
              h('span.val', String(c.n)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          ),
          h('span.petit', CR.activite),
          h(
            'div.boites',
            {
              style: `grid-template-columns:repeat(${activitesProposees().length <= 4 ? activitesProposees().length + 1 : 3},1fr)`,
              role: 'group',
              'aria-label': CR.activite
            },
            h(
              'button.boite',
              {
                'aria-pressed': String(!c.activite),
                on: {
                  click: () => {
                    c.activite = '';
                    d();
                  }
                }
              },
              CR.toutes
            ),
            ...activitesProposees().map(a =>
              h(
                'button.boite',
                {
                  'aria-pressed': String(c.activite === a.cle),
                  on: {
                    click: () => {
                      c.activite = a.cle;
                      d();
                    }
                  }
                },
                a.nom
              )
            )
          ),
          h('p.petit', { style: 'margin:0' }, phraseCritere({ type: 'regularite', ...c })),
          h(
            'button.btn.principal',
            {
              'data-nom': 'ok-critere',
              on: {
                click: () =>
                  ok({ type: 'regularite', n: c.n, ...(c.activite ? { activite: c.activite } : {}), semaines: K.SEMAINES_REGULARITE })
              }
            },
            T.enregistrer
          )
        );
      d();
    } else {
      const c = { cible: 4 };
      const d = () =>
        zone.replaceChildren(
          h('span.petit', CR.cibleAuto),
          h(
            'div.boites',
            { style: 'grid-template-columns:repeat(5,1fr)', role: 'group', 'aria-label': CR.cibleAuto },
            ...[1, 2, 3, 4, 5].map(n =>
              h(
                'button.boite',
                {
                  'aria-pressed': String(c.cible === n),
                  on: {
                    click: () => {
                      c.cible = n;
                      d();
                    }
                  }
                },
                String(n)
              )
            )
          ),
          h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => ok({ type: 'auto', cible: c.cible }) } }, T.enregistrer)
        );
      d();
    }
    return [zone];
  });
}

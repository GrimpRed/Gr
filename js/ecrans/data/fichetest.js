// La fiche d'un test : ses valeurs, sa courbe, ses deux côtés.

import { memesPeriodes } from '../../noyau/anpasse.js';
import { AUTO, BATTERIE, ecrire, lireValeur, meilleur, memeNom, tendance, valeurs } from '../../noyau/capacites.js';
import { depuisIso, iso, jourMoisAn, minuit } from '../../noyau/dates.js';
import { ecartCotes, sansPoids } from '../../noyau/mesures.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { courbe } from '../commun/graphes.js';
import { mesExercices, mesMesures, mesMesuresBrutes, mesTests, touteLaCarriere } from '../commun/mesdonnees.js';
import { ligneFiche } from '../outils/choisirexercice.js';
import { ecrans } from '../registre.js';
import { court } from './capacites.js';
import { champPoids, lirePoids, noterUneValeur } from './saisirtest.js';
import { conditions } from './testcommun.js';

const C = T.capacites;
const B = T.batterie;

/**
 * Un test : sa courbe, ses valeurs, son protocole.
 * @param {HTMLElement} racine
 * @param {string} cle celle du test, ou le nom d'une ligne d'auto-évaluation
 * @param {() => void} retour
 */
export function ficheTest(racine, cle, retour) {
  const auto = AUTO.find(a => a.nom === cle);
  const t = mesTests().find(x => x.cle === cle);
  if (!t && !auto) {
    retour();
    return;
  }
  const ici = () => ficheTest(racine, cle, retour);
  touteLaCarriere('[data-nom="fiche-test"]', ici);
  const nom = t?.nom ?? cle,
    unite = t?.unite ?? '/ 5',
    sens = t?.sens ?? 'haut';
  const vs = valeurs(nom, mesMesures());
  const l = vs.map(x => x.v);
  const ec = (/** @type {number} */ v) => (auto ? `${v} / 5` : ecrire(v, unite));
  const fiches = t ? mesExercices().filter(f => f.tests.some(x => memeNom(x, BATTERIE.find(b => b.cle === t.cle)?.nom ?? t.nom))) : [];
  const td = tendance(vs, sens),
    dernierV = vs.at(-1),
    ecart = dernierV ? ecartCotes(dernierV.g, dernierV.d, sens) : null,
    seules = t ? sansPoids(mesMesuresBrutes(), t) : [];
  const cotesDe = (/** @type {{g?: number, d?: number}} */ x) =>
    [x.g !== undefined ? C.gauche(ec(x.g)) : '', x.d !== undefined ? C.droite(ec(x.d)) : ''].filter(Boolean).join(' · ');
  const noter = () =>
    t
      ? noterUneValeur(t, nom, () => {
          message(T.cap.mesureNotee);
          ici();
        })
      : panneau(nom, fermer => {
          const v = /** @type {HTMLInputElement} */ (
            h('input.texte', { type: 'text', inputmode: 'decimal', maxlength: 8, 'aria-label': T.tests.valeur(unite) })
          );
          const d = /** @type {HTMLInputElement} */ (
            h('input.texte', { type: 'date', value: iso(Date.now()), max: iso(Date.now()), 'aria-label': T.cap.quand })
          );
          const err = h('p.erreur', { role: 'alert' });
          return [
            h('label.champ', T.tests.valeur(unite), v),
            h('label.champ', T.cap.quand, d),
            err,
            h(
              'button.btn.principal',
              {
                on: {
                  click: async () => {
                    const n = lireValeur(v.value, unite);
                    if (n === null || (auto && (n < 1 || n > 5))) {
                      err.textContent = T.tests.valeurFausse;
                      return;
                    }
                    const j = d.value ? depuisIso(d.value) : minuit(Date.now());
                    await ajouter('mesure', { date: j === minuit(Date.now()) ? Date.now() : j, test: nom, valeur: n, unite });
                    fermer();
                    message(T.cap.mesureNotee);
                    ici();
                  }
                }
              },
              T.enregistrer
            )
          ];
        });
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'fiche-test', 'data-ecran': `test:${cle}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', auto ? court(nom) : nom),
        t && h('button.icone', { 'aria-label': B.modifier, on: { click: () => ecrans.editeurTest(racine, ici, t) } }, '✎')
      ),
      h(
        'div.contenu',
        h(
          'section.carte',
          h('div.ligne-titre-carte', h('b', t ? C.qualites[t.qualite] : C.auto), pastilleMot(vs.length ? td.mot : '')),
          vs.length > 0 &&
            h(
              'div.grande-valeur',
              h('b', ec(l[l.length - 1])),
              h(
                'span.petit',
                `${jourMoisAn(vs[vs.length - 1].date)}${l.length > 1 ? ` · ${C.avant(ec(l[l.length - 2]))}` : ''} · ${C.record} : ${ec(meilleur(l, sens))}`
              )
            ),
          vs.length > 1
            ? courbe(
                vs.map(x => ({ t: x.date, v: x.v })),
                {
                  min: auto ? 1 : Math.min(...l),
                  max: auto ? 5 : Math.max(...l),
                  classe: 'tests',
                  haut: 90,
                  aria: `${nom} : ${vs.map(x => ec(x.v)).join(', ')}`
                }
              )
            : null,
          dernierV &&
            cotesDe(dernierV) &&
            h(
              'div.deux-cotes',
              { 'data-nom': 'deux-cotes' },
              .../** @type {const} */ (['g', 'd']).map(k =>
                h(
                  'div.un-cote',
                  { class: ecart && ecart.pct && ecart.faible === k ? 'faible' : '' },
                  h('span.petit', T.seance.cotes[k === 'g' ? 'gauche' : 'droite']),
                  h('b', dernierV[k] === undefined ? '–' : ec(Number(dernierV[k])))
                )
              )
            ),
          ecart && h('span.petit', { 'data-nom': 'ecart' }, ecart.pct ? C.ecart(ecart.pct, ecart.faible === 'g') : C.sansEcart),
          t?.relatif && h('span.petit', C.relatifAide),
          !vs.length && h('span.petit', C.aucuneValeur),
          // 1.9 (PR18)
          ...memesPeriodes(vs)
            .slice(0, 3)
            .map(({ ans, x }) =>
              h(
                'div.ligne-resultat',
                { 'data-nom': 'an-passe' },
                h('span', ans === 1 ? T.anPasse.test : T.anPasse.ilYa(ans), h('span.petit', ` ${jourMoisAn(x.date)}`)),
                h('b', ec(x.v))
              )
            ),
          h('button.btn.tonal', { 'data-nom': 'noter-valeur', on: { click: noter } }, C.noter)
        ),
        t &&
          t.protocole &&
          h(
            'section.carte',
            h('h2', C.protocole),
            conditions(t) && h('b', { 'data-nom': 'conditions' }, conditions(t)),
            h('span', { style: 'line-height:1.5' }, t.protocole),
            h('span.petit', t.sens === 'bas' ? B.moins : B.plus)
          ),
        t?.doigts && h('div.rappel', { style: 'padding:10px 12px' }, h('span', B.doigtsAide)),
        vs.length > 0 &&
          h(
            'section.carte',
            { style: 'gap:2px' },
            h('h2', C.valeursTitre),
            h(
              'div.lignes.lignes-plates',
              ...[...vs].reverse().map(x => {
                const calcul = x.id.startsWith('calcul-');
                return calcul
                  ? h('div.ligne', h('span.lib', jourMoisAn(x.date), h('span.petit', C.deMonJour)), h('b', ec(x.v)))
                  : h(
                      'button.ligne',
                      {
                        on: {
                          click: () =>
                            panneau(`${ec(x.v)} · ${jourMoisAn(x.date)}`, fermer => [
                              h(
                                'button.btn.danger',
                                {
                                  on: {
                                    click: async () => {
                                      const m = (x.ids ?? [x.id]).map(i => coffre.trouver(i)).filter(y => y !== undefined);
                                      fermer();
                                      if (!m.length) return;
                                      const r = await supprimer(m);
                                      ici();
                                      message(C.supprimee, {
                                        annuler: async () => {
                                          await r();
                                          ici();
                                        }
                                      });
                                    }
                                  }
                                },
                                C.supprimer
                              )
                            ])
                        }
                      },
                      h('span.lib', jourMoisAn(x.date), (cotesDe(x) || t?.cotes) && h('span.petit', cotesDe(x) || C.sansCote)),
                      h('b', ec(x.v)),
                      h('span.fleche', { 'aria-hidden': 'true' }, '›')
                    );
              })
            )
          ),
        seules.length > 0 &&
          h(
            'section.carte',
            { style: 'gap:2px', 'data-nom': 'sans-poids' },
            h('h2', C.sansPoids),
            h('p.petit', { style: 'margin:0' }, C.sansPoidsAide),
            h(
              'div.lignes.lignes-plates',
              ...seules.map(m =>
                h(
                  'button.ligne',
                  { on: { click: () => poserPoids(m, ici) } },
                  h(
                    'span.lib',
                    jourMoisAn(Number(lire(m, 'date', 0))),
                    lire(m, 'cote', '') &&
                      h('span.petit', T.seance.cotes[String(lire(m, 'cote', '')) === 'g' ? 'gauche' : 'droite'].toLowerCase())
                  ),
                  h('b', ecrire(Number(lire(m, 'valeur', 0)), t?.uniteSaisie ?? '')),
                  h('span.fleche', { 'aria-hidden': 'true' }, '›')
                )
              )
            )
          ),
        fiches.length > 0 &&
          h(
            'section.carte',
            { style: 'gap:2px' },
            h('h2', C.exercices),
            h('div.lignes.lignes-plates', ...fiches.map(f => ligneFiche(f, racine, ici)))
          )
      )
    )
  );
}

/**
 * Ajouter le poids de ce jour-là à une valeur notée sans lui.
 * @param {import('../../noyau/modele.js').Element} m
 * @param {() => void} apres
 */
function poserPoids(m, apres) {
  panneau(`${ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', '')))} · ${jourMoisAn(Number(lire(m, 'date', 0)))}`, fermer => {
    const p = champPoids(0),
      err = h('p.erreur', { role: 'alert' });
    return [
      h('label.champ', C.poidsCeJour, p),
      err,
      h(
        'button.btn.principal',
        {
          'data-nom': 'poser-poids',
          on: {
            click: async () => {
              const k = lirePoids(p);
              if (!k) {
                err.textContent = T.tests.poidsFaux;
                return;
              }
              fermer();
              await changer(coffre.trouver(m.id) ?? m, { corps: k });
              apres();
            }
          }
        },
        T.enregistrer
      ),
      h(
        'button.btn.danger',
        {
          on: {
            click: async () => {
              fermer();
              const r = await supprimer([m]);
              apres();
              message(C.supprimee, {
                annuler: async () => {
                  await r();
                  apres();
                }
              });
            }
          }
        },
        C.supprimer
      )
    ];
  });
}

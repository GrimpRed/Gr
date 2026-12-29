// Pendant une journée de falaise : le menu, et le bas de l'écran où l'on note un essai.

import { finDe } from '../../noyau/calculs.js';
import { bilanLigne } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { seNote } from '../../noyau/projet.js';
import { avecSeance } from '../../noyau/retirer.js';
import { changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { fermerRond, h, panneau, picto } from '../commun/dom.js';
import { ICO } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { panneauDouleur } from '../seance/douleur.js';
import { panneauEnGros } from '../seance/engros.js';
import { arreterComptes } from '../seance/programmeseance.js';
import { boutonsResultat, rangeePoint, segAssurage } from './essai.js';
import { basculerMarque, marque, nomDe, nomLigne, pastilleCote, phraseHaut, sorteDe } from './falaisecommun.js';
import { methodeEnSeance } from './projet.js';

/** @typedef {import('./seancefalaise.js').JourneeOuverte} JourneeOuverte */

const F = T.falaise;
const X = T.seance;

export const menu = (/** @type {JourneeOuverte} */ O) =>
  panneau(X.laSeance, fermer => [
    h(
      'div.lignes',
      O.site &&
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                O.b.arreterTic();
                ecrans.ficheSite(O.racine, O.idSite, () => O.ici({}));
              }
            }
          },
          h('span.lib', F.ficheSite),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
      O.autres.length > 0 &&
        !O.ps.length &&
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneau(F.changerSite, f2 => [
                  h(
                    'div.lignes',
                    ...O.autres.map(s =>
                      h(
                        'button.ligne',
                        {
                          on: {
                            click: async () => {
                              await changer(O.seance, { salle: s.id });
                              sessionStorage.removeItem(O.cle);
                              f2();
                              O.ici({});
                            }
                          }
                        },
                        h('span.lib', nomDe(s)),
                        h('span.fleche', { 'aria-hidden': 'true' }, '›')
                      )
                    )
                  )
                ]);
              }
            }
          },
          h('span.lib', F.changerSite),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
      h(
        'button.ligne',
        {
          on: {
            click: () => {
              fermer();
              panneau(X.abandonner, f2 => [
                h('p', { style: 'margin:0;line-height:1.45' }, X.abandonnerAide),
                h(
                  'button.btn.danger',
                  {
                    on: {
                      click: async () => {
                        O.b.arreter();
                        await ensemble(async () => {
                          for (const e of avecSeance(O.seance, O.ps, coffre.liste('douleur'))) await changer(e, { supprime: true });
                        });
                        f2();
                        O.nav.retour();
                      }
                    }
                  },
                  X.abandonnerOui
                )
              ]);
            }
          }
        },
        h('span.lib', { style: 'color:var(--echec-texte)' }, X.abandonner)
      )
    )
  ]);

/** @param {JourneeOuverte} O @returns {HTMLElement} */
export const bas = O => {
  const l = O.vue.choisi ? coffre.trouver(O.vue.choisi) : undefined;
  if (l) {
    const bl = bilanLigne(l, O.psDe(l)),
      pr = marque(l.id, 'actif');
    return h(
      'div.bas.panneau-noter',
      { role: 'region', 'aria-label': X.noter },
      O.b.repos,
      h(
        'div.tete-panneau',
        pastilleCote(l),
        h(
          'span',
          { style: 'flex:1;display:flex;flex-direction:column;line-height:1.2;min-width:0' },
          h('b', nomLigne(l)),
          h('span.petit', [F.essaisAvant(bl.essais), phraseHaut(l, bl)].filter(Boolean).join(' · '))
        ),
        h(
          'button.btn.petit-btn',
          {
            'aria-pressed': String(pr),
            class: pr ? 'projet-oui' : '',
            on: {
              click: async () => {
                await basculerMarque(l.id, 'actif');
                O.ici(O.vue);
              }
            }
          },
          F.projet
        ),
        fermerRond(() => O.ici({}))
      ),
      h('div.rangee', { style: 'flex-wrap:nowrap' }, ...boutonsResultat(O.act, r => O.noter(l, r))),
      methodeEnSeance(l.id),
      seNote(l) && h('span.petit', F.pointHautAide),
      seNote(l) && rangeePoint(l, O.vue.point ?? 0, k => O.ici({ ...O.vue, point: O.vue.point === k ? 0 : k })),
      O.act === 'voie' &&
        segAssurage(O.assurage, async k => {
          await changer(coffre.trouver(O.id) ?? O.seance, { assurage: k });
          O.ici(O.vue);
        })
    );
  }
  const p = coffre.trouver(O.vue.style ?? O.vue.jusquou ?? O.vue.ressenti ?? '');
  if (p && O.vue.style) {
    // Q353 : la question attend une réponse, « Plus tard » la laisse au bilan
    const f = (/** @type {string} */ k) => async () => {
      await changer(p, { style: k });
      O.ici({ ressenti: p.id });
    };
    return h(
      'div.bas.panneau-noter',
      { role: 'region', 'aria-label': F.vueOuFlash },
      O.b.repos,
      h(
        'div.tete-panneau',
        h('b', { style: 'flex:1' }, F.vueOuFlash),
        h('button.btn.petit-btn', { on: { click: () => O.ici({ ressenti: p.id }) } }, F.plusTard)
      ),
      h('span.petit', F.vueOuFlashAide),
      h(
        'div.rangee',
        { style: 'flex-wrap:nowrap' },
        h('button.btn', { style: 'flex:1', on: { click: f('a-vue') } }, F.aVue),
        h('button.btn', { style: 'flex:1', on: { click: f('flash') } }, F.flash)
      )
    );
  }
  if (p && O.vue.jusquou) {
    const li = coffre.trouver(String(lire(p, 'bloc', '')));
    if (li)
      return h(
        'div.bas.panneau-noter',
        { role: 'region', 'aria-label': F.jusquOu },
        O.b.repos,
        h('div.tete-panneau', h('b', F.jusquOu), h('span.petit', sorteDe(li) === 'bloc' ? T.projet.dernierMouvement : F.jusquOuAide)),
        rangeePoint(li, 0, async k => {
          await changer(p, { pointHaut: k });
          O.ici({});
        }),
        O.barre5s()
      );
  }
  if (p && O.vue.ressenti)
    return h(
      'div.bas.panneau-noter',
      { role: 'region', 'aria-label': X.ressenti },
      O.b.repos,
      h('div.tete-panneau', h('b', X.commentCetait), h('span.petit', X.facultatif)),
      h(
        'div.rangee',
        { style: 'flex-wrap:nowrap' },
        ...Object.entries(X.ressentis).map(([k, lib]) =>
          h(
            'button.btn.moyen',
            {
              on: {
                click: async () => {
                  await changer(p, { ressenti: k });
                  O.ici({});
                }
              }
            },
            lib
          )
        )
      ),
      O.barre5s()
    );
  return h(
    'div.bas.rangee.bas-seance',
    O.b.repos,
    h(
      'button.btn.douleur',
      { on: { click: () => panneauDouleur(O.id) } },
      picto(ICO.eclair, { taille: 16, plein: true, trait: 1.5 }),
      X.douleur
    ),
    h(
      'button.btn',
      { 'data-nom': 'en-gros', on: { click: () => panneauEnGros(coffre.trouver(O.id) ?? O.seance, () => O.ici({})) } },
      T.enGros.titre
    ),
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            O.b.arreter();
            await arreterComptes(O.id);
            const s = coffre.trouver(O.id) ?? O.seance;
            await changer(s, finDe(s));
            O.nav.bilan(O.id);
          }
        }
      },
      X.fin
    )
  );
};

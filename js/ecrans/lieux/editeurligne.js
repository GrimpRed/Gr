// Ajouter ou modifier une voie ou un bloc de falaise.

import { COTES_TOPO, coteTopo, INCLINAISONS } from '../../noyau/echelles.js';
import { coteMax, longueursDe } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { affiche } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { nomDe, passagesLigne, secteursDuSite } from './falaisecommun.js';
import { derniereNotee, editeurLongueurs } from './grandevoie.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./falaisecommun.js').Sorte} Sorte */

const F = T.falaise;

// ---------- Une voie ou un bloc ----------
/**
 * Créer ou modifier une ligne : nom et cote d'abord ; le reste est replié (Q256 : « voie sur place » en deux gestes).
 * @param {{site: string, sorte: Sorte, secteur?: string, ligne?: Element, surPlace?: boolean}} o @param {(l: Element) => void} fini
 */
export function panneauLigne(o, fini) {
  const l = o.ligne,
    d = o.sorte;
  const n = (/** @type {string} */ k) => (l ? Number(lire(l, k, 0)) : 0);
  const v = {
    niveau: l ? String(lire(l, 'niveau', '')) : '',
    longueur: n('longueur'),
    degaines: n('degaines'),
    inclinaison: l ? String(lire(l, 'inclinaison', '')) : '',
    mouvements: n('mouvements'),
    secteur: l ? String(lire(l, 'secteur', '')) : (o.secteur ?? '')
  };
  const secteurs = secteursDuSite(o.site);
  if (!secteurs.some(s => s.id === v.secteur)) v.secteur = '';
  // 1.5 (Q429) : une voie notée d'un seul tenant ne devient pas une grande voie, et l'inverse non plus
  const longueurs = longueursDe(l).map(x => ({ ...x })),
    notees = l ? derniereNotee(l.id) : 0,
    permis = d === 'voie' && (longueurs.length > 0 || (affiche('grandesVoies') && !(l && passagesLigne(l.id).length)));
  let grande = longueurs.length > 0;
  let ouvert = !!l;
  const nom = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 80, autocomplete: 'off', value: l ? nomDe(l) : '' }));
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  /** @param {string} lib @param {string} val @param {() => void} f @param {string} [aide] */
  const ligne = (lib, val, f, aide) =>
    h(
      'button.ligne',
      { on: { click: f } },
      h('span.lib', lib, aide ? h('span.petit', aide) : null),
      h('span.val', val),
      h('span.val', '›')
    );
  const cotes = COTES_TOPO[d];
  const dessiner = () => {
    const eq = v.niveau ? coteTopo(d, v.niveau) : '';
    zone.replaceChildren(
      ...[
        permis &&
          h(
            'div.lignes.creuses',
            h(
              'button.ligne',
              {
                role: 'switch',
                'aria-checked': String(grande),
                'data-nom': 'grande-voie',
                disabled: notees > 0,
                on: {
                  click: () => {
                    grande = !grande;
                    if (grande && !longueurs.length) longueurs.push({ cote: v.niveau, longueur: 0 }, { cote: '', longueur: 0 });
                    dessiner();
                  }
                }
              },
              h('span.lib', T.grandeVoie.interrupteur, h('span.petit', T.grandeVoie.interrupteurAide)),
              h('span.interrupteur', { 'aria-hidden': 'true' })
            )
          ),
        grande && editeurLongueurs(longueurs, notees, dessiner),
        !grande &&
          h(
            'div.lignes.creuses',
            { 'data-nom': 'cote' },
            ligne(
              F.cote,
              v.niveau || F.nonDit,
              () =>
                roue(
                  F.cote,
                  [
                    {
                      valeurs: [
                        { v: '', t: F.nonDit },
                        ...(v.niveau && !cotes.includes(v.niveau) ? [{ v: v.niveau, t: v.niveau }] : []),
                        ...cotes.map(c => ({ v: c, t: c }))
                      ],
                      choix: v.niveau || (d === 'bloc' ? '6A' : '6a')
                    }
                  ],
                  ([x]) => {
                    v.niveau = String(x);
                    err.textContent = '';
                    dessiner();
                  }
                ),
              eq && eq !== v.niveau ? F.compteComme(eq) : F.coteAide
            )
          ),
        secteurs.length > 0 &&
          h(
            'div.filtres',
            { role: 'group', 'aria-label': F.secteur },
            ...[...secteurs.map(s => ({ id: s.id, t: nomDe(s) })), { id: '', t: F.sansSecteur }].map(s =>
              h(
                'button.puce',
                {
                  'aria-pressed': String(v.secteur === s.id),
                  on: {
                    click: () => {
                      v.secteur = s.id;
                      dessiner();
                    }
                  }
                },
                s.t
              )
            )
          ),
        h(
          'section.repli.creux',
          ouvert ? { 'open-repli': '' } : {},
          h(
            'button.tete',
            {
              'aria-expanded': String(ouvert),
              on: {
                click: () => {
                  ouvert = !ouvert;
                  dessiner();
                }
              }
            },
            h('span', { 'aria-hidden': 'true', style: 'width:14px' }, ouvert ? '▾' : '▸'),
            h('span', { style: 'flex:1' }, F.details)
          ),
          ouvert &&
            h(
              'div.corps-repli',
              { style: 'display:flex;flex-direction:column;gap:10px' },
              h(
                'div.boites',
                { role: 'group', 'aria-label': F.inclinaison, style: 'grid-template-columns:repeat(4,1fr)' },
                ...Object.entries(INCLINAISONS).map(([k, i]) =>
                  h(
                    'button.boite',
                    {
                      'aria-pressed': String(v.inclinaison === k),
                      on: {
                        click: () => {
                          v.inclinaison = v.inclinaison === k ? '' : k;
                          dessiner();
                        }
                      }
                    },
                    i.nom
                  )
                )
              ),
              d === 'bloc' &&
                h(
                  'div.lignes.creuses',
                  { 'data-nom': 'mouvements' },
                  ligne(
                    T.projet.mouvements,
                    v.mouvements ? String(v.mouvements) : F.nonDit,
                    () =>
                      roue(
                        T.projet.mouvements,
                        [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(1, 60)], choix: v.mouvements || 8 }],
                        ([x]) => {
                          v.mouvements = Number(x);
                          dessiner();
                        }
                      ),
                    T.projet.mouvementsAide
                  )
                ),
              d === 'voie' &&
                !grande &&
                h(
                  'div.lignes.creuses',
                  ligne(F.longueur, v.longueur ? F.metres(v.longueur) : F.nonDit, () =>
                    roue(
                      F.longueur,
                      [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(5, 60, 1, F.metres)], choix: v.longueur || 20 }],
                      ([x]) => {
                        v.longueur = Number(x);
                        dessiner();
                      }
                    )
                  ),
                  ligne(F.degaines, v.degaines ? String(v.degaines) : F.nonDit, () =>
                    roue(F.degaines, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(1, 30)], choix: v.degaines || 10 }], ([x]) => {
                      v.degaines = Number(x);
                      dessiner();
                    })
                  )
                )
            )
        )
      ].filter(x => x instanceof Node)
    );
  };
  dessiner();
  const garder = async () => {
    if (grande) Object.assign(v, { niveau: coteMax(longueurs), longueur: 0, degaines: 0 });
    if (!nom.value.trim() && !v.niveau) {
      err.textContent = F.ligneManque;
      return null;
    }
    const { mouvements, ...reste } = v,
      val = {
        ...reste,
        ...(mouvements || n('mouvements') ? { mouvements } : {}),
        nom: nom.value.trim(),
        ...(grande || longueursDe(l).length ? { longueurs: grande ? longueurs : [] } : {})
      };
    return l
      ? changer(l, val)
      : ajouter('ligne', {
          salle: o.site,
          discipline: d,
          ordre:
            Math.max(
              0,
              ...coffre
                .liste('ligne')
                .filter(x => lire(x, 'salle', '') === o.site)
                .map(x => Number(lire(x, 'ordre', 0)))
            ) + 1,
          ...val
        });
  };
  panneau(l ? F.modifier[d] : o.surPlace ? F.surPlace[d] : F.nouvelle[d], fermer => [
    h('label.champ', F.nom, nom),
    zone,
    err,
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            const el = await garder();
            if (el) {
              fermer();
              fini(el);
            }
          }
        }
      },
      l ? T.enregistrer : F.creer
    ),
    !l &&
      !o.surPlace &&
      h(
        'button.btn.tonal',
        {
          on: {
            click: async () => {
              const el = await garder();
              if (el) {
                fermer();
                fini(el);
                message(F.creee);
                panneauLigne({ ...o, secteur: v.secteur }, fini);
              }
            }
          }
        },
        F.creerEtAutre
      )
  ]);
}

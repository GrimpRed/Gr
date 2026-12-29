// Modifier un site et ses secteurs.

import * as fichiers from '../../adaptateurs/fichiers.js';
import { exporterTopo, ORIENTATIONS, ROCHES } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { avecSalle } from '../../noyau/retirer.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { nombres, roue } from '../commun/roue.js';
import { nomDe, secteursDuSite } from './falaisecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const F = T.falaise;

/**
 * Créer ou modifier un secteur.
 * @param {string} site
 * @param {Element|undefined} s
 * @param {(s?: Element) => void} apres
 */
export function editeurSecteur(site, s, apres) {
  const v = { orientation: s ? String(lire(s, 'orientation', '')) : '', approche: s ? Number(lire(s, 'approche', 0)) : 0 };
  panneau(s ? F.secteur : F.plusSecteur, fermer => {
    const nom = /** @type {HTMLInputElement} */ (
      h('input', { type: 'text', maxlength: 60, autocomplete: 'off', value: s ? nomDe(s) : '' })
    );
    const err = h('p.erreur', { role: 'alert' });
    const zone = h('div.lignes');
    const d = () =>
      zone.replaceChildren(
        ligneApproche(v.approche, n => {
          v.approche = n;
          d();
        }),
        ligneOrientation(v.orientation, o => {
          v.orientation = o;
          d();
        })
      );
    d();
    return [
      h('label.champ', F.nomSecteur, nom),
      err,
      zone,
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              if (!nom.value.trim()) {
                err.textContent = F.secteurManque;
                return;
              }
              const val = { nom: nom.value.trim(), ...v };
              const el = s
                ? await changer(s, val)
                : await ajouter('secteur', {
                    salle: site,
                    ordre: (Number(lire(/** @type {any} */ (secteursDuSite(site).at(-1) ?? { champs: {} }), 'ordre', 0)) || 0) + 1,
                    ...val
                  });
              fermer();
              apres(el);
            }
          }
        },
        s ? T.enregistrer : F.creer
      ),
      s &&
        h(
          'button.btn.danger.moyen',
          {
            on: {
              click: async () => {
                fermer();
                const r = await supprimer([s]);
                apres();
                message(F.retirerSecteurAide, {
                  annuler: async () => {
                    await r();
                    apres();
                  }
                });
              }
            }
          },
          F.retirerSecteur
        )
    ];
  });
}

/** @param {number} n @param {(n: number) => void} f */
const ligneApproche = (n, f) =>
  h(
    'button.ligne',
    {
      on: {
        click: () =>
          roue(F.approche, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(5, 120, 5, F.minutes)], choix: n }], ([x]) => f(Number(x)))
      }
    },
    h('span.lib', F.approche),
    h('span.val', n ? F.minutes(n) : F.nonDit),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );

/** @param {string} o @param {(o: string) => void} f */
const ligneOrientation = (o, f) =>
  h(
    'button.ligne',
    {
      on: {
        click: () =>
          roue(
            F.orientation,
            [{ valeurs: [{ v: '', t: F.nonDit }, ...ORIENTATIONS.map(k => ({ v: k, t: F.orientations[k] }))], choix: o }],
            ([x]) => f(String(x))
          )
      }
    },
    h('span.lib', F.orientation, h('span.petit', F.orientationAide)),
    h('span.val', o ? F.orientations[/** @type {'N'} */ (o)] : F.nonDit),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );

/**
 * Modifier le site (Q360) : infos, secteurs, partage.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function modifierSite(racine, id, retour) {
  const site = coffre.trouver(id);
  if (!site || lire(site, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => modifierSite(racine, id, retour);
  const sauver = async (/** @type {Record<string, unknown>} */ v) => {
    await changer(coffre.trouver(id) ?? site, v);
    ici();
  };
  /** @param {string} lib @param {string} val @param {() => void} f @param {string} [aide] */
  const ligne = (lib, val, f, aide) =>
    h(
      'button.ligne',
      { on: { click: f } },
      h('span.lib', lib, aide ? h('span.petit', aide) : null),
      h('span.val', (val ? val + ' ' : '') + '›')
    );
  const roche = String(lire(site, 'roche', '')),
    corde = Number(lire(site, 'corde', 0)),
    acces = String(lire(site, 'acces', ''));
  const secteurs = secteursDuSite(id);
  const partager = async () => {
    const f =
      nomDe(site)
        .normalize('NFD')
        .replace(/[^\w -]/g, '')
        .trim()
        .replace(/\s+/g, '-') || 'falaise';
    if ((await fichiers.partager(`${f}.gr-topo.json`, exporterTopo(site, coffre.liste('secteur'), coffre.liste('ligne')))) === 'telecharge')
      message(F.fichierPret);
  };
  const retirer = () =>
    panneau(F.retirer, fermer => [
      h('p', { style: 'margin:0;line-height:1.45' }, F.retirerAide),
      h(
        'button.btn.danger',
        {
          on: {
            click: async () => {
              await coffre.toutOuvrir(); // une voie grimpée une autre année doit rester
              const a = avecSalle(site, coffre.liste('secteur'), coffre.liste('ligne'), coffre.liste('passage'), coffre.liste('projet'));
              const r = await supprimer(a.retirer);
              fermer();
              retour();
              message(a.gardes ? F.retireGardes(a.gardes) : F.retire, {
                annuler: async () => {
                  await r();
                  retour();
                }
              });
            }
          }
        },
        F.retirerOui
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'modifier-site' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', F.modifierSite)),
      h(
        'div.contenu',
        h(
          'div.groupe',
          h('span.titre', F.infos),
          h(
            'div.lignes',
            ligne(F.nomSite, nomDe(site), () =>
              panneau(F.nomSite, fermer => {
                const c = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 60, value: nomDe(site) }));
                return [
                  h('label.champ', F.nomSite, c),
                  h(
                    'button.btn.principal',
                    {
                      on: {
                        click: async () => {
                          if (!c.value.trim()) return;
                          fermer();
                          await sauver({ nom: c.value.trim() });
                        }
                      }
                    },
                    T.enregistrer
                  )
                ];
              })
            ),
            ligne(F.roche, roche ? F.roches[/** @type {'gres'} */ (roche)] : F.nonDit, () =>
              roue(F.roche, [{ valeurs: [{ v: '', t: F.nonDit }, ...ROCHES.map(k => ({ v: k, t: F.roches[k] }))], choix: roche }], ([x]) =>
                sauver({ roche: x })
              )
            ),
            ligneApproche(Number(lire(site, 'approche', 0)), n => sauver({ approche: n })),
            ligneOrientation(String(lire(site, 'orientation', '')), o => sauver({ orientation: o })),
            ligne(F.corde, corde ? F.metres(corde) : F.nonDit, () =>
              roue(F.corde, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(30, 100, 10, F.metres)], choix: corde }], ([x]) =>
                sauver({ corde: Number(x) })
              )
            ),
            ligne(
              F.acces,
              '',
              () =>
                panneau(F.acces, fermer => {
                  const c = /** @type {HTMLTextAreaElement} */ (
                    h('textarea.texte', { rows: 5, maxlength: 1000, placeholder: F.accesAide, 'aria-label': F.acces })
                  );
                  c.value = acces;
                  return [
                    c,
                    h(
                      'button.btn.principal',
                      {
                        on: {
                          click: async () => {
                            fermer();
                            await sauver({ acces: c.value.trim() });
                          }
                        }
                      },
                      T.enregistrer
                    )
                  ];
                }),
              acces || F.accesAide
            )
          )
        ),
        h(
          'div.groupe',
          h('span.titre', F.secteurs),
          h(
            'div.lignes',
            ...secteurs.map(s =>
              ligne(
                nomDe(s),
                '',
                () => editeurSecteur(id, s, ici),
                [
                  Number(lire(s, 'approche', 0)) ? F.approcheN(Number(lire(s, 'approche', 0))) : '',
                  lire(s, 'orientation', '') ? F.orientations[/** @type {'N'} */ (lire(s, 'orientation', ''))] : ''
                ]
                  .filter(Boolean)
                  .join(' · ')
              )
            ),
            h(
              'button.ligne',
              { on: { click: () => editeurSecteur(id, undefined, ici) } },
              h('span.lib', { style: 'font-weight:800' }, F.plusSecteur)
            )
          )
        ),
        h(
          'div.groupe',
          h('span.titre', F.partageArchives),
          h(
            'div.lignes',
            ligne(F.partager, '', partager, F.partagerAide),
            ligne(lire(site, 'archive', false) ? F.desarchiver : F.archiver, '', async () => {
              const a = !lire(site, 'archive', false);
              await sauver({ archive: a });
              message(a ? F.archive : F.ressorti);
            }),
            h('button.ligne', { on: { click: retirer } }, h('span.lib', { style: 'color:var(--echec-texte)' }, F.retirer))
          )
        )
      )
    )
  );
}

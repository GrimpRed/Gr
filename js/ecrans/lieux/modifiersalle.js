// Régler une salle : disciplines, secteurs, échelles, couleur, pan.

import * as fichiers from '../../adaptateurs/fichiers.js';
import { COMMUNE, estCommune, LIEUX, MODELES, niveauxDuModele } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { exporterSalle } from '../../noyau/partageSalle.js';
import { avecSalle } from '../../noyau/retirer.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { section } from '../commun/tuiles.js';
import { blocsDe, classeSalle, disciplinesDe, echelleDe, repereDe, secteursDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */

const S = T.salles;

/**
 * R8 (0.7.1) : Modifier la salle, tout au même endroit (G1) : Salle (nom, couleur, disciplines) ·
 * Échelle(s) · Secteurs (repère court + nom, Q174) · Partage et archives.
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 */
export function ecranModifierSalle(racine, id, retour) {
  const salle = coffre.trouver(id);
  if (!salle) {
    retour();
    return;
  }
  const ici = () => ecranModifierSalle(racine, id, retour);
  const ds = disciplinesDe(salle);
  const nom = String(lire(salle, 'nom', ''));
  /** @param {string} lib @param {string} val @param {() => void} f @param {string} [aide] */
  const ligne = (lib, val, f, aide) =>
    h(
      'button.ligne',
      { on: { click: f } },
      h('span.lib', lib, aide ? h('span.petit', aide) : null),
      h('span.val', (val ? val + ' ' : '') + '›')
    );
  /**
   * @param {string} titre
   * @param {string} val
   * @param {number} max
   * @param {(v: string) => Promise<void>} f
   */
  const texte = (titre, val, max, f) =>
    panneau(titre, fermer => {
      const c = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: max, value: val }));
      return [
        h('label.champ', titre, c),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                fermer();
                await f(c.value.trim());
                ici();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  const couleur = classeSalle(salle);
  const tousSecteurs = (/** @type {Discipline} */ d) => secteursDe(id, d);
  const ajouterSecteur = (/** @type {Discipline} */ d) => {
    const n = tousSecteurs(d).length + 1;
    panneau(S.ajouterSecteur, fermer => {
      const r = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 4, value: `S${n}` }));
      const c = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 30, placeholder: S.nomSecteurExemple }));
      return [
        h('label.champ', S.repere, r),
        h('label.champ', S.nomSecteur, c),
        h('p.petit', S.repereAide),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                await ajouter('secteur', {
                  salle: id,
                  discipline: d,
                  repere: r.value.trim() || `S${n}`,
                  nom: c.value.trim(),
                  ordre: n - 1
                });
                fermer();
                ici();
              }
            }
          },
          S.creer
        )
      ];
    });
  };
  const modifierSecteur = (/** @type {Element} */ x) =>
    panneau(S.secteur, fermer => {
      const r = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 4, value: repereDe(x) }));
      const c = /** @type {HTMLInputElement} */ (
        h('input', { type: 'text', maxlength: 30, value: String(lire(x, 'nom', '')) === repereDe(x) ? '' : String(lire(x, 'nom', '')) })
      );
      return [
        h('label.champ', S.repere, r),
        h('label.champ', S.nomSecteur, c),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                await changer(x, { repere: r.value.trim() || repereDe(x), nom: c.value.trim() });
                fermer();
                ici();
              }
            }
          },
          T.enregistrer
        ),
        h(
          'button.btn.danger.moyen',
          {
            on: {
              click: async () => {
                await changer(x, { supprime: true });
                fermer();
                ici();
              }
            }
          },
          S.retirerSecteur
        )
      ];
    });
  const partager = async () => {
    const t = exporterSalle(
      salle,
      coffre.liste('secteur').filter(x => lire(x, 'salle') === id),
      blocsDe(id).filter(b => !lire(b, 'archive', false))
    );
    const f =
      nom
        .normalize('NFD')
        .replace(/[^\w -]/g, '')
        .trim()
        .replace(/\s+/g, '-') || 'salle';
    const r = await fichiers.partager(`${f}.gr-salle.json`, t);
    if (r === 'telecharge') message(S.fichierPret);
  };
  const echelleTexte = (/** @type {Discipline} */ d) => {
    const e = echelleDe(salle, d);
    return estCommune(e) ? (d === 'bloc' ? 'Fontainebleau' : 'Française') : `${e[0]?.n ?? ''} à ${e[e.length - 1]?.n ?? ''}`;
  };
  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.modifierTitre)),
      h(
        'div.contenu',
        section(`salle:${id}:salle`, S.salle, [nom, ds.map(x => (x === 'bloc' ? 'Bloc' : 'Voie')).join(' · ')].join(' · '), () => [
          ligne(S.nom, nom, () =>
            texte(S.nom, nom, 40, async v => {
              if (v) await changer(salle, { nom: v });
            })
          ),
          h(
            'div.ligne',
            { style: 'flex-direction:column;align-items:stretch;gap:8px;padding:10px 0' },
            h('span.lib', S.couleurCarte),
            h(
              'div.rangee-pleine',
              ...LIEUX.map((c, i) =>
                h('button.rond-couleur', {
                  class: `l-${i + 1}`,
                  'aria-label': S.couleurN(i + 1),
                  'aria-pressed': String(`l-${i + 1}` === couleur),
                  on: {
                    click: async () => {
                      await changer(salle, { couleurCarte: c });
                      ici();
                    }
                  }
                })
              )
            )
          ),
          ligne(S.disciplines, ds.map(x => (x === 'bloc' ? 'Bloc' : 'Voie')).join(' · '), () =>
            panneau(S.disciplines, fermer =>
              /** @type {Array<[string, Discipline[]]>} */ ([
                ['Bloc', ['bloc']],
                ['Voie', ['voie']],
                [S.lesDeux, ['bloc', 'voie']]
              ]).map(([l, v]) =>
                h(
                  'button.boite',
                  {
                    'aria-pressed': String(v.length === ds.length && v.every(x => ds.includes(x))),
                    style: 'min-height:48px',
                    on: {
                      click: async () => {
                        /** @type {Record<string, Niveau[]>} */
                        const ech = { ...lire(salle, 'echelles', {}) };
                        for (const x of v) if (!ech[x]?.length) ech[x] = niveauxDuModele(x === 'bloc' ? 'fontainebleau' : 'francaise', x);
                        await changer(salle, { disciplines: v, echelles: ech });
                        fermer();
                        ici();
                      }
                    }
                  },
                  l
                )
              )
            )
          ),
          h(
            'button.ligne',
            {
              role: 'switch',
              'aria-checked': String(Boolean(lire(salle, 'pan', false))),
              'data-nom': 'salle-pan',
              on: {
                click: async () => {
                  await changer(salle, { pan: !lire(salle, 'pan', false) });
                  ici();
                }
              }
            },
            h('span.lib', T.pan.titre, h('span.petit', T.pan.titreAide)),
            h('span.interrupteur', { 'aria-hidden': 'true' })
          )
        ]),
        section(`salle:${id}:echelle`, ds.length > 1 ? S.echelles : S.echelleTitre(ds[0]), ds.map(echelleTexte).join(' · '), () =>
          ds.map(x => ligne(S.echelleTitre(x), echelleTexte(x), () => ecranEchelle(racine, id, x, ici)))
        ),
        ...ds.map(x =>
          section(
            `salle:${id}:secteurs:${x}`,
            ds.length > 1 ? S.secteursDe(x) : S.secteurs,
            tousSecteurs(x).length ? tousSecteurs(x).map(repereDe).join(' · ') : S.aucunSecteur,
            () => [
              ...tousSecteurs(x).map(sc =>
                ligne(repereDe(sc), String(lire(sc, 'nom', '')) === repereDe(sc) ? '' : String(lire(sc, 'nom', '')), () =>
                  modifierSecteur(sc)
                )
              ),
              h('button.ligne', { on: { click: () => ajouterSecteur(x) } }, h('span.lib', { style: 'font-weight:800' }, S.plusSecteur))
            ]
          )
        ),
        section(`salle:${id}:partage`, S.partageArchives, '', () => [
          ligne(S.partager, '', partager, S.partageAide),
          ligne(lire(salle, 'archive', false) ? S.desarchiver : S.archiver, '', async () => {
            await changer(salle, { archive: !lire(salle, 'archive', false) });
            message(lire(salle, 'archive', false) ? S.archivee : S.desarchivee);
            ici();
          }),
          h(
            'button.ligne',
            {
              on: {
                click: () =>
                  panneau(S.retirer, fermer => [
                    h('p', { style: 'margin:0' }, S.retirerAide),
                    h(
                      'button.btn.danger',
                      {
                        on: {
                          click: async () => {
                            const a = avecSalle(
                              salle,
                              coffre.liste('secteur'),
                              coffre.liste('bloc'),
                              coffre.liste('passage'),
                              coffre.liste('projet')
                            );
                            const r = await supprimer(a.retirer);
                            fermer();
                            retour();
                            message(a.gardes ? S.salleRetireeGardes(a.gardes) : S.salleRetiree, {
                              annuler: async () => {
                                await r();
                                retour();
                              }
                            });
                          }
                        }
                      },
                      S.retirerOui
                    )
                  ])
              }
            },
            h('span.lib', { style: 'color:var(--echec-texte)' }, S.retirer)
          )
        ])
      )
    )
  );
}

/**
 * Échelle d'une salle : niveaux et équivalences.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {Discipline} d
 * @param {() => void} retour
 */
function ecranEchelle(racine, id, d, retour) {
  const salle = /** @type {Element} */ (coffre.trouver(id));
  /** @type {Niveau[]} */
  const niveaux = echelleDe(salle, d).map(x => ({ ...x }));
  const enregistrer = async () => {
    const echelles = { ...lire(salle, 'echelles', {}), [d]: niveaux.filter(x => x.n.trim()) };
    await changer(salle, { echelles });
    retour();
  };
  const dessiner = () => {
    liste.replaceChildren(
      ...niveaux.map((x, i) =>
        h(
          'div.niveau-ligne',
          h('input', {
            type: 'text',
            value: x.n,
            maxlength: 10,
            'aria-label': S.niveauN(i + 1),
            style:
              'width:70px;height:44px;border-radius:9px;border:1.5px solid var(--encre);background:transparent;padding:0 8px;font:800 calc(18px*var(--t)) var(--chiffres);color:var(--encre)',
            on: {
              input: (/** @type {Event} */ e) => {
                x.n = /** @type {HTMLInputElement} */ (e.target).value.trim();
              }
            }
          }),
          h('span', { style: 'flex:1;color:var(--gris)' }, '≈'),
          h(
            'select.choix-liste',
            {
              'aria-label': S.equivalenceDe(x.n),
              on: {
                change: (/** @type {Event} */ e) => {
                  x.eq = /** @type {HTMLSelectElement} */ (e.target).value;
                }
              }
            },
            ...COMMUNE[d].map(c => h('option', { value: c, selected: c === x.eq }, c))
          ),
          h(
            'button.btn.petit-btn',
            {
              'aria-label': S.retirerNiveau(x.n),
              on: {
                click: () => {
                  niveaux.splice(i, 1);
                  dessiner();
                }
              }
            },
            '×'
          )
        )
      )
    );
  };
  const liste = h('section.lignes');
  const modele = /** @type {HTMLSelectElement} */ (
    h(
      'select.choix-liste',
      {
        'aria-label': S.modele,
        on: {
          change: (/** @type {Event} */ e) => {
            const v = /** @type {HTMLSelectElement} */ (e.target).value;
            if (!v) return;
            niveaux.splice(0, niveaux.length, ...niveauxDuModele(/** @type {any} */ (v), d));
            dessiner();
          }
        }
      },
      h('option', { value: '' }, S.partirModele),
      ...Object.entries(MODELES)
        .filter(([, m]) => /** @type {readonly string[]} */ (m.disciplines).includes(d))
        .map(([k, m]) => h('option', { value: k }, m.nom))
    )
  );
  dessiner();
  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.echelleTitre(d))),
      h(
        'div.contenu',
        h('p.aide', S.echelleAide(d === 'bloc' ? 'Fontainebleau' : 'française')),
        modele,
        liste,
        h(
          'button.btn.ajout.moyen',
          {
            on: {
              click: () => {
                const der = niveaux[niveaux.length - 1];
                niveaux.push({ n: '', eq: der?.eq ?? COMMUNE[d][0] });
                dessiner();
                /** @type {HTMLInputElement|null} */ (liste.querySelector('.niveau-ligne:last-child input'))?.focus();
              }
            }
          },
          S.plusNiveau
        )
      ),
      h('div.bas', h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer))
    )
  );
}

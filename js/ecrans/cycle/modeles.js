// Les modèles de cycle : ceux de l'app, les miens, un programme reçu ou partagé en fichier.

import { partager } from '../../adaptateurs/fichiers.js';
import { rapprocher, traduire } from '../../noyau/activites.js';
import { lire } from '../../noyau/modele.js';
import { MODELES_APP } from '../../noyau/modeles.js';
import * as PL from '../../noyau/plan.js';
import { ajouter, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { bandePhases, C, P } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesActivites, mesModeles } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */

/** Les modèles proposés : les miens (reçus compris) puis ceux de l'app. */
export function tousModeles() {
  return [
    ...mesModeles().map(m => ({
      id: m.id,
      nom: String(lire(m, 'nom', '')),
      sous: lire(m, 'recu', false) ? C.recuDe(String(lire(m, 'auteur', ''))) : P.nSemaines(Number(lire(m, 'semaines', 0))),
      el: m,
      app: false
    })),
    ...MODELES_APP.map(m => ({ id: m.id, nom: m.nom, sous: C.deLApp, el: /** @type {Element|undefined} */ (undefined), app: true }))
  ];
}

/** Valeurs d'un modèle (élément ou modèle de l'app). @param {string} id */
export function valeursModele(id) {
  const app = MODELES_APP.find(m => m.id === id);
  if (app) return /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (app));
  const m = coffre.trouver(id);
  return m ? Object.fromEntries(Object.entries(m.champs).map(([k, c]) => [k, c.v])) : null;
}

/**
 * Un programme reçu devient un modèle. 1.4.1 (Q413.5) : une activité du fichier rejoint celle qui porte le même nom, sinon
 * elle s'ajoute à Mes activités (durée et effort).
 * @param {Record<string, any>} m
 * @returns {Promise<number>} activités ajoutées, -1 si on a annulé
 */
export async function recevoirProgramme(m) {
  const { activitesRecues = {}, ...modele } = m;
  const { connues, nouvelles } = rapprocher(activitesRecues, mesActivites());
  // 1.5 (Q437) : « compte dans la charge ? » se demande pour chaque nouvelle activité ; annuler n'ajoute rien
  const charge = new Map(nouvelles.map(a => [a.repere, true])),
    A = T.activites;
  if (
    nouvelles.length &&
    !(await new Promise(ok =>
      panneau(A.recevoir, fermer => {
        const zone = h('div.lignes'),
          d = () =>
            zone.replaceChildren(
              ...nouvelles.map(a =>
                h(
                  'button.ligne',
                  {
                    role: 'switch',
                    'aria-checked': String(charge.get(a.repere)),
                    'data-activite': a.nom,
                    on: {
                      click: () => {
                        charge.set(a.repere, !charge.get(a.repere));
                        d();
                      }
                    }
                  },
                  h('span.lib', a.nom, h('span.petit', A.recevoirCharge)),
                  h('span.interrupteur', { 'aria-hidden': 'true' })
                )
              )
            );
        d();
        return [
          h('p.petit', { style: 'margin:0' }, A.recevoirAide),
          zone,
          h('span.petit', A.chargePasse),
          h(
            'div.rangee.deux',
            h(
              'button.btn',
              {
                on: {
                  click: () => {
                    fermer();
                    ok(false);
                  }
                }
              },
              A.recevoirAnnuler
            ),
            h(
              'button.btn.principal',
              {
                'data-nom': 'recevoir-ok',
                on: {
                  click: () => {
                    fermer();
                    ok(true);
                  }
                }
              },
              A.recevoirOk
            )
          )
        ];
      })
    ))
  )
    return -1;
  await ensemble(async () => {
    for (const a of nouvelles)
      connues[a.repere] = (
        await ajouter('activite', {
          base: '',
          nom: a.nom,
          couleur: a.couleur,
          distance: false,
          denivele: false,
          etapes: false,
          nombre: '',
          unite: '',
          charge: charge.get(a.repere),
          masquee: false
        })
      ).id;
    await ajouter(
      'modele',
      traduire(/** @type {any} */ (modele), c => connues[c] ?? c)
    );
  });
  return nouvelles.length;
}

/**
 * Enregistrer un cycle comme modèle (nom demandé).
 * @param {Brouillon} b
 * @param {() => void} apres
 */
export function enregistrerModele(b, apres) {
  panneau(C.commeModele, fermer => {
    const nom = /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'text', maxlength: 60, value: b.nom, 'aria-label': C.nomModele })
    );
    return [
      h('label.champ', C.nomModele, nom),
      h('p.petit', { style: 'margin:0' }, C.modelesAide),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              await ajouter('modele', { ...PL.modeleDe(b), nom: nom.value.trim() || b.nom });
              fermer();
              message(C.modeleEnregistre);
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

/** Partager un cycle ou un modèle en fichier de programme (en clair, sans dates ni santé). @param {Brouillon} b */
export async function partagerProgramme(b) {
  const nom =
    (b.nom || 'programme')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'programme';
  await partager(`${nom}.gr-programme.json`, PL.exporterProgramme(b, '', coffre.trouver));
}

/**
 * Les modèles (les miens, reçus compris, et ceux de l'app) : Utiliser ouvre l'assistant rempli.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export function ecranModeles(racine, retour) {
  const ici = () => ecranModeles(racine, retour);
  const options = (/** @type {Element} */ m) =>
    panneau(String(lire(m, 'nom', '')), fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                partagerProgramme(PL.brouillonDe(m));
              }
            }
          },
          h('span.lib', C.partager, h('span.petit', C.partagerAide)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                const r = await supprimer([m]);
                ici();
                message(C.supprimerModele, {
                  annuler: async () => {
                    await r();
                    ici();
                  }
                });
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, C.supprimerModele)
        )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', C.modeles)),
      h(
        'div.contenu',
        h('p.petit', { style: 'margin:0' }, C.modelesAide),
        ...tousModeles().map(m => {
          const v = /** @type {Record<string, any>} */ (valeursModele(m.id) ?? {});
          return h(
            'section.carte.carte-modele',
            { 'data-nom': 'modele' },
            h('div.ligne-titre', h('b', m.nom), h('span.petit', m.sous)),
            bandePhases(Array.isArray(v.phases) ? v.phases : []),
            h('span.petit', `${P.nSemaines(Number(v.semaines) || 0)} · ${C.parSemaine(PL.parSemaine(v))}`),
            h(
              'div.rangee',
              !m.app &&
                m.el &&
                h(
                  'button.btn.petit-btn',
                  { 'aria-label': `${T.options} : ${m.nom}`, on: { click: () => options(/** @type {Element} */ (m.el)) } },
                  '⋯'
                ),
              h(
                'button.btn.tonal.petit-btn',
                { on: { click: () => ecrans.assistant(racine, ici, { depart: 'modele', modele: m.id }) } },
                C.utiliser
              )
            )
          );
        })
      )
    )
  );
}

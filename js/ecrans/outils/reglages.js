// Réglages de Gᴿ 0.1 (Outils, dans le ⋯ de Moi) : mon profil, sauvegarde, mes données
// (export en clair, tout effacer) et réglages (apparence, séance, code et verrou).

import { ecranAllumeVoulu, fixerEcranAllume } from '../../adaptateurs/eveil.js';
import { fixerSon, fixerSonSilencieux, sonSilencieux, sonVoulu } from '../../adaptateurs/son.js';
import * as theme from '../../adaptateurs/theme.js';
import { date } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { VERSION } from '../../version.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { monProfil } from '../commun/mesdonnees.js';
import { garderReglages, monReglage, panneauReglages } from '../commun/reglerici.js';
import { roue } from '../commun/roue.js';
import { activerFaceId, changerCode, mettreCode, retirerCode } from '../depart/code.js';
import { ecrans } from '../registre.js';
import { essayer } from '../seance/intervalles.js';
import { fixerRepos, fixerReposAuto, reposAuto, reposParDefaut } from '../seance/repos.js';
import { derniereErreur, panneauErreur } from './aide.js';
import { groupeEntrainement } from './entrainement.js';
import { chargerEtat, etat as etatSauv, fixerRappel, importerMesures, panneauCsv, sauvegarder } from './sauvegarde.js';

/** @typedef {'profil'|'sauvegarde'|'donnees'|'reglages'} Partie */

/** Les nombres réglables, par sujet (noyau/reglages.js). */
const NOMBRES = [
  ['semaine', ['habSemaines', 'habPct', 'habPlus', 'habSuite', 'fixeSemaine', 'fixeSuite']],
  ['doigts', ['essaisDoigts']],
  ['projets', ['essaisProjet']],
  ['niveau', ['pauseNiveau']],
  ['charge', ['chargeVoie', 'chargeBloc']],
  ['saison', ['semainesGrand', 'joursImportant', 'ecartGrands']]
];

/**
 * @param {HTMLElement} racine
 * @param {{retour: () => void, effacer: () => Promise<void>}} o
 * @param {Partie} [partie]
 */
export async function afficherReglages(racine, o, partie = 'reglages') {
  const t = await theme.lire();
  const m = await coffre.meta();
  const profil = monProfil();
  const disc = profil ? String(lire(profil, 'discipline', 'bloc')) : 'bloc';
  const ici = () => afficherReglages(racine, o, partie);
  await chargerEtat();
  const secours = await coffre.metaSecours();
  const R = T.reglages;
  const jourCourt = (/** @type {number} */ t) => date(t, { weekday: 'long', day: 'numeric', month: 'short' });
  /** @param {Record<string, unknown>} v */
  const sauver = async v => {
    if (profil) await changer(profil, v);
    else await ajouter('profil', v);
    ici();
  };
  /** @param {string} lib @param {string} val @param {() => void} f @param {string} [aide] */
  const ligne = (lib, val, f, aide) =>
    h('button.ligne', { on: { click: f } }, h('span.lib', lib, aide && h('span.petit', aide)), h('span.val', (val ? val + ' ' : '') + '›'));
  /**
   * Interrupteur sur une ligne.
   * @param {string} lib
   * @param {boolean} on
   * @param {(v: boolean) => void} fixer
   * @param {string} [aide]
   */
  const interr = (lib, on, fixer, aide) =>
    h(
      'button.ligne',
      {
        role: 'switch',
        'aria-checked': String(on),
        on: {
          click: () => {
            fixer(!on);
            ici();
          }
        }
      },
      h('span.lib', lib, aide ? h('span.petit', aide) : null),
      h('span.interrupteur', { 'aria-hidden': 'true', 'aria-checked': String(on) })
    );
  /** @param {import('../../adaptateurs/theme.js').Theme} v @param {string} lib */
  const seg = (v, lib) =>
    h(
      'button',
      {
        'aria-pressed': String(t === v),
        on: {
          click: async () => {
            await theme.choisir(v);
            ici();
          }
        }
      },
      lib
    );
  const dureeRepos = (/** @type {string} */ act) =>
    roue(
      R.reposDe(T.seance.activites[/** @type {'bloc'} */ (act)]),
      [{ valeurs: [1, 2, 3, 4, 5, 6, 8, 10].map(n => ({ v: n, t: R.minutes(n) })), choix: reposParDefaut(act) }],
      ([n]) => {
        fixerRepos(act, Number(n));
        ici();
      }
    );

  const confirmer = () => {
    const voile = h(
      'div.voile',
      { role: 'dialog', 'aria-modal': 'true', 'aria-label': R.effacer },
      h(
        'div.bas',
        h('p', { style: 'margin:0;font-weight:600' }, R.effacerConfirmer),
        h(
          'button.btn.danger',
          {
            on: {
              click: async () => {
                voile.remove();
                await o.effacer();
              }
            }
          },
          R.effacerOui
        ),
        h('button.btn.moyen', { on: { click: () => voile.remove() } }, R.annuler)
      )
    );
    document.body.appendChild(voile);
    /** @type {HTMLElement|null} */ (voile.querySelector('button.moyen'))?.focus();
  };

  const prenom = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 40,
      autocomplete: 'given-name',
      value: profil ? String(lire(profil, 'prenom', '')) : '',
      'aria-label': R.prenom
    })
  );
  /** 1.1 (Q175) : les infos de l'athlète, toutes facultatives. @type {Array<[string, string, HTMLInputElement]>} */
  const infos = /** @type {Array<[string, string, Record<string, unknown>]>} */ ([
    ['nom', R.nom, { type: 'text', maxlength: 60, autocomplete: 'family-name' }],
    ['naissance', R.naissance, { type: 'month' }],
    ['debutGrimpe', R.debutGrimpe, { type: 'month' }],
    ['taille', R.taille, { type: 'text', inputmode: 'numeric', maxlength: 5 }],
    ['envergure', R.envergure, { type: 'text', inputmode: 'numeric', maxlength: 5 }],
    ['urgence', R.urgence, { type: 'text', maxlength: 120, placeholder: R.urgenceAide }]
  ]).map(([k, lib, a]) => [
    k,
    lib,
    /** @type {HTMLInputElement} */ (h('input.texte', { ...a, value: profil ? String(lire(profil, k, '')) : '', 'aria-label': lib }))
  ]);
  /** Ce qui est tapé dans la page : gardé aussi quand on touche un choix. */
  const saisies = () => ({ prenom: prenom.value.trim(), ...Object.fromEntries(infos.map(([k, , el]) => [k, el.value.trim()])) });
  const disciplines = /** @type {Array<[string, string]>} */ ([
    ['bloc', 'Bloc'],
    ['voie', 'Voie'],
    ['deux', R.lesDeux]
  ]);
  const titres = { profil: R.monProfil, sauvegarde: R.sauvegarde, donnees: R.enClair, reglages: R.titre };
  const groupes = {
    profil: () => [
      h('label.champ', R.prenom, prenom),
      ...infos.map(([k, lib, el]) => h('label.champ', { 'data-champ': k }, lib, el)),
      h(
        'div.groupe.simple',
        h('span.titre', R.main),
        h(
          'div.segments',
          { role: 'group', 'aria-label': R.main },
          ...Object.entries(R.mains).map(([v, lib]) =>
            h(
              'button',
              {
                'aria-pressed': String((profil ? lire(profil, 'main', '') : '') === v),
                on: { click: () => sauver({ ...saisies(), main: v }) }
              },
              lib
            )
          )
        )
      ),
      h(
        'div.groupe.simple',
        h('span.titre', R.discipline),
        h(
          'div.segments',
          { role: 'group', 'aria-label': R.discipline },
          ...disciplines.map(([v, lib]) =>
            h('button', { 'aria-pressed': String(disc === v), on: { click: () => sauver({ ...saisies(), discipline: v }) } }, lib)
          )
        )
      ),
      h('p.petit', R.facultatif)
    ],
    reglages: () => [
      groupeEntrainement(ici),
      h(
        'div.groupe',
        h('span.titre', R.apparence, h('span.petit', R.autoAide)),
        h('div.segments', { role: 'group', 'aria-label': R.apparence }, seg('auto', R.auto), seg('clair', R.clair), seg('sombre', R.sombre))
      ),
      h(
        'div.groupe',
        h('span.titre', R.texte),
        h(
          'div.choix-texte',
          { role: 'group', 'aria-label': R.texte },
          ...theme.TAILLES.map(k =>
            h(
              'button',
              {
                'aria-pressed': String(theme.taille() === k),
                'data-taille': k,
                on: {
                  click: () => {
                    theme.choisirTaille(k);
                    ici();
                  }
                }
              },
              h('span.nom-taille', R.tailles[k]),
              h('b', R.texteExemple),
              h('span.sous-taille', R.texteExemple2)
            )
          )
        ),
        h('p.petit', { style: 'margin:0' }, R.texteAide)
      ),
      h(
        'div.groupe',
        h('span.titre', R.seance),
        h(
          'div.lignes',
          interr(R.reposAuto, reposAuto(), v => fixerReposAuto(v), R.reposAutoAide),
          ligne(R.reposDe(T.seance.activites.bloc), R.minutes(reposParDefaut('bloc')), () => dureeRepos('bloc')),
          ligne(R.reposDe(T.seance.activites.voie), R.minutes(reposParDefaut('voie')), () => dureeRepos('voie')),
          interr(R.sonRepos, sonVoulu(), v => fixerSon(v)),
          interr(R.sonSilencieux, sonSilencieux(), v => fixerSonSilencieux(v), R.sonSilencieuxAide),
          ligne(R.essayerSon, '', essayer, R.essayerSonAide),
          interr(R.ecranAllume, ecranAllumeVoulu(), v => fixerEcranAllume(v), R.ecranAllumeAide)
        )
      ),
      // 1.9 : tout nombre qui peut évoluer se règle ; ici tous ensemble, et là où chacun se lit
      h(
        'div.groupe',
        { 'data-nom': 'mes-nombres' },
        h('span.titre', R.mesNombres, h('span.petit', R.mesNombresAide)),
        h(
          'div.lignes',
          .../** @type {Array<[string, import('../../noyau/reglages.js').CleReglage[]]>} */ (NOMBRES).map(([k, cles]) =>
            ligne(R.nombres[/** @type {'semaine'} */ (k)], '', () =>
              panneauReglages(R.nombres[/** @type {'semaine'} */ (k)], R.mesNombresAide, cles, ici)
            )
          ),
          interr(
            R.reposComp,
            monReglage('reposComp') === 1,
            v => {
              void garderReglages({ reposComp: v ? 1 : 0 }).then(ici);
            },
            R.reposCompAide
          )
        )
      ),
      h(
        'div.groupe',
        h('span.titre', R.securite),
        h(
          'div.lignes',
          h('div.ligne', h('span.lib', R.ouvrirAvec), h('span.val', m ? R.modes[m.mode] : '—')),
          m?.mode === 'sans' && ligne(R.mettreCode, '', () => mettreCode(racine, ici), R.mettreCodeAide),
          m?.mode !== 'sans' && ligne(R.changerCode, '', () => changerCode(racine, ici)),
          m?.mode === 'code' && ligne(R.activerFaceId, '', () => activerFaceId(racine, ici), R.activerFaceIdAide),
          m?.mode === 'faceid' &&
            ligne(R.retirerFaceId, '', async () => {
              await coffre.retirerFaceId();
              message(T.code.faceIdRetire);
              ici();
            }),
          m?.mode !== 'sans' &&
            ligne(
              R.reverrouiller,
              R.minutes(Number(localStorage.getItem('gr-reverrouillage')) || 5),
              () =>
                roue(
                  R.reverrouiller,
                  [
                    {
                      valeurs: [1, 5, 15, 30].map(n => ({ v: n, t: R.minutes(n) })),
                      choix: Number(localStorage.getItem('gr-reverrouillage')) || 5
                    }
                  ],
                  ([n]) => {
                    localStorage.setItem('gr-reverrouillage', String(n));
                    ici();
                  }
                ),
              R.reverrouillerAide
            ),
          m && m.mode !== 'sans' && ligne(R.sansCode, '', () => retirerCode(racine, ici), R.sansCodeAide)
        )
      ),
      h(
        'div.lignes',
        ligne(
          T.aide.derniereErreur,
          derniereErreur() ? date(/** @type {any} */ (derniereErreur()).t, { day: 'numeric', month: 'short' }) : '—',
          () => panneauErreur(ici),
          T.aide.derniereErreurAide
        )
      ),
      h('p.petit', { style: 'text-align:center' }, R.version(VERSION))
    ],
    sauvegarde: () => [
      h('section.carte.etat-sauvegarde', h('b', etatSauv.derniere ? R.derniere(jourCourt(etatSauv.derniere)) : R.jamais)),
      h('button.btn.principal', { on: { click: () => sauvegarder(racine, ici) } }, R.sauverMaintenant),
      h(
        'div.lignes',
        ligne(
          R.rappel,
          R.frequences[String(etatSauv.rappel)] ?? R.frequences['7'],
          () =>
            panneau(R.rappel, fermer =>
              Object.entries(R.frequences)
                .sort((a, b) => (Number(a[0]) || 999) - (Number(b[0]) || 999))
                .map(([v, lib]) =>
                  h(
                    'button.boite',
                    {
                      'aria-pressed': String(Number(v) === etatSauv.rappel),
                      style: 'min-height:48px;font-size:calc(15px*var(--t))',
                      on: {
                        click: async () => {
                          fermer();
                          await fixerRappel(Number(v));
                          ici();
                        }
                      }
                    },
                    lib
                  )
                )
            ),
          R.rappelAide
        ),
        ligne(
          R.cle,
          secours ? R.revoir : R.creer,
          () => (secours ? ecrans.revoirCle(racine, ici) : ecrans.creerCle(racine, { retour: ici, fini: ici })),
          secours ? (secours.verifiee ? R.cleVerifiee(date(secours.verifiee, { day: 'numeric', month: 'short' })) : '') : R.cleACreer
        )
      )
    ],
    donnees: () => [
      h(
        'div.lignes',
        ligne(
          R.exporter,
          '',
          () => {
            panneauCsv();
          },
          R.exporterAide
        ),
        ligne(
          T.importMesures.titre,
          '',
          () => {
            void importerMesures(ici);
          },
          T.importMesures.aide
        )
      ),
      h('div.carte', h('p.aide', R.donneesAide), h('button.btn.danger', { on: { click: confirmer } }, R.effacer))
    ]
  };

  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: o.retour } }, '‹'), h('h1', titres[partie])),
      h('div.contenu', ...groupes[partie]()),
      // 1.5.2 (R28) : « Enregistrer » reste visible, sans descendre
      partie === 'profil' &&
        h(
          'div.bas',
          h(
            'button.btn.principal',
            {
              on: {
                click: async () => {
                  await sauver(saisies());
                  message(R.enregistre);
                }
              }
            },
            T.enregistrer
          )
        )
    )
  );
}

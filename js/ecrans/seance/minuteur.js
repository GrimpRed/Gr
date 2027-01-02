// Chrono, minuteur et séries (Q258, toile page 21, S3 ; 1.5.1, page 30) : on règle avec une roue (heures,
// minutes, secondes) ; en marche, un grand anneau de lumières en plein écran, et le chiffre géant téléphone couché.
// Séries (« intervalles » avant la 1.16, et dans les données) : travail, pause, nombre de séries (« 3 min de pan,
// 3 min de pause, × 3 »), son à la fin, enregistrables sous un nom ; « Mes minuteurs » se relancent d'un toucher. Ouvert par ⏲ dans la bande de la séance (Q259.2) : il garde aussi le
// réglage du repos entre les passages. Il continue quand on revient à la séance (la bande montre ⏲ et
// le temps qui reste). Son et vibration : adaptateurs (Safari ne fait pas vibrer l'iPhone).

import { heureCentree } from '../commun/heure.js';
import { preparerSon } from '../../adaptateurs/son.js';
import { dureeTotale, etatA, mmss, resumeReglage } from '../../noyau/minuteur.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, supprimer } from '../../session.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesMinuteurs } from '../commun/mesdonnees.js';
import { nombres, roue, roueEnLigne } from '../commun/roue.js';
import { ecrans } from '../registre.js';
import { essayer, garder, reglageActif, S } from './intervalles.js';
import { changerRepos, fixerRepos, fixerReposAuto, lancerRepos, reposAuto, reposParDefaut, roueRepos } from './repos.js';

/** @typedef {'chrono'|'minuteur'|'intervalles'} Mode */

const M = T.minuteur;

/**
 * L'écran du minuteur.
 * @param {HTMLElement} racine @param {() => void} retour
 * @param {{activite?: string, seance?: string}} [o] ouvert depuis une séance : son activité (réglage du repos)
 */
export function ecranMinuteur(racine, retour, o = {}) {
  const ici = () => ecranMinuteur(racine, retour, o);
  preparerSon();
  const mode = S.mode;
  const quitter = () => {
    retour();
  };

  const cle = mode === 'minuteur' ? 'minuteur' : 'intervalles';
  const actifIci = mode === 'chrono' ? !!S.chrono : S.actif === cle && !!S.marche;

  const demarrer = () => {
    preparerSon();
    const t = Date.now();
    if (mode === 'chrono') {
      if (!S.chrono) S.chrono = { debut: t, arrets: [] };
      else {
        const x = S.chrono.arrets.find(y => !y.fin);
        if (x) x.fin = t;
        else S.chrono.arrets.push({ debut: t });
      }
    } else {
      const voulu = cle;
      if (S.actif === voulu && S.marche) {
        const x = S.marche.arrets.find(y => !y.fin);
        if (x) x.fin = t;
        else S.marche.arrets.push({ debut: t });
      } else {
        S.actif = voulu;
        S.marche = { debut: t, arrets: [] };
        S.dernier = etatA(reglageActif(), S.marche, t);
      }
    }
    garder();
    ici();
  };
  const annuler = () => {
    if (mode === 'chrono') S.chrono = null;
    else if (S.actif === cle) {
      S.actif = '';
      S.marche = null;
      S.dernier = null;
    }
    garder();
    ici();
  };
  /** ↺ (1.16, R85) : revenir au début, à l'arrêt, sans quitter le grand écran. */
  const remettre = () => {
    const t = Date.now(),
      prete = { debut: t, arrets: [{ debut: t }] };
    if (mode === 'chrono') S.chrono = prete;
    else {
      S.actif = cle;
      S.marche = prete;
      S.dernier = etatA(reglageActif(), prete, t);
    }
    garder();
    ici();
  };

  // en marche, ou en pause : plein écran, pour lire de loin (toile page 30, N12 à N14)
  if (actifIci) {
    ecrans.ecranEnMarche(racine, { mode, quitter, demarrer, annuler, remettre, ici, activite: o.activite });
    return;
  }

  /**
   * Heures, minutes et secondes, sans liste fermée (N10).
   * @param {number} s
   * @returns {import('../commun/roue.js').Colonne[]}
   */
  const colonnes = s => [
    { valeurs: nombres(0, 23, 1, n => `${n} h`), choix: Math.floor(s / 3600) },
    { valeurs: nombres(0, 59, 1, n => `${n} min`), choix: Math.floor((s % 3600) / 60) },
    { valeurs: nombres(0, 59, 1, n => `${String(n).padStart(2, '0')} s`), choix: s % 60 }
  ];
  const enSecondes = (/** @type {Array<string|number>} */ [a, b, c]) => Number(a) * 3600 + Number(b) * 60 + Number(c);
  const duree = (
    /** @type {string} */ titre,
    /** @type {number} */ s,
    /** @type {(n: number) => void} */ ok,
    /** @type {number} */ mini = 1
  ) => roue(titre, colonnes(s), v => ok(Math.max(mini, enSecondes(v))));
  const ligne = (/** @type {string} */ l, /** @type {string} */ v, /** @type {() => void} */ f) =>
    h('button.ligne', { on: { click: f } }, h('span.lib', l), h('span.val', v), h('span.fleche', { 'aria-hidden': 'true' }, '›'));

  const ligneSon = h(
    'button.ligne',
    { 'data-nom': 'essayer-son', on: { click: essayer } },
    h('span.lib', T.reglages.essayerSon),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
  const reglages =
    mode === 'intervalles'
      ? h(
          'div.lignes',
          ligne(M.travail, mmss(S.inter.travail), () =>
            duree(M.travail, S.inter.travail, n => {
              S.inter.travail = n;
              S.inter.nom = '';
              garder();
              ici();
            })
          ),
          ligne(M.pauseLib, mmss(S.inter.pause), () =>
            duree(
              M.pauseLib,
              S.inter.pause,
              n => {
                S.inter.pause = n;
                S.inter.nom = '';
                garder();
                ici();
              },
              0
            )
          ),
          ligne(M.series, String(S.inter.series), () =>
            roue(M.series, [{ valeurs: nombres(1, 99), choix: S.inter.series }], ([n]) => {
              S.inter.series = Number(n);
              S.inter.nom = '';
              garder();
              ici();
            })
          ),
          ligne(M.son, M.sons[/** @type {'bip'} */ (S.inter.son)] ?? M.sons.bip, () => {
            S.inter.son = S.inter.son === 'aucun' ? 'bip' : 'aucun';
            garder();
            ici();
          }),
          ligneSon,
          h(
            'button.ligne',
            { on: { click: enregistrer } },
            h('span.lib', M.enregistrerComme(S.inter.nom || resumeReglage(S.inter))),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      : mode === 'minuteur'
        ? h(
            'div.lignes',
            ligne(M.son, M.sons[/** @type {'bip'} */ (S.sonMin)] ?? M.sons.bip, () => {
              S.sonMin = S.sonMin === 'aucun' ? 'bip' : 'aucun';
              garder();
              ici();
            }),
            ligneSon,
            h(
              'button.ligne',
              { on: { click: enregistrer } },
              h('span.lib', M.enregistrerSous),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
        : null;

  function enregistrer() {
    panneau(M.garder, fermer => {
      const simple = mode === 'minuteur',
        reg = simple
          ? { travail: Math.max(1, S.min), pause: 0, series: 1 }
          : { travail: S.inter.travail, pause: S.inter.pause, series: S.inter.series };
      const nom = /** @type {HTMLInputElement} */ (
        h('input.texte', {
          type: 'text',
          maxlength: 40,
          value: simple ? S.nomMin : S.inter.nom,
          placeholder: resumeReglage(reg),
          'aria-label': M.nomMinuteur
        })
      );
      return [
        h('label.champ', M.nomMinuteur, nom),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                const n = nom.value.trim() || resumeReglage(reg);
                await ajouter('minuteur', { nom: n, ...reg, son: simple ? S.sonMin : S.inter.son });
                if (simple) S.nomMin = n;
                else S.inter.nom = n;
                garder();
                fermer();
                message(M.enregistre);
                ici();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  }

  const mesMin =
    mode !== 'chrono'
      ? mesMinuteurs()
          .filter(m => Number(lire(m, 'series', 1)) > 1 === (mode === 'intervalles'))
          .sort((x, y) => String(lire(x, 'nom', '')).localeCompare(String(lire(y, 'nom', ''))))
      : [];
  const relancer = (/** @type {import('../../noyau/modele.js').Element} */ m) => {
    if (S.actif) {
      S.actif = '';
      S.marche = null;
    }
    if (Number(lire(m, 'series', 1)) < 2) {
      S.min = Number(lire(m, 'travail', 60));
      S.sonMin = String(lire(m, 'son', 'bip'));
      S.nomMin = String(lire(m, 'nom', ''));
      S.actif = 'minuteur';
      S.mode = 'minuteur';
      S.marche = { debut: Date.now(), arrets: [] };
      S.dernier = etatA(reglageActif(), S.marche, Date.now());
      garder();
      preparerSon();
      ici();
      return;
    }
    S.inter = {
      travail: Number(lire(m, 'travail', 60)),
      pause: Number(lire(m, 'pause', 0)),
      series: Number(lire(m, 'series', 1)),
      son: String(lire(m, 'son', 'bip')),
      nom: String(lire(m, 'nom', ''))
    };
    S.actif = 'intervalles';
    S.marche = { debut: Date.now(), arrets: [] };
    S.dernier = etatA(S.inter, S.marche, Date.now());
    garder();
    preparerSon();
    ici();
  };

  const act = o.activite;
  const depart = h(
    'button.btn.principal.depart-minuteur',
    { disabled: mode === 'minuteur' && !S.min, on: { click: demarrer } },
    `▶ ${M.demarrer}`
  );
  afficher(
    racine,
    h(
      'section.ecran.ecran-minuteur',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: quitter } }, '‹'), h('h1', M.titre)),
      h(
        'div.contenu',
        h(
          'div.segments',
          { role: 'group', 'aria-label': M.titre },
          .../** @type {Mode[]} */ (['chrono', 'minuteur', 'intervalles']).map(x =>
            h(
              'button',
              {
                'aria-pressed': String(mode === x),
                on: {
                  click: () => {
                    S.mode = x;
                    garder();
                    ici();
                  }
                }
              },
              M.modes[x]
            )
          )
        ),
        mode === 'intervalles' && S.inter.nom && h('span.petit', { style: 'text-align:center' }, S.inter.nom),
        mode === 'minuteur'
          ? roueEnLigne(
              M.duree,
              colonnes(S.min),
              v => {
                S.min = enSecondes(v);
                S.nomMin = '';
                garder();
                /** @type {HTMLButtonElement} */ (depart).disabled = !S.min;
              },
              { cinq: true, nom: 'duree-minuteur' }
            )
          : h(
              'div.apercu-minuteur',
              h('b', heureCentree(mode === 'chrono' ? '0:00' : mmss(dureeTotale(S.inter)))),
              mode !== 'chrono' &&
                h(
                  'span.petit',
                  `${mmss(S.inter.travail)} ${M.travail.toLowerCase()} · ${mmss(S.inter.pause)} ${M.pauseLib.toLowerCase()} · × ${S.inter.series}`
                )
            ),
        depart,
        reglages,
        mode !== 'chrono' &&
          h(
            'section.carte.mes-minuteurs',
            h('h2', M.mesMinuteurs),
            ...(mesMin.length
              ? mesMin.map(m =>
                  h(
                    'div.ligne-minuteur',
                    h(
                      'b.resume-min',
                      resumeReglage({
                        travail: Number(lire(m, 'travail', 0)),
                        pause: Number(lire(m, 'pause', 0)),
                        series: Number(lire(m, 'series', 1))
                      }).replace(/:00/g, '')
                    ),
                    h('span.lib', String(lire(m, 'nom', ''))),
                    h(
                      'button.btn.petit-btn',
                      {
                        'aria-label': M.retirer(String(lire(m, 'nom', ''))),
                        on: {
                          click: async () => {
                            const r = await supprimer([m]);
                            ici();
                            message(M.retirer(String(lire(m, 'nom', ''))), {
                              annuler: async () => {
                                await r();
                                ici();
                              }
                            });
                          }
                        }
                      },
                      '✕'
                    ),
                    h('button.rond-lancer', { 'aria-label': M.lancer(String(lire(m, 'nom', ''))), on: { click: () => relancer(m) } }, '▶')
                  )
                )
              : [h('span.petit', M.aucun)])
          ),
        act &&
          h(
            'div.groupe',
            h('span.titre', M.repos),
            h(
              'div.lignes',
              h(
                'button.ligne',
                {
                  on: {
                    click: () =>
                      roueRepos(M.repos, reposParDefaut(act), n => {
                        fixerRepos(act, Number(n));
                        // un repos en cours prend la nouvelle durée, le temps passé compte (RS19)
                        if (o.seance) changerRepos(o.seance, () => Number(n) * 60_000);
                        ici();
                      })
                  }
                },
                h('span.lib', T.seance.reposParDefaut),
                h('span.val', T.seance.minutes(reposParDefaut(act))),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              ),
              // 1.5.1 : le repos n'a plus de bouton dans la séance ; on peut le lancer d'ici
              o.seance &&
                h(
                  'button.ligne',
                  {
                    'data-nom': 'lancer-repos',
                    on: {
                      click: () => {
                        lancerRepos(String(o.seance), reposParDefaut(act) * 60_000);
                        quitter();
                      }
                    }
                  },
                  h('span.lib', M.lancerRepos),
                  h('span.val', '▶')
                ),
              h(
                'button.ligne',
                {
                  role: 'switch',
                  'aria-checked': String(reposAuto()),
                  on: {
                    click: () => {
                      fixerReposAuto(!reposAuto());
                      ici();
                    }
                  }
                },
                h('span.lib', M.reposAuto, h('span.petit', T.seance.reposAutoAide)),
                h('span.interrupteur', { 'aria-hidden': 'true' })
              )
            )
          ),
        act && h('p.petit', { style: 'margin:0' }, M.aide)
      )
    )
  );
}

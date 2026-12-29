// L'écran d'une séance en parties, pour tout le cycle ou pour une seule semaine.

import * as PA from '../../noyau/parties.js';
import * as PL from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { P } from '../commun/activite.js';
import { afficher, h, panneau } from '../commun/dom.js';
import { nombres, roue } from '../commun/roue.js';
import { partirDe, texteEnParties } from './partirde.js';
import { zoneParties } from './zoneparties.js';

/** @typedef {import('../../noyau/plan.js').Gabarit} Gabarit */
/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */
/** @typedef {import('../../noyau/parties.js').Partie} Partie */
/** @typedef {import('./lignepartie.js').Cadre} Cadre */

const X = T.parties;

// ---- L'écran d'une séance de cycle (W2) ----
/** Une copie qu'on peut changer. @param {Gabarit} g @returns {Gabarit} */
const copie = g => ({
  titre: g.titre ?? '',
  consigne: g.consigne ?? '',
  etapes: PL.etapesDe(g),
  planB: g.planB ?? '',
  duree: g.duree ?? 0,
  parties: structuredClone(g.parties ?? [])
});

/**
 * @param {HTMLElement} racine
 * @param {{titre: string, sous: string, gabarit: Gabarit, cadre: Cadre, semaine?: number, b?: Brouillon, proposee?: () => Gabarit,
 * retour: () => void, finir: (g: Gabarit) => void, seulement?: (k: number) => void, enTexte?: () => void}} o
 *   semaine : cette séance ne vaut que pour une semaine ; seulement : n'en changer qu'une ; enTexte : l'écrire comme avant
 */
export function ecranSeanceEnParties(racine, o) {
  const g = copie(o.gabarit),
    parties = /** @type {Partie[]} */ (g.parties),
    nomA = o.titre;
  let autoDuree = !g.duree || g.duree === PA.minutesDe(parties) || Math.abs(g.duree - PA.minutesDe(parties)) < 8;
  const titreEl = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 80,
      'aria-label': X.titre,
      'data-nom': 'titre-seance',
      on: {
        input: () => {
          g.titre = titreEl.value;
        }
      }
    })
  );
  titreEl.value = g.titre;
  const consigneEl = /** @type {HTMLTextAreaElement} */ (
    h('textarea.texte', {
      rows: 2,
      maxlength: 600,
      'aria-label': X.aRetenir,
      on: {
        input: () => {
          g.consigne = consigneEl.value;
        }
      }
    })
  );
  consigneEl.value = g.consigne ?? '';
  const planEl = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 300,
      'aria-label': X.planB,
      on: {
        input: () => {
          g.planB = planEl.value;
        }
      }
    })
  );
  planEl.value = g.planB ?? '';
  const dureeVal = h('span.val');
  const direDuree = () => {
    if (autoDuree) g.duree = PA.minutesDe(parties);
    dureeVal.textContent = g.duree ? P.environ(g.duree) : X.sansDuree;
  };
  direDuree();
  const options = () =>
    panneau(X.options, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            'data-nom': 'partir-de',
            on: {
              click: () => {
                fermer();
                partirDe(o.cadre.act, o.b, o.proposee, x => {
                  const n = copie(x);
                  g.titre = n.titre;
                  g.consigne = n.consigne;
                  g.planB = n.planB;
                  g.duree = n.duree;
                  parties.splice(0, parties.length, ...(n.parties?.length ? n.parties : texteEnParties(n.etapes)));
                  autoDuree = !n.duree;
                  ecranSeanceEnParties(racine, { ...o, gabarit: g });
                });
              }
            }
          },
          h('span.lib', X.partirDe, h('span.petit', X.partirAide)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        o.seulement &&
          o.semaine === undefined &&
          o.cadre.semaines > 1 &&
          h(
            'button.ligne',
            {
              'data-nom': 'une-semaine',
              on: {
                click: () => {
                  fermer();
                  roue(X.quand, [{ valeurs: nombres(1, o.cadre.semaines, 1, n => `S${n}`), choix: 1 }], ([n]) =>
                    o.seulement?.(Number(n) - 1)
                  );
                }
              }
            },
            h('span.lib', X.seuleSemaine(0).replace('S0 ', 'Une semaine '), h('span.petit', X.seulementAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
        o.enTexte &&
          h(
            'button.ligne',
            {
              'data-nom': 'en-texte',
              on: {
                click: () => {
                  fermer();
                  o.enTexte?.();
                }
              }
            },
            h('span.lib', X.enTexte, h('span.petit', X.enTexteAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `seance-parties:${nomA}`, 'data-nom': 'seance-parties' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: o.retour } }, '‹'),
        h('div.titres', h('h1', nomA), h('span.sous-titre', o.sous)),
        h('button.icone', { 'aria-label': X.options, 'data-nom': 'options-seance', on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        h('label.champ', X.titre, titreEl),
        zoneParties(parties, o.semaine === undefined ? o.cadre : { ...o.cadre, semaines: 1, phases: [] }, direDuree),
        h(
          'div.lignes',
          h(
            'button.ligne',
            {
              'data-nom': 'duree-seance-prevue',
              on: {
                click: () =>
                  roue(
                    X.duree,
                    [{ valeurs: [{ v: 0, t: X.dureeAuto }, ...nombres(15, 240, 5, n => P.environ(n))], choix: autoDuree ? 0 : g.duree }],
                    ([v]) => {
                      autoDuree = !Number(v);
                      g.duree = Number(v);
                      direDuree();
                    }
                  )
              }
            },
            h('span.lib', X.duree),
            dureeVal,
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        ),
        h('label.champ', X.aRetenir, consigneEl),
        h('label.champ', X.planB, planEl)
      ),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: o.retour } }, T.cycle.annuler),
        h(
          'button.btn.principal',
          {
            'data-nom': 'enregistrer-seance',
            on: {
              click: () =>
                o.finir({
                  titre: g.titre.trim(),
                  consigne: (g.consigne ?? '').trim(),
                  planB: (g.planB ?? '').trim(),
                  duree: g.duree,
                  etapes: PA.enEtapes(PA.pourSemaine(parties, o.semaine ?? 0)),
                  parties: parties.filter(p => p.lignes.length)
                })
            }
          },
          T.enregistrer
        )
      )
    )
  );
}

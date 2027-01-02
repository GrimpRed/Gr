// Les conseils sur la semaine (Gᴿ 1.9, PR4) : une seule ligne discrète par semaine, comparée à l'habitude de l'athlète, à part de
// « à régler », qui garde ce qui attend une action. Les règles sont dans noyau/habitude.js.

import { date, lundi, minuit, plusJours } from '../../noyau/dates.js';
import * as H from '../../noyau/habitude.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { lettreAct, titrePrevue } from '../commun/activite.js';
import { ligneConseil } from '../commun/conseil.js';
import { h, message, panneau } from '../commun/dom.js';
import { affiche, mesPrevues, mesRecos, mesSeances, signaux } from '../commun/mesdonnees.js';
import { mesReglages, panneauReglages } from '../commun/reglerici.js';
import { changerAffiche } from '../corps/doigtscommun.js';
import { conseilDoigts, detail } from '../corps/doigtsdurs.js';
import { analyse } from '../data/analyse.js';
import { ecrans } from '../registre.js';
import { ligneAvantDate } from './rendezvous.js';

const X = T.conseils;

/** Les limites d'aujourd'hui : l'habitude, ou les limites fixes si elle n'est pas connue ou si quelque chose fait mal ou fatigue. */
export const limitesDuMoment = () =>
  H.limites(
    analyse().faits,
    mesReglages(),
    signaux().some(s => s.sujet === 'douleur' || s.sujet === 'etat')
  );

/**
 * Les séances d'une période : prévues encore à faire ou faites, et celles faites sans être prévues.
 * @param {number} de
 * @param {number} a
 */
function seancesEntre(de, a) {
  const seances = mesSeances(),
    dedans = PL.prevuesEntre(mesPrevues(), de, a).filter(p => !['sautee', 'passee', 'faite', 'en-cours'].includes(PL.statut(p, seances)));
  return [
    ...dedans.map(p => ({ jour: Number(lire(p, 'jour', 0)), activite: String(lire(p, 'activite', '')) })),
    ...seances
      .filter(s => {
        const t = Number(lire(s, 'debut', 0));
        return t >= de && t < a;
      })
      .map(s => ({ jour: minuit(Number(lire(s, 'debut', 0))), activite: String(lire(s, 'activite', '')) }))
  ];
}

/**
 * Un conseil en une phrase.
 * @param {ReturnType<typeof H.conseilsSemaines>[number]} c
 * @param {H.Limites} lim
 */
export function phraseConseil(c, lim) {
  const h_ = lim.habitude;
  if (c.code === 'semaine') return X.semaine(c.n, h_ ? h_.seances : 0, lim.semaine);
  if (c.code === 'jour') return X.jour(c.n, date(c.jours[0], { weekday: 'long' }));
  return X.suite(c.n, date(c.jours[0], { weekday: 'long' }), date(c.jours[1], { weekday: 'long' }), h_ ? h_.suite : 0);
}

const CODE = 'semaine';

/** L'athlète a choisi de garder cette semaine telle quelle. @param {number} l */
const gardee = l => mesRecos().some(r => String(lire(r, 'code', '')) === CODE && String(lire(r, 'cle', '')) === String(l));

/** Ce qu'il y a à dire de cette semaine et de la suivante, une chose au plus par semaine. */
function aDire() {
  const l0 = lundi(Date.now()),
    l1 = plusJours(l0, 7),
    lim = limitesDuMoment();
  // une semaine d'avance dans les données, pour voir une suite de jours qui a commencé plus tôt
  return {
    l0,
    lim,
    l: H.conseilsSemaines(seancesEntre(plusJours(l0, -14), plusJours(l0, 14)), lim, [l0, l1]).filter(c => !gardee(c.lundi))
  };
}

/**
 * Un conseil de semaine.
 * @param {HTMLElement} racine @param {Pick<import('./etatplan.js').Nav, 'revenir'|'ouvrirSeance'>} nav
 * @param {ReturnType<typeof H.conseilsSemaines>[number]} c @param {H.Limites} lim
 */
const ligneDe = (racine, nav, c, lim) =>
  ligneConseil({
    titre: X.titres[c.code],
    texte: `${phraseConseil(c, lim)} ${X.choisir}`,
    code: c.code,
    toucher: () => expliquer(racine, nav, c, lim)
  });

/**
 * Dans Ma journée : seulement la semaine en cours, et ce qui approche.
 * @param {HTMLElement} racine @param {Pick<import('./etatplan.js').Nav, 'revenir'|'ouvrirSeance'>} nav
 * @returns {HTMLElement[]}
 */
export function lignesConseils(racine, nav) {
  if (!affiche('conseils')) return [];
  const { l0, lim, l } = aDire(),
    c = l.find(y => y.lundi === l0),
    av = ligneAvantDate(nav.revenir);
  // 1.9 (PR11) : une ligne par semaine, jamais deux ; les doigts parlent si rien d'autre n'est à dire
  const dg = c ? null : conseilDoigts();
  return [
    ...(av ? [av] : []),
    ...(dg ? [ligneConseil({ titre: X.titres.doigts, texte: dg.texte, code: 'doigts', toucher: () => detail(nav.revenir) })] : []),
    ...(c ? [ligneDe(racine, nav, c, lim)] : [])
  ];
}

/**
 * Dans Plan › Cycles : chaque conseil avec le lundi de sa semaine (1.16, R77).
 * @param {HTMLElement} racine @param {Pick<import('./etatplan.js').Nav, 'revenir'|'ouvrirSeance'>} nav
 * @returns {Array<{lundi: number, el: HTMLElement}>}
 */
export function conseilsDesSemaines(racine, nav) {
  if (!affiche('conseils')) return [];
  const { lim, l } = aDire();
  return l.map(c => ({ lundi: c.lundi, el: ligneDe(racine, nav, c, lim) }));
}

/**
 * Pourquoi, les séances qui restent pour alléger, et « Garder ma semaine ».
 * @param {HTMLElement} racine @param {Pick<import('./etatplan.js').Nav, 'revenir'|'ouvrirSeance'>} nav
 * @param {ReturnType<typeof H.conseilsSemaines>[number]} c @param {H.Limites} lim
 */
function expliquer(racine, nav, c, lim) {
  const r = mesReglages(),
    seances = mesSeances(),
    restent = PL.prevuesEntre(mesPrevues(), c.lundi, plusJours(c.lundi, 7)).filter(p =>
      ['aujourdhui', 'avenir'].includes(PL.statut(p, seances))
    );
  panneau(X.titres[c.code], fermer => [
    h('p', { style: 'margin:0;line-height:1.5' }, h('b', phraseConseil(c, lim))),
    h('p', { style: 'margin:0;line-height:1.5' }, lim.habitude ? X.habitude(r.habSemaines, lim.habitude) : X.fixe(r.habSemaines)),
    ...(restent.length
      ? [
          h('p.petit', { style: 'margin:0' }, X.allegerAide),
          h(
            'div.lignes.lignes-plates',
            { 'data-nom': 'a-alleger' },
            ...restent.map(p =>
              h(
                'button.ligne',
                {
                  on: {
                    click: () => {
                      fermer();
                      ecrans.fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance);
                    }
                  }
                },
                lettreAct(String(lire(p, 'activite', 'bloc'))),
                h('span.lib', titrePrevue(p), h('span.petit', date(Number(lire(p, 'jour', 0)), { weekday: 'long', day: 'numeric' }))),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            )
          )
        ]
      : []),
    h('p.petit', { style: 'margin:0;line-height:1.45' }, X.aide),
    h(
      'button.btn.principal',
      {
        'data-nom': 'garder-semaine',
        on: {
          click: async () => {
            fermer();
            await ajouter('reco', {
              date: Date.now(),
              code: CODE,
              cle: String(c.lundi),
              titre: X.titres[c.code],
              raison: phraseConseil(c, lim),
              choix: 'repoussee',
              gravite: 1,
              rouverte: false
            });
            nav.revenir();
            message(X.garde);
          }
        }
      },
      X.garder
    ),
    h(
      'div.rangee.deux',
      h(
        'button.btn',
        {
          'data-nom': 'regler-conseils',
          on: {
            click: () => {
              fermer();
              reglerConseils(nav.revenir);
            }
          }
        },
        X.regler
      ),
      h(
        'button.btn',
        {
          'data-nom': 'eteindre-conseils',
          on: {
            click: async () => {
              fermer();
              await changerAffiche({ conseils: false });
              nav.revenir();
              message(X.eteint);
            }
          }
        },
        X.eteindre
      )
    )
  ]);
}

/** @param {() => void} apres */
export const reglerConseils = apres =>
  panneauReglages(X.regler, X.reglerAide, ['habSemaines', 'habPct', 'habPlus', 'habSuite', 'fixeSemaine', 'fixeSuite'], apres);

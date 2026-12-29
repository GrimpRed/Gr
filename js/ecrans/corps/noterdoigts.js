// Noter des suspensions.

import { duree, hm } from '../../noyau/calculs.js';
import * as N from '../../noyau/doigts.js';
import { lire } from '../../noyau/modele.js';
import { suitesEnCours } from '../../noyau/surveiller.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message } from '../commun/dom.js';
import { mesDouleurs, mesSuspensions } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { ecrans } from '../registre.js';
import { panneauDouleur } from '../seance/douleur.js';
import { preparerIntervalles } from '../seance/intervalles.js';
import { phraseSuspension } from './doigtscommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/doigts.js').Reglage} Reglage */

const D = T.doigts;

/** Une valeur avec son unité. @param {keyof Reglage} k @param {number} v */
const dire = (k, v) => (k === 'prise' ? D.mm(v) : k === 'duree' ? D.s(v) : k === 'poids' ? D.kg(v) : String(v));

/**
 * Noter des suspensions, ou les corriger (Doi1).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {{seance?: Element, existante?: Element}} [o]
 */
export function ecranNoterDoigts(racine, retour, o = {}) {
  const avant = o.existante ?? N.derniere(mesSuspensions()),
    v = avant ? N.reglageDe(avant) : { ...N.DEPART },
    s = o.seance,
    enCours = s && !lire(s, 'fin', 0);
  const heure = () => (o.existante ? Number(lire(o.existante, 'heure', 0)) : s && !enCours ? Number(lire(s, 'fin', 0)) : Date.now());
  let mal = false;
  const zone = h('div.contenu');
  const pas = (/** @type {keyof Reglage} */ k) => (k === 'series' || k === 'duree' || k === 'poids' ? 1 : v.prise <= 20 ? 1 : 5);
  /** @param {keyof Reglage} k */
  const reglage = k => {
    const [lib, aide] = D[k],
      b = N.BORNES[k];
    const bouger = (/** @type {number} */ n) => {
      v[k] = N.borner(k, v[k] + n * pas(k));
      dessiner();
    };
    return h(
      'div.ligne-pas',
      h('span.lib', h('b', lib), aide && h('span.petit', aide)),
      h('button.pas', { 'aria-label': D.moins(lib), disabled: v[k] <= b[0], on: { click: () => bouger(-1) } }, '−'),
      h(
        'button.val-pas',
        {
          'aria-label': D.changer(lib, dire(k, v[k])),
          on: {
            click: () =>
              roue(lib, [{ valeurs: nombres(b[0], b[1], 1, n => dire(k, n)), choix: v[k] }], ([n]) => {
                v[k] = Number(n);
                dessiner();
              })
          }
        },
        dire(k, v[k])
      ),
      h('button.pas', { 'aria-label': D.plus(lib), disabled: v[k] >= b[1], on: { click: () => bouger(1) } }, '+')
    );
  };
  const dessiner = () =>
    zone.replaceChildren(
      ...[
        h('div.rappel', { style: 'padding:10px 12px' }, h('span', D.conseil)),
        suitesEnCours(mesDouleurs()).some(x => x.zone === 'doigts') &&
          h('div.rappel', { 'data-nom': 'douleur-doigts', style: 'padding:10px 12px' }, h('b', D.douleurEnCours)),
        h(
          'section.carte',
          { style: 'gap:2px' },
          h('div.ligne-titre-carte', h('b', D.suspensions), h('span.petit', o.existante ? '' : avant ? D.commeAvant : D.regler)),
          .../** @type {const} */ (['prise', 'duree', 'series', 'poids']).map(reglage)
        ),
        !o.existante &&
          h(
            'button.btn.contour',
            {
              'data-nom': 'minuteur-doigts',
              on: {
                click: () => {
                  preparerIntervalles({ travail: v.duree, pause: 120, series: v.series });
                  ecrans.ecranMinuteur(racine, () => {
                    afficherEcran();
                  });
                }
              }
            },
            D.minuteur(v.series, v.duree)
          ),
        h(
          'section.carte',
          { style: 'gap:8px' },
          h('h2', D.mal),
          h(
            'div.segments',
            { role: 'group', 'aria-label': D.mal },
            h(
              'button',
              {
                'aria-pressed': String(!mal),
                on: {
                  click: () => {
                    mal = false;
                    dessiner();
                  }
                }
              },
              D.non
            ),
            h(
              'button',
              {
                'aria-pressed': String(mal),
                on: {
                  click: () =>
                    panneauDouleur(
                      s?.id ?? '',
                      () => {
                        mal = true;
                        dessiner();
                      },
                      enCours || !s ? undefined : heure(),
                      'doigts'
                    )
                }
              },
              D.oui
            )
          ),
          h('span.petit', D.malAide)
        ),
        o.existante &&
          h(
            'button.btn.danger.moyen',
            {
              on: {
                click: async () => {
                  const r = await supprimer([/** @type {Element} */ (o.existante)]);
                  retour();
                  message(D.supprimee, {
                    annuler: async () => {
                      await r();
                      retour();
                    }
                  });
                }
              }
            },
            D.supprimer
          )
      ].filter(x => x instanceof Node)
    );
  const enregistrer = async () => {
    if (o.existante) await changer(coffre.trouver(o.existante.id) ?? o.existante, { ...v });
    else await ajouter('suspension', { seance: s?.id ?? '', heure: heure(), ...v });
    message(D.note);
    retour();
  };
  const afficherEcran = () => {
    dessiner();
    afficher(
      racine,
      h(
        'section.ecran',
        { 'data-ecran': 'doigts-noter' },
        h(
          'header.entete',
          h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
          h('div.titres', h('h1', D.titre), s && enCours && h('span.sous-titre', D.seance(hm(duree(s)))))
        ),
        zone,
        h(
          'div.bas.rangee',
          h('button.btn', { on: { click: retour } }, D.annuler),
          h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer)
        )
      )
    );
  };
  afficherEcran();
}

/**
 * Les suspensions d'une séance, et de quoi en noter (prépa, séance passée).
 * @param {HTMLElement} racine
 * @param {Element} s
 * @param {() => void} retour
 * @param {boolean} [noter]
 */
export function carteDoigts(racine, s, retour, noter = true) {
  const l = mesSuspensions()
    .filter(e => lire(e, 'seance', '') === s.id)
    .sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)));
  if (!l.length && !noter) return null;
  return h(
    'section.carte',
    { 'data-nom': 'suspensions', style: 'gap:4px' },
    h('div.ligne-titre-carte', h('b', D.suspensions), l.length > 0 && h('span.petit', D.total(l.reduce((n, e) => n + N.secondes(e), 0)))),
    h(
      'div.lignes.lignes-plates',
      ...l.map(e =>
        h(
          'button.ligne',
          { on: { click: () => ecranNoterDoigts(racine, retour, { seance: s, existante: e }) } },
          h('span.lib', phraseSuspension(e)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      ),
      noter &&
        h(
          'button.ligne',
          { 'data-nom': 'noter-suspensions', on: { click: () => ecranNoterDoigts(racine, retour, { seance: s }) } },
          h('span.lib', D.noter, h('span.petit', D.noterAide)),
          h('span.val', '+')
        )
    )
  );
}

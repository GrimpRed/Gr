// Reprendre après une pause (Gᴿ 1.6, N30, Q470, toile page 32, W13) : dès 11 jours sans grimper, une carte dans Plan demande
// pourquoi, dit comment reprendre en douceur, et propose d'alléger les séances à venir, une par une. Rien ne change avant
// « Enregistrer ». Les raisons ne sont pas gardées : elles servent au conseil, puis l'app les oublie.
// Des repères à faire relire par un professionnel, pas un avis médical.

import { date, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { etapesDe } from '../../noyau/plan.js';
import { avisSoignant, palier, PALIERS, pauseEnCours, RAISONS, seancesDouces } from '../../noyau/reprise.js';
import { ajouter, changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, P, titrePrevue } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { listeChoix } from '../commun/listechoix.js';
import { affiche, cyclesEnCours, mesPrevues, mesRecos, mesSeances } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { panneauDecaler } from './decaler.js';

/** @typedef {import('../../noyau/reprise.js').Raison} Raison */

const X = T.apresPause;

/** Les raisons dites, tant que l'app tourne et que c'est la même pause. */
const etat = { pause: 0, raisons: /** @type {Raison[]} */ ([]), autre: '' };

const cleDe = (/** @type {number} */ derniere) => String(minuit(derniere));

const noter = (/** @type {{jours: number, derniere: number}} */ p, /** @type {'appliquee'|'repoussee'} */ choix) =>
  ajouter('reco', {
    date: Date.now(),
    code: 'reprise',
    cle: cleDe(p.derniere),
    titre: X.titre,
    raison: T.recos.repriseFait(p.jours),
    choix,
    gravite: 1,
    rouverte: false
  });

/**
 * Ce que l'app conseille pour cette pause, en lignes.
 * @param {{jours: number}} p
 * @param {typeof PALIERS[number]} n
 */
function conseil(p, n) {
  const ligne = (/** @type {string} */ t, /** @type {string} */ s) => h('div.ligne-conseil', h('b', t), h('span', s));
  return [ligne(X.seances, n.moins ? X.plusCourtes(Math.round(n.moins * 100)) : X.courteAide), ligne(X.difficulte, X.crans(n.crans))];
}

/** « Selon la durée » : toutes les pauses. */
export const panneauPaliers = () =>
  panneau(X.selon, () => [
    h('div.tableau-paliers', ...PALIERS.map(n => h('div', h('b', X.paliers[n.cle][0]), h('span', X.paliers[n.cle][1])))),
    h('p.petit', { style: 'margin:0' }, X.ordre),
    h('p.petit', { style: 'margin:0' }, `${X.soignant} ${X.reperes}`)
  ]);

/**
 * La carte dans Plan, ou rien.
 * @param {HTMLElement} racine
 * @param {() => void} revenir
 * @returns {HTMLElement|null}
 */
export function carteReprise(racine, revenir) {
  if (!affiche('recos')) return null;
  const p = pauseEnCours(mesSeances());
  if (
    !p ||
    mesRecos().some(
      r => String(lire(r, 'code', '')) === 'reprise' && lire(r, 'cle', '') === cleDe(p.derniere) && !lire(r, 'rouverte', false)
    )
  )
    return null;
  if (etat.pause !== p.derniere) {
    etat.pause = p.derniere;
    etat.raisons = [];
    etat.autre = '';
  }
  const n = palier(p.jours, etat.raisons);
  return h(
    'section.carte',
    { 'data-nom': 'reprise', style: 'gap:9px' },
    h('h2', X.jours(p.jours)),
    h('span.petit', X.pourquoi),
    listeChoix({
      titre: X.jours(p.jours),
      aria: X.pourquoi,
      vide: X.aucune,
      nom: 'raisons-pause',
      choix: RAISONS.map(k => ({ k, t: k === 'autre' ? X.raisons.autre : X.raisons[k] })),
      choisis: etat.raisons,
      autre: { cle: 'autre', texte: etat.autre, aide: X.autreAide },
      fini: (l, t) => {
        etat.raisons = /** @type {Raison[]} */ (l);
        etat.autre = t;
        revenir();
      }
    }),
    h('b.titre-conseil', n.semaines ? X.en(n.semaines) : X.unique),
    ...conseil(p, n),
    avisSoignant(etat.raisons) && h('div.rappel', { style: 'padding:10px 12px', 'data-nom': 'soignant' }, h('span', X.soignant)),
    h(
      'div.rangee.deux',
      h(
        'button.btn',
        {
          'data-nom': 'pas-maintenant',
          on: {
            click: async () => {
              await noter(p, 'repoussee');
              message(X.repoussee);
              revenir();
            }
          }
        },
        X.pasMaintenant
      ),
      h('button.btn.principal', { 'data-nom': 'voir-reprise', on: { click: () => ecranReprise(racine, revenir) } }, X.voir)
    ),
    h('button.btn-texte', { 'data-nom': 'selon-duree', on: { click: panneauPaliers } }, `${X.selon} ›`)
  );
}

/** « Voir et choisir ». @param {HTMLElement} racine @param {() => void} retour */
export function ecranReprise(racine, retour) {
  const p = pauseEnCours(mesSeances());
  if (!p) {
    retour();
    return;
  }
  const n = palier(p.jours, etat.raisons),
    liste = () => seancesDouces(mesPrevues(), mesSeances(), { ...n, semaines: Math.max(1, n.semaines) }, X.consigne);
  let l = liste();
  if (!n.semaines) l = l.slice(0, 1);
  const non = new Set(),
    cycle = cyclesEnCours()[0],
    zone = h('div.contenu'),
    ici = () => ecranReprise(racine, retour),
    minutes = (/** @type {number} */ m) => (m ? P.environ(m) : T.recos.pasDit);
  const dessiner = () =>
    zone.replaceChildren(
      ...[
        h(
          'section.carte',
          { style: 'gap:9px' },
          h('h2', n.semaines ? X.en(n.semaines) : X.unique),
          ...conseil(p, n),
          h('p.petit', { style: 'margin:0' }, X.ordre)
        ),
        avisSoignant(etat.raisons) && h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.soignant)),
        cycle &&
          h(
            'div.lignes',
            h(
              'button.ligne',
              { 'data-nom': 'decaler-d-abord', on: { click: () => panneauDecaler(cycle.id, ici) } },
              h('span.lib', X.decaler, h('span.petit', X.decalerAide)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          ),
        h(
          'section.carte',
          { style: 'gap:4px', 'data-nom': 'seances-douces' },
          h('h2', X.choisir, l.length ? h('span.petit', String(l.length - non.size)) : null),
          l.length ? h('p.petit', { style: 'margin:0' }, X.choisirAide) : h('p.aide', X.aucuneSeance),
          ...l.map(x => {
            const on = !non.has(x.el.id),
              apres = /** @type {string[]} */ (x.valeurs.etapes ?? null),
              avant = etapesDe(x.el);
            return h(
              'button.ligne.ligne-douce',
              {
                role: 'checkbox',
                'aria-checked': String(on),
                on: {
                  click: () => {
                    if (on) non.add(x.el.id);
                    else non.delete(x.el.id);
                    dessiner();
                  }
                }
              },
              h('span.coche', { class: on ? 'oui' : '', 'aria-hidden': 'true' }, on ? '✓' : ''),
              lettreAct(String(lire(x.el, 'activite', 'bloc'))),
              h(
                'span.lib',
                h('b', titrePrevue(x.el)),
                h(
                  'span.petit',
                  [date(x.jour, { weekday: 'long', day: 'numeric' }), X.deA(minutes(x.duree.avant), minutes(x.duree.apres))].join(' · ')
                ),
                ...(apres
                  ? apres.map((t, i) => (t !== avant[i] && !t.startsWith('«') ? h('span.petit', `${avant[i]} → ${t}`) : null))
                  : x.valeurs.consigne
                    ? [h('span.petit', X.consigne(n.crans))]
                    : [])
              )
            );
          })
        ),
        !l.length &&
          h(
            'button.btn',
            { 'data-nom': 'cycle-reprise', on: { click: () => ecrans.assistant(racine, retour, { modele: 'app-reprise-4' }) } },
            X.construire
          ),
        h('p.petit', { style: 'margin:0' }, X.reperes)
      ].filter(x => x instanceof Node)
    );
  const enregistrer = async () => {
    const choisies = l.filter(x => !non.has(x.el.id));
    const avant = choisies.map(x => ({
      id: x.el.id,
      v: {
        ...Object.fromEntries(
          Object.keys(x.valeurs).map(k => [k, lire(x.el, k, k === 'allegee' ? false : k === 'duree' ? 0 : k === 'consigne' ? '' : [])])
        )
      }
    }));
    await ensemble(async () => {
      for (const x of choisies) await changer(coffre.trouver(x.el.id) ?? x.el, x.valeurs);
      await noter(p, 'appliquee');
    });
    retour();
    message(X.fait(choisies.length), {
      annuler: async () => {
        await ensemble(async () => {
          for (const y of avant) {
            const el = coffre.trouver(y.id);
            if (el) await changer(el, y.v);
          }
          for (const r of mesRecos())
            if (String(lire(r, 'code', '')) === 'reprise' && lire(r, 'cle', '') === cleDe(p.derniere)) await changer(r, { rouverte: true });
        });
        retour();
      }
    });
  };
  dessiner();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'reprise' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', X.titre)),
      zone,
      l.length > 0 &&
        h(
          'div.bas.rangee',
          h('button.btn', { on: { click: retour } }, T.cycle.annuler),
          h('button.btn.principal', { 'data-nom': 'enregistrer-reprise', on: { click: enregistrer } }, T.enregistrer)
        )
    )
  );
}

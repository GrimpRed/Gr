// La fiche d'un coach.

import { etatObjectif } from '../../noyau/cap.js';
import * as K from '../../noyau/coachs.js';
import { jma, JOUR, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { etatCycle, finCycle } from '../../noyau/plan.js';
import { changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { contexte } from '../cap/capcommun.js';
import { nomCycle, sousObjectif } from '../commun/activite.js';
import { afficher, h, message, panneau, picto } from '../commun/dom.js';
import { mesCycles, mesSeances, prevuesDu, touteLaCarriere } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { info, un } from './analyse.js';
import { duAu, etat, lesPeriodes, mesPeriodes, nomDe, nomPeriode, teinteDe } from './coachcommun.js';
import { panneauPeriode } from './periodecoach.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/coachs.js').Periode} Periode */

const C = T.coachs;

const MONTRES = 5;

/**
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {{tous?: boolean}} [vue]
 */
export function ficheCoach(racine, id, retour, vue = {}) {
  const c = coffre.trouver(id);
  if (!c || lire(c, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheCoach(racine, id, retour, vue);
  touteLaCarriere('[data-nom="fiche-coach"]', ici);
  const toutes = lesPeriodes(),
    l = toutes.filter(p => p.coach === id).reverse();
  const cycles = K.programmesDe(mesCycles(), id),
    seances = mesSeances(),
    x = contexte();
  const objectifs = [
    ...new Set(
      mesPeriodes()
        .filter(p => lire(p, 'coach', '') === id)
        .flatMap(p => lire(p, 'objectifs', /** @type {string[]} */ ([])))
    )
  ]
    .map(coffre.trouver)
    .filter(o => o && !lire(o, 'supprime', false));
  const r = K.moyenneRessenti(cycles),
    note = String(lire(c, 'noteCoach', '')),
    depuis = Number(lire(c, 'depuis', 0));
  const enCours = l.find(p => p.enCours),
    tete = enCours ?? l[0];
  const jj = (/** @type {Periode} */ p) => `${jma(p.de)} → ${p.enCours ? C.enCours : jma(p.a - JOUR / 2)}`;
  const montres = vue.tous ? cycles : cycles.slice(0, MONTRES);
  const debutPropose = Math.min(...[...cycles.map(y => Number(lire(y, 'debut', 0))), depuis].filter(Boolean));
  const nouvelle = () => panneauPeriode({ coach: id, debut: l.length || !Number.isFinite(debutPropose) ? 0 : minuit(debutPropose) }, ici);
  const ecrireNote = () =>
    panneau(C.note, fermer => {
      const t = /** @type {HTMLTextAreaElement} */ (
        h('textarea.texte', { rows: 5, maxlength: 2000, placeholder: C.noteAide, 'aria-label': C.note })
      );
      t.value = note;
      return [
        t,
        h('p.petit', { style: 'margin:0' }, C.resteIci),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                await changer(coffre.trouver(id) ?? c, { noteCoach: t.value.trim() });
                fermer();
                ici();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  const renommer = () =>
    panneau(C.renommer, fermer => {
      const t = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'text', maxlength: 60, value: String(lire(c, 'nom', '')), autocomplete: 'off', 'aria-label': C.sonNom })
      );
      return [
        h('label.champ', C.sonNom, t),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                if (!t.value.trim()) return;
                await changer(coffre.trouver(id) ?? c, { nom: t.value.trim() });
                fermer();
                ici();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  const retirer = () =>
    panneau(C.retirer, fermer => [
      h('p', { style: 'margin:0;line-height:1.45' }, C.retirerAide),
      h(
        'div.rangee',
        h('button.btn', { on: { click: fermer } }, T.cycle.annuler),
        h(
          'button.btn.danger',
          {
            on: {
              click: async () => {
                const annuler = await supprimer([c, ...mesPeriodes().filter(p => lire(p, 'coach', '') === id)]);
                etat.choisies = null;
                fermer();
                retour();
                message(C.retire(nomDe(id)), {
                  annuler: async () => {
                    await annuler();
                    retour();
                  }
                });
              }
            }
          },
          C.retirer
        )
      )
    ]);
  const options = () =>
    panneau(nomDe(id), fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                renommer();
              }
            }
          },
          h('span.lib', C.renommer),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                retirer();
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, C.retirer, h('span.petit', C.retirerAide))
        )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'fiche-coach', 'data-ecran': `coach:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', C.coach), h('span.sous-titre', nomDe(id))),
        h('button.icone', { 'aria-label': C.options, 'data-nom': 'options-coach', on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.carte-coach',
          { class: teinteDe(id) },
          h('span.initiale-coach', { 'aria-hidden': 'true' }, nomDe(id).trim().slice(0, 1).toUpperCase()),
          h(
            'span.titres',
            h('b', nomDe(id)),
            h('span', tete ? `${C.cadres[/** @type {'club'} */ (tete.cadre)] ?? ''} · ${duAu(tete)}` : C.aPreciser)
          ),
          enCours && h('span.mot', C.enCours)
        ),
        h(
          'section.carte',
          { 'data-nom': 'periodes' },
          h('h2', C.periodes),
          l.length > 0 &&
            h(
              'div.lignes.lignes-plates',
              ...l.map(p => {
                const q = K.chevauchent(p, toutes)[0];
                return h(
                  'button.ligne',
                  {
                    on: {
                      click: () => {
                        const e = coffre.trouver(p.id);
                        if (e) panneauPeriode({ periode: e }, ici);
                      }
                    }
                  },
                  h(
                    'span.lib',
                    jj(p),
                    h(
                      'span.petit',
                      [C.cadres[/** @type {'club'} */ (p.cadre)], q ? C.memeTemps(nomPeriode(q)) : ''].filter(Boolean).join(' · ')
                    )
                  ),
                  h('span.fleche', { 'aria-hidden': 'true' }, '›')
                );
              })
            ),
          !l.length && h('p.phrase-stat', C.preciserAide(jma(depuis || Date.now()))),
          h('button.btn.tonal', { 'data-nom': 'autre-periode', on: { click: nouvelle } }, l.length ? C.autrePeriode : C.preciser)
        ),
        h(
          'section.carte',
          { 'data-nom': 'objectifs' },
          h('h2', C.objectifs),
          objectifs.length
            ? h(
                'div.lignes.lignes-plates',
                ...objectifs.map(o => {
                  const e = /** @type {Element} */ (o);
                  return h(
                    'button.ligne',
                    { on: { click: () => ecrans.ficheObjectif(racine, e.id, ici) } },
                    h('span.losange', { 'aria-hidden': 'true' }, '◎'),
                    h('span.lib', String(lire(e, 'titre', '')), h('span.petit', `${sousObjectif(e)} · ${T.cap.etats[etatObjectif(e, x)]}`)),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  );
                })
              )
            : h('p.phrase-stat', C.aucunObjectif)
        ),
        h(
          'section.carte',
          { 'data-nom': 'programmes' },
          h('div.ligne-titre-carte', h('b.titre-stat', C.programmes), cycles.length > 0 && h('span.mot', String(cycles.length))),
          cycles.length
            ? h(
                'div.lignes.lignes-plates',
                ...montres.map(y => {
                  const e = etatCycle(y, prevuesDu(y), seances);
                  return h(
                    'button.ligne',
                    { on: { click: () => ecrans.ficheCycle(racine, y.id, ici) } },
                    h(
                      'span.lib',
                      nomCycle(y),
                      h(
                        'span.petit',
                        `${T.stats.dates(jma(Number(lire(y, 'debut', 0))), jma(finCycle(y) - JOUR / 2))} · ${C.seancesSur(e.faites, e.total)}`
                      )
                    ),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  );
                }),
                cycles.length > montres.length &&
                  h(
                    'button.ligne',
                    { on: { click: () => ficheCoach(racine, id, retour, { tous: true }) } },
                    h('span.lib', C.plusAnciens(cycles.length - montres.length)),
                    h('span.val', '▾')
                  )
              )
            : h('p.phrase-stat', C.aucunProgramme)
        ),
        h(
          'section.carte',
          { 'data-nom': 'ressenti' },
          h('div.tete-stat', h('b', C.ressenti), r.n > 0 && h('span.mot', C.surCinq(un(r.tout))), info(C.ressenti, C.ressentiAide)),
          ...(r.n
            ? K.RESSENTIS.map(k =>
                h(
                  'div.ligne-barre.large.mauve',
                  h('span.lib', C.points[k][0]),
                  h('span.barre-obj', h('span', { style: `width:${(r.par[k] / 5) * 100}%` })),
                  h('b', r.par[k] ? un(r.par[k]) : '—')
                )
              )
            : []),
          h('p.phrase-stat', r.n ? C.ressentiMoyenne(r.n) : C.ressentiVide)
        ),
        h(
          'section.carte',
          { 'data-nom': 'note' },
          h(
            'div.ligne-titre-carte',
            h('b.titre-stat', C.note),
            h('button.btn.petit-btn.crayon-fiche', { 'aria-label': C.note, on: { click: ecrireNote } }, picto(ICO.crayon, { taille: 16 }))
          ),
          h('p', { style: 'margin:0;white-space:pre-line;line-height:1.45;font-size:calc(15px*var(--t))' }, note || C.noteVide),
          h('span.petit', C.prive)
        ),
        h('button.btn.principal', { 'data-nom': 'comparer', on: { click: retour } }, C.comparer)
      )
    )
  );
}

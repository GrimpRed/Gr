// Une séance prévue (0.2, toile page 20) : sa fiche, « Une séance seule » (P4), et les gestes
// sur place de la carte du jour (Q254.1) : Déplacer · Modifier · Sauter (raison en puces).

import { hm } from '../../noyau/calculs.js';
import { formatDe } from '../../noyau/competition.js';
import { date } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { partiesDe } from '../../noyau/parties.js';
import { dureeHabituelle, etapesDe, etatCycle, seanceDe, statut } from '../../noyau/plan.js';
import { changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { classeAct, lettreAct, nomCycle, nomPhase, P, rondSource, sourceDe, titrePrevue } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesSeances, nomAct, prevuesDu } from '../commun/mesdonnees.js';
import { noterPrevue } from '../competition/creer.js';
import { boutonFiche } from '../outils/choisirexercice.js';
import { ecrans } from '../registre.js';
import { carteEtapes } from '../seance/programmeseance.js';
import { copier, deplacer, sauter } from './bougerprevue.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const V = T.prevue;

/**
 * Fiche d'une séance prévue : en-tête à la couleur de l'activité, source, consigne, étapes, plan B.
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour @param {(id: string) => void} ouvrirSeance
 */
export function fichePrevue(racine, id, retour, ouvrirSeance) {
  const p = coffre.trouver(id);
  if (!p || lire(p, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => fichePrevue(racine, id, retour, ouvrirSeance);
  const act = String(lire(p, 'activite', 'bloc'));
  const jour = Number(lire(p, 'jour', 0));
  const salle = coffre.trouver(String(lire(p, 'salle', '')));
  const seances = mesSeances();
  const st = statut(p, seances);
  const faite = seanceDe(p, seances);
  const etapes = etapesDe(p);
  const cycle = coffre.trouver(String(lire(p, 'cycle', '')));
  const ec = cycle ? etatCycle(cycle, prevuesDu(cycle), seances, jour) : null;
  const dh = dureeHabituelle(seances, act);
  const duree = Number(lire(p, 'duree', 0));
  const src = sourceDe(p);
  // 1.3 : une compétition à venir a un lieu écrit, un format, une catégorie et l'objectif qu'elle sert (Q385)
  const comp = act === 'competition';
  const objs = comp
    ? lire(p, 'objectifs', /** @type {string[]} */ ([]))
        .map(i => coffre.trouver(i))
        .filter(o => o && !lire(o, 'supprime', false))
        .map(o => /** @type {Element} */ (o))
    : [];
  const noter = async () => {
    const s = await noterPrevue(p);
    ecrans.ecranTours(racine, s.id, () => ecrans.seancePassee(racine, s.id, ici));
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `prevue:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', V.titre),
        h('button.icone', { 'aria-label': V.options, on: { click: () => optionsPrevue(racine, p, ici, retour) } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.entete-act',
          { class: classeAct(act) },
          h(
            'span.ligne-titre',
            lettreAct(act),
            h('b.lib', nomAct(act)),
            h(
              'span.petit',
              [
                [
                  date(jour, { weekday: 'long', day: 'numeric', month: 'short' }),
                  V.moments[/** @type {'matin'} */ (String(lire(p, 'moment', '')))]?.toLowerCase() ?? ''
                ]
                  .filter(Boolean)
                  .join(', '),
                salle ? String(lire(salle, 'nom', '')) : String(lire(p, 'lieu', ''))
              ]
                .filter(Boolean)
                .join(' · ')
            )
          ),
          h('b.titre-act', titrePrevue(p)),
          comp
            ? h('span.petit', [T.competition.formats[formatDe(p)], String(lire(p, 'categorie', ''))].filter(Boolean).join(' · '))
            : h('span.ligne-source', rondSource(p), h('span.petit', src.long)),
          cycle &&
            ec &&
            h(
              'span.petit',
              V.semaineDuCycle(
                nomCycle(cycle),
                Number(lire(p, 'semaine', ec.semaine)) + 1,
                ec.semaines,
                nomPhase(String(/** @type {string[]} */ (lire(cycle, 'phases', []))[Number(lire(p, 'semaine', 0))] ?? ''))
              )
            ),
          Boolean(duree || dh || lire(p, 'effort', 0)) &&
            h(
              'span.petit',
              [
                duree ? P.environ(duree) : dh ? V.dureeHabituelle(hm(dh)) : '',
                lire(p, 'effort', 0) ? V.effortVise(Number(lire(p, 'effort', 0))) : ''
              ]
                .filter(Boolean)
                .join(' · ')
            ),
          st === 'sautee' && h('span.petit', V.sauteeCar(String(lire(p, 'raisonSaut', '')))),
          st === 'passee' && h('span.petit', V.pasFaite),
          st === 'aujourdhui' && h('b', { style: 'font-size:calc(13px*var(--t))' }, V.aujourdhui)
        ),
        lire(p, 'consigne', '') &&
          h(
            'section.carte',
            h('h2', V.consigne),
            h('span', { style: 'font-size:calc(15px*var(--t));line-height:1.45;white-space:pre-line' }, String(lire(p, 'consigne', '')))
          ),
        objs.length > 0 &&
          h(
            'div.lignes',
            ...objs.map(o =>
              h(
                'button.ligne',
                { on: { click: () => ecrans.ficheObjectif(racine, o.id, ici) } },
                h('span.losange', '◎'),
                h('span.lib', String(lire(o, 'titre', '')), h('span.petit', T.competition.sert.toLowerCase())),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            )
          ),
        !comp &&
          (partiesDe(p).length
            ? carteEtapes(p, ici)
            : h(
                'section.carte',
                { style: 'gap:2px' },
                h('h2', V.etapes),
                ...(etapes.length
                  ? etapes.map(e => h('div.etape-coche', h('span.coche', { 'aria-hidden': 'true' }), h('span.lib', e), boutonFiche(e, ici)))
                  : [h('span.petit', V.sansEtape)])
              )),
        lire(p, 'planB', '') &&
          h(
            'section.carte',
            h('h2', V.planB),
            h('span', { style: 'font-size:calc(15px*var(--t));line-height:1.45' }, String(lire(p, 'planB', '')))
          )
      ),
      h(
        'div.bas',
        faite
          ? h(
              'button.btn',
              { on: { click: () => (lire(faite, 'fin', 0) ? ecrans.seancePassee(racine, faite.id, ici) : ouvrirSeance(faite.id)) } },
              V.voirSeance
            )
          : comp && st === 'passee'
            ? h('button.btn.principal', { on: { click: noter } }, T.competition.creer)
            : h(
                'button.btn.principal',
                { on: { click: () => ecrans.demarrerSeance(s => ouvrirSeance(s.id), p) } },
                st === 'aujourdhui' ? V.commencer : V.commencerAutreJour
              )
      )
    )
  );
}

/**
 * Le ⋯ d'une séance prévue.
 * @param {HTMLElement} racine
 * @param {Element} p
 * @param {() => void} ici
 * @param {() => void} retour
 */
function optionsPrevue(racine, p, ici, retour) {
  const st = statut(p, mesSeances());
  panneau(V.options, fermer => [
    h(
      'div.lignes',
      h(
        'button.ligne',
        {
          on: {
            click: () => {
              fermer();
              ecrans.editeurPrevue(racine, ici, { existante: p });
            }
          }
        },
        h('span.lib', P.modifier),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      h(
        'button.ligne',
        {
          on: {
            click: () => {
              fermer();
              deplacer(p, ici);
            }
          }
        },
        h('span.lib', V.deplacer, h('span.petit', V.deplacerAide)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      h(
        'button.ligne',
        {
          on: {
            click: () => {
              fermer();
              copier(p, ici);
            }
          }
        },
        h('span.lib', V.copier, h('span.petit', V.copierAide)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      st !== 'faite' &&
        st !== 'en-cours' &&
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                if (st === 'sautee') {
                  await changer(p, { sautee: false, raisonSaut: '' });
                  ici();
                } else sauter(p, ici);
              }
            }
          },
          h('span.lib', st === 'sautee' ? V.plusSautee : V.sauter),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
      h(
        'button.ligne',
        {
          on: {
            click: async () => {
              fermer();
              const r = await supprimer([p]);
              retour();
              message(V.supprimee, {
                annuler: async () => {
                  await r();
                  retour();
                }
              });
            }
          }
        },
        h('span.lib', { style: 'color:var(--echec-texte)' }, V.supprimer)
      )
    )
  ]);
}

// La fiche d'une compétition.

import { phraseTour } from '../../mots/tours.js';
import { hm } from '../../noyau/calculs.js';
import * as K from '../../noyau/competition.js';
import { date, heureCourte } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { avecSeance } from '../../noyau/retirer.js';
import { supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { basculerMoment, estRetire } from '../carnet/moments.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { zoneCote } from '../corps/jourcommun.js';
import { ecrans } from '../registre.js';
import { panneauDouleur } from '../seance/douleur.js';
import { cleVue, ligneClassement, nomCompetition } from './compcommun.js';
import { panneauCompetition } from './creer.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/competition.js').Tour} Tour */
/** @typedef {import('../../noyau/competition.js').CleTour} CleTour */

const X = T.competition;
const S = T.seance;

/**
 * Une compétition passée : tout se relit et se modifie.
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 */
export function ficheCompetition(racine, id, retour) {
  const s = coffre.trouver(id);
  if (!s || lire(s, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheCompetition(racine, id, retour);
  const f = K.formatDe(s),
    tours = K.toursDe(s).filter(K.tourRempli);
  const douleurs = coffre.liste('douleur').filter(d => lire(d, 'seance') === id);
  const objs = lire(s, 'objectifs', /** @type {string[]} */ ([]))
    .map(i => coffre.trouver(i))
    .filter(o => o && !lire(o, 'supprime', false))
    .map(o => /** @type {Element} */ (o));
  const modifierTours = (/** @type {CleTour} */ c) => {
    sessionStorage.setItem(cleVue(id), c);
    ecrans.ecranTours(racine, id, ici);
  };
  const cleM = `competition:${id}`;
  const menu = () =>
    panneau(X.laCompetition, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneauCompetition('infos', { existante: coffre.trouver(id) ?? s }, ici);
              }
            }
          },
          h('span.lib', X.infos),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                ecrans.ecranTours(racine, id, ici);
              }
            }
          },
          h('span.lib', X.modifierTours),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            role: 'switch',
            'aria-checked': String(!estRetire(cleM)),
            on: {
              click: async () => {
                fermer();
                await basculerMoment(cleM);
                ici();
              }
            }
          },
          h('span.lib', T.memoire.momentFort, h('span.petit', T.memoire.momentFortAide)),
          h('span.val', estRetire(cleM) ? '☆' : '★')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                const r = await supprimer(avecSeance(coffre.trouver(id) ?? s, [], coffre.liste('douleur')));
                retour();
                message(X.supprimee, {
                  annuler: async () => {
                    await r();
                    retour();
                  }
                });
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, X.supprimer)
        )
      )
    ]);
  /** @param {Tour} t */
  const carteTour = t =>
    h(
      'button.carte.carte-sujet',
      { 'data-nom': `tour-${t.cle}`, on: { click: () => modifierTours(t.cle) } },
      h(
        'span.ligne-titre-carte',
        h('b', X.tours[t.cle]),
        h('span.petit', t.debut && t.fin ? X.tourDe(heureCourte(t.debut), heureCourte(t.fin)) : ''),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      phraseTour(t, f) &&
        h('span', { style: 'white-space:pre-line;font-size:calc(15px*var(--t));line-height:1.45' }, phraseTour(t, f, K.baremeDe(s))),
      f === 'bloc' &&
        h(
          'span.pastilles-comp',
          ...t.lignes.map((l, i) => {
            const c = K.compteLigne(l);
            return h(
              'span.etat-comp',
              { class: c.top ? 'top' : c.zone ? 'zone' : '', 'aria-label': X.ligneBloc(i + 1, c.essais, c.zone, c.top) },
              `${i + 1}${c.essais ? ` · ${c.top || c.essais}` : ''}`
            );
          })
        )
    );
  const debut = Number(lire(s, 'debut', 0)),
    duree = K.dureeTours(s);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `competition:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', X.titre),
        h('button.icone', { 'aria-label': X.laCompetition, on: { click: menu } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.entete-act.competition',
          h(
            'span.petit',
            [date(debut, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), String(lire(s, 'lieu', ''))]
              .filter(Boolean)
              .join(' · ')
          ),
          h('b.titre-act', nomCompetition(s)),
          h(
            'span.petit',
            [
              X.formats[f],
              String(lire(s, 'categorie', '')),
              duree ? hm(duree) : '',
              lire(s, 'effort', 0) ? T.journal.effortSur10(Number(lire(s, 'effort', 0))) : '',
              estRetire(cleM) ? '' : `★ ${T.carnet.momentFort}`
            ]
              .filter(Boolean)
              .join(' · ')
          )
        ),
        lire(s, 'finAuto', false) && h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.finAuto)),
        ligneClassement(id),
        ...tours.map(carteTour),
        h(
          'button.btn.tonal',
          { 'data-nom': 'modifier-tours', on: { click: () => ecrans.ecranTours(racine, id, ici) } },
          tours.length ? X.modifierTours : X.creer
        ),
        objs.length > 0 &&
          h(
            'div.lignes',
            ...objs.map(o =>
              h(
                'button.ligne',
                { on: { click: () => ecrans.ficheObjectif(racine, o.id, ici) } },
                h('span.losange', '◎'),
                h('span.lib', String(lire(o, 'titre', '')), h('span.petit', X.sert.toLowerCase())),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            )
          ),
        h(
          'section.carte',
          { style: 'gap:4px' },
          h(
            'div.ligne-titre-carte',
            h('b', douleurs.length ? S.douleur : T.journal.aucuneDouleur),
            h(
              'button.btn.ajout.petit-btn',
              { 'aria-label': T.journal.plusDouleur, on: { click: () => panneauDouleur(id, ici, Number(lire(s, 'fin', 0)) || debut) } },
              '+'
            )
          ),
          ...douleurs.map(d => h('span', { style: 'font-size:calc(15px*var(--t))' }, `${zoneCote(d)} : ${lire(d, 'intensite', 0)}/10`))
        ),
        h(
          'button.carte-lien',
          { 'data-nom': 'vers-bilan', on: { click: () => ecrans.ecranBilan(racine, id, ici) } },
          h(
            'span.corps',
            { style: 'gap:4px' },
            h('b', X.bilan),
            lire(s, 'appris', '') &&
              h('span', { style: 'font-size:calc(15px*var(--t))' }, h('span.petit', `${X.ressenti} : `), String(lire(s, 'appris', ''))),
            lire(s, 'prochaineFois', '') &&
              h(
                'span',
                { style: 'font-size:calc(15px*var(--t))' },
                h('span.petit', T.journal.prochaine),
                String(lire(s, 'prochaineFois', ''))
              ),
            !lire(s, 'bilanFait', false) && h('span.petit', { style: 'font-weight:700;color:var(--action-texte)' }, T.journal.aCompleter)
          ),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    )
  );
}

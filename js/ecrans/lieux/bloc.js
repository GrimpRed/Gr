// La fiche d'un bloc ou d'une voie de salle, et ses essais.

import { premiereReussite } from '../../noyau/calculs.js';
import { date, heureCourte } from '../../noyau/dates.js';
import { INCLINAISONS, teinte } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { angleDe } from '../../noyau/pan.js';
import { hautDe, totalDe } from '../../noyau/projet.js';
import { ajouter, changer, monCarnet, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { nomDuBloc, tuile } from '../commun/tuile.js';
import { panneauResultat } from '../seance/passage.js';
import { panneauBloc } from './editeurbloc.js';
import { carteCourbe, carteMethode, lignePhrase, lignesJours, phraseHaut, rangeeMouvements } from './projet.js';
import { echelleDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */

const S = T.salles;

/** Un essai en salle : son heure, ce qu'on en a dit. @param {Element} p @param {() => void} f */
function ligneEssaiSalle(p, f) {
  const r = String(lire(p, 'resultat', '')),
    b = coffre.trouver(String(lire(p, 'bloc', '')));
  const note =
    r === 'echec'
      ? (T.bilan.causes[/** @type {keyof typeof T.bilan.causes} */ (lire(p, 'cause', ''))] ?? '')
      : (T.seance.ressentis[/** @type {keyof typeof T.seance.ressentis} */ (lire(p, 'ressenti', ''))] ?? '');
  const sous = [angleDe(p) === null ? '' : T.pan.degres(Number(angleDe(p))), note, b ? phraseHaut(hautDe(p), b) : '']
    .filter(Boolean)
    .join(' · ');
  return h(
    'button.ligne',
    { on: { click: f } },
    h(
      'span.lib',
      heureCourte(Number(lire(p, 'heure', 0))),
      sous && h('span.petit', sous),
      lire(p, 'phrase', '') && h('span.phrase-essai', String(lire(p, 'phrase', '')))
    ),
    h('span.marque-ligne', { class: r === 'ok' ? 'ok' : r === 'echec' ? 'echec' : 'sec' }, r === 'ok' ? '✓' : r === 'sec' ? 's' : '✗')
  );
}

/**
 * Préciser un essai en salle : jusqu'où, et une phrase (1.9).
 * @param {Element} p
 * @param {Element} bloc
 * @param {() => void} apres
 */
export function panneauEssaiSalle(p, bloc, apres) {
  panneau(nomDuBloc(bloc), fermer => [
    totalDe(bloc) > 0 &&
      lire(p, 'resultat') !== 'ok' &&
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px' },
        h('span.etiquette', T.projet.jusquOu),
        rangeeMouvements(bloc, Number(lire(p, 'pointHaut', 0)) || 0, async k => {
          await changer(coffre.trouver(p.id) ?? p, { pointHaut: Number(lire(p, 'pointHaut', 0)) === k ? 0 : k });
          fermer();
          apres();
        })
      ),
    h(
      'div.lignes',
      lignePhrase(p, () => {
        fermer();
        apres();
      })
    ),
    h(
      'button.btn.danger.moyen',
      {
        on: {
          click: async () => {
            const r = await supprimer([p]);
            fermer();
            apres();
            message(T.journal.passageSupprime, {
              annuler: async () => {
                await r();
                apres();
              }
            });
          }
        }
      },
      T.journal.supprimerPassage
    )
  ]);
}

/**
 * Fiche d'un bloc.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function ficheBloc(racine, id, retour) {
  const bloc = coffre.trouver(id);
  if (!bloc) {
    retour();
    return;
  }
  const salle = /** @type {Element} */ (coffre.trouver(String(lire(bloc, 'salle'))));
  const d = /** @type {Discipline} */ (lire(bloc, 'discipline', 'bloc'));
  const sect = coffre.trouver(String(lire(bloc, 'secteur', '')));
  const archive = lire(bloc, 'archive', false);
  const monte = date(Number(lire(bloc, 'monte', 0)), { day: 'numeric', month: 'long' });
  const ici = () => ficheBloc(racine, id, retour);
  const essais = coffre
    .liste('passage')
    .filter(p => lire(p, 'bloc') === id && p.carnet === monCarnet())
    .sort((a, b) => Number(lire(b, 'heure', 0)) - Number(lire(a, 'heure', 0)));
  // Q154 : flash, à vue ou après n essais, calculé à partir des passages
  const pr = premiereReussite(essais);
  const resumeEssais = pr
    ? `${S.resumeEssais(essais.length, '')} · ${T.seance.styleReussite(pr.style, pr.essais, date(pr.heure, { day: 'numeric', month: 'short' }))}`
    : S.resumeEssais(essais.length, '');
  const projet = coffre.liste('projet').find(p => p.carnet === monCarnet() && lire(p, 'bloc') === id);
  const projetActif = projet ? Boolean(lire(projet, 'actif', false)) : false;
  const basculerProjet = async () => {
    if (projet) await changer(projet, { actif: !projetActif });
    else await ajouter('projet', { bloc: id, actif: true });
    ici();
  };
  // Q157 : ★ à essayer (gardé avec le projet, propre au carnet)
  const etoile = projet ? Boolean(lire(projet, 'etoile', false)) : false;
  const basculerEtoile = async () => {
    if (projet) await changer(projet, { etoile: !etoile });
    else await ajouter('projet', { bloc: id, actif: false, etoile: true });
    ici();
  };
  const grande = tuile(bloc, echelleDe(salle, d), { taille: 'grande' });
  grande.style.width = '80px';
  grande.style.flex = 'none';
  grande.setAttribute('tabindex', '-1');
  const c = teinte(String(lire(bloc, 'couleur', 'blanc')), String(lire(bloc, 'nuance', '')));
  // Q105 : en-tête à la couleur de la prise ; ⋯ = Modifier · Démonter
  const options = () =>
    panneau(nomDuBloc(bloc), fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneauBloc({ salle, discipline: d, bloc }, ici);
              }
            }
          },
          h('span.lib', S.modifier),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                await changer(bloc, { archive: !archive });
                message(archive ? S.remis : S.archive);
                retour();
              }
            }
          },
          h('span.lib', archive ? S.remettre : S.demonter, h('span.petit', S.historiqueGardeCourt)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    ]);
  const incl = String(lire(bloc, 'inclinaison', ''));
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `bloc:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', nomDuBloc(bloc)),
        h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.entete-prise',
          { style: `background:${c.fond};color:${c.encre}` },
          grande,
          h(
            'div',
            { style: 'flex:1;display:flex;flex-direction:column;gap:3px' },
            h('b', { style: 'font-size:calc(18px*var(--t))' }, String(lire(bloc, 'nom', '')) || nomDuBloc(bloc)),
            h(
              'span',
              { style: 'font-size:calc(13px*var(--t))' },
              [
                incl ? (INCLINAISONS[/** @type {keyof typeof INCLINAISONS} */ (incl)]?.nom ?? '') : '',
                sect ? String(lire(sect, 'nom', '')) : '',
                lire(bloc, 'couloir', '') ? `couloir ${lire(bloc, 'couloir', '')}` : ''
              ]
                .filter(Boolean)
                .join(' · ')
            ),
            h('span', { style: 'font-size:calc(13px*var(--t));opacity:.9' }, [String(lire(salle, 'nom', '')), S.monteLe(monte)].join(' · '))
          )
        ),
        archive && h('p.aide', S.estDemonte),
        carteMethode(id, ici),
        h(
          'button.carte-lien',
          { role: 'switch', 'aria-checked': String(projetActif), on: { click: basculerProjet } },
          h('span.corps', { style: 'gap:2px' }, h('b', S.projet), h('span.petit', S.projetAide)),
          h('span.interrupteur', { 'aria-hidden': 'true', 'aria-checked': String(projetActif) })
        ),
        h(
          'button.carte-lien',
          { role: 'switch', 'aria-checked': String(etoile), on: { click: basculerEtoile } },
          h('span.corps', { style: 'gap:2px' }, h('b', S.aEssayer), h('span.petit', S.aEssayerAide)),
          h('span.interrupteur', { 'aria-hidden': 'true', 'aria-checked': String(etoile) })
        ),
        h(
          'section.carte.liste-essais',
          h(
            'div.ligne-titre-carte',
            h('b', S.mesEssais),
            // Q149 : un passage hors séance, depuis la fiche du bloc
            h(
              'button.btn.ajout.petit-btn',
              { 'aria-label': T.passage.plus, on: { click: () => panneauResultat({ bloc, salle, discipline: d }, ici) } },
              '+'
            )
          ),
          essais.length > 0 && h('span.petit', resumeEssais),
          ...(essais.length
            ? lignesJours(bloc, essais, (p, fermer) =>
                ligneEssaiSalle(p, () => {
                  fermer();
                  panneauEssaiSalle(p, bloc, ici);
                })
              )
            : [h('span.petit', S.aucunEssai)])
        ),
        carteCourbe(bloc, essais)
      )
    )
  );
}

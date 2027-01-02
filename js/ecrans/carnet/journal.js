// Séance passée (8/12/2026, reprise dans Gᴿ) : relire et modifier tout, sans
// limite ; « + Séance passée » (seule la date compte) ; passage oublié.
// Le fil du Carnet (carnet.js) ouvre ces écrans.

import { detailsSeance } from '../../mots/activites.js';
import { resume } from '../../noyau/calculs.js';
import { date, heureCourte } from '../../noyau/dates.js';
import { COMMUNE, priseConfondue } from '../../noyau/echelles.js';
import { lignesDe } from '../../noyau/engros.js';
import { FORME } from '../../noyau/forme.js';
import { lire } from '../../noyau/modele.js';
import { avecSeance } from '../../noyau/retirer.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { classeAct, lettreAct } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { activiteDe, affiche, nomAct } from '../commun/mesdonnees.js';
import { couleurDe, court, nomDuBloc, tuile } from '../commun/tuile.js';
import { cleDuJour, formeDu, panneauForme, zoneCote } from '../corps/jourcommun.js';
import { carteDoigts } from '../corps/noterdoigts.js';
import { peutEtreNouveau } from '../seance/nouveau.js';
import { carteResultats } from '../data/resultatstests.js';
import { choisirLigne } from '../lieux/choisirligne.js';
import { ligneEssai, panneauEssai } from '../lieux/essai.js';
import { phrasesJournee } from '../lieux/journeefalaise.js';
import { blocsDe, echelleDe } from '../lieux/sallecommun.js';
import { ecrans } from '../registre.js';
import { assurageDe } from '../seance/assurage.js';
import { panneauDouleur } from '../seance/douleur.js';
import { panneauEnGros } from '../seance/engros.js';
import { carteForce } from '../seance/force.js';
import { pageEssai } from '../seance/pageessai.js';
import { EFFORT, encreEffort } from '../seance/piecesbilan.js';
import { resultatsPour } from '../seance/passage.js';
import { passagesDe } from '../seance/passages.js';
import { cartePrevuFait } from '../seance/programmeseance.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const J = T.journal;

/**
 * Séance passée : relire et modifier.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {{ajout?: boolean}} [o]
 */
export function seancePassee(racine, id, retour, o = {}) {
  const s = coffre.trouver(id);
  if (!s) {
    retour();
    return;
  }
  if (String(lire(s, 'activite', '')) === 'competition') {
    ecrans.ficheCompetition(racine, id, retour);
    return;
  } // 1.3
  const ici = () => seancePassee(racine, id, retour);
  const falaise = Boolean(lire(s, 'falaise', false));
  // 1.2 : « à vue » et « premier essai » regardent toutes les années
  if (falaise && !coffre.estToutOuvert())
    coffre.toutOuvrir().then(() => {
      if (document.querySelector(`[data-ecran="seance:${id}"]`)) ici();
    });
  const act = String(lire(s, 'activite', 'bloc'));
  const salle = coffre.trouver(String(lire(s, 'salle', '')));
  const ps = passagesDe(id);
  const douleurs = coffre.liste('douleur').filter(d => lire(d, 'seance') === id);
  const r = resume(s, ps, coffre.trouver);
  const gros = lignesDe(ps, [...COMMUNE[act === 'voie' ? 'voie' : 'bloc']]);

  const passageOublie = () => {
    if (!salle) return;
    if (falaise) {
      choisirLigne(salle.id, act === 'bloc' ? 'bloc' : 'voie', l => panneauEssai(l, { seance: s }, ici));
      return;
    }
    const d = /** @type {any} */ (act);
    const ech = echelleDe(salle, d);
    const blocs = blocsDe(salle.id).filter(b => lire(b, 'discipline', 'bloc') === act && !lire(b, 'archive', false));
    panneau(J.passageOublie, fermer => [
      h(
        'div.grille',
        ...blocs.map(b =>
          tuile(b, ech, {
            onclick: () => {
              fermer();
              resultat(b);
            }
          })
        )
      )
    ]);
  };
  /** @param {Element} b */
  const resultat = b =>
    panneau(nomDuBloc(b), fermer => [
      h(
        'div.rangee',
        { style: 'flex-wrap:nowrap' },
        ...resultatsPour(act).map(([k, sym, lib]) =>
          h(
            'button.btn.resultat',
            {
              class: k === 'ok' ? 'ok' : k === 'echec' ? 'echec' : '',
              'aria-label': lib,
              on: {
                click: async () => {
                  const quand = Number(lire(s, 'fin', 0)) || Number(lire(s, 'debut', 0));
                  await ajouter('passage', {
                    seance: id,
                    bloc: b.id,
                    resultat: k,
                    heure: quand,
                    discipline: act,
                    salle: salle?.id ?? '',
                    ...(act === 'voie' ? { assurage: String(lire(s, 'assurage', '')) || assurageDe(salle?.id ?? '', false, id) } : {})
                  });
                  fermer();
                  ici();
                }
              }
            },
            sym
          )
        )
      )
    ]);

  const options = () =>
    panneau(J.options, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                ecrans.ecranBilan(racine, id, ici);
              }
            }
          },
          h('span.lib', J.modifierSeance, h('span.petit', J.modifierSeanceAide)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            role: 'switch',
            'aria-checked': String(Boolean(lire(s, 'etoile', false))),
            on: {
              click: async () => {
                await changer(s, { etoile: !lire(s, 'etoile', false) });
                fermer();
                ici();
              }
            }
          },
          h('span.lib', J.momentFort, h('span.petit', J.momentFortAide)),
          h('span.val', lire(s, 'etoile', false) ? '★' : '☆')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneau(J.supprimerSeance, f2 => [
                  h('p', { style: 'margin:0' }, J.supprimerSeanceAide),
                  h(
                    'button.btn.danger',
                    {
                      on: {
                        click: async () => {
                          const r = await supprimer(avecSeance(s, ps, douleurs, coffre.liste('mesure'), coffre.liste('suspension')));
                          f2();
                          retour();
                          message(J.seanceSupprimee, {
                            annuler: async () => {
                              await r();
                              retour();
                            }
                          });
                        }
                      }
                    },
                    J.supprimerOui
                  )
                ]);
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, J.supprimerSeance)
        )
      )
    ]);

  const grimpe = act === 'bloc' || act === 'voie';
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `seance:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', J.seance),
        h('button.icone', { 'aria-label': J.options, on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        // Q61 : en-tête à la couleur de l'activité
        h(
          'section.entete-act',
          { class: classeAct(act) },
          h('span.ligne-titre', lettreAct(act), h('b.lib', `${nomAct(act)}${falaise ? ` · ${T.falaise.falaise.toLowerCase()}` : ''}`)),
          h(
            'span.petit',
            [
              date(Number(lire(s, 'debut', 0)), { weekday: 'short', day: 'numeric', month: 'short' }),
              `${heureCourte(Number(lire(s, 'debut', 0)))} – ${heureCourte(Number(lire(s, 'fin', 0)))}`,
              salle ? String(lire(salle, 'nom', '')) : ''
            ]
              .filter(Boolean)
              .join(' · ')
          ),
          h(
            'span.petit',
            [
              T.dureeTexte(Math.floor(r.duree / 60_000)),
              grimpe && r.passages ? T.bilan.reussiSur(r.ok, r.passages) : '',
              grimpe && r.meilleure ? T.bilan.meilleureA(r.meilleure.eq) : '',
              ...detailsSeance(s, activiteDe(act)),
              lire(s, 'etoile', false) ? `★ ${J.momentFort}` : ''
            ]
              .filter(Boolean)
              .join(' · ')
          )
        ),
        act === 'tests' && carteResultats(id),
        carteCommentCetait(s, douleurs, ici, () => ecrans.ecranBilan(racine, id, ici)),
        // En bref
        (act === 'maison' || coffre.liste('suspension').some(e => lire(e, 'seance', '') === id)) &&
          carteDoigts(racine, s, ici, affiche('doigts')),
        cartePrevuFait(s),
        carteForce(s, ici),
        falaise &&
          phrasesJournee(s).length > 0 &&
          h(
            'section.carte',
            { style: 'gap:4px' },
            h('h2', T.falaise.journee),
            ...phrasesJournee(s).map(x => h('span', { style: 'font-size:calc(15px*var(--t))' }, x))
          ),
        // Q62 : « + » à droite du titre
        grimpe &&
          h(
            'section.carte.liste-essais',
            h(
              'div.ligne-titre-carte',
              h('b', r.passages ? `${J.passages} · ${T.plan.surN(r.ok, r.passages)}` : J.passages),
              h('button.btn.ajout.petit-btn', { 'data-nom': 'en-gros', on: { click: () => panneauEnGros(s, ici) } }, T.enGros.titre),
              salle && h('button.btn.ajout.petit-btn', { 'aria-label': J.plusPassage, on: { click: passageOublie } }, '+')
            ),
            // Q31 : le plus récent en haut
            ...(ps.some(p => !lire(p, 'enGros', false))
              ? [...ps]
                  .filter(p => !lire(p, 'enGros', false))
                  .reverse()
                  .map(p => {
                    const b = coffre.trouver(String(lire(p, 'bloc', '')));
                    if (b?.type === 'ligne') return ligneEssai(p, b, nomDuBloc(b), () => panneauEssai(b, { passage: p }, ici));
                    const c = couleurDe(b);
                    const res = String(lire(p, 'resultat', ''));
                    return h(
                      'button.ligne',
                      { on: { click: () => pageEssai(p.id, ici) } },
                      h(
                        'span.mini',
                        { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` },
                        court(String(b ? lire(b, 'niveau', '') : lire(p, 'cote', '')))
                      ),
                      h(
                        'span',
                        { style: 'flex:1;font-weight:600' },
                        b ? nomDuBloc(b) : T.seance.sansBloc(String(lire(p, 'cote', ''))),
                        peutEtreNouveau(p) && lire(p, 'nouveau', false) && ` · ${T.seance.nouveauMot}`
                      ),
                      h('span.petit', heureCourte(Number(lire(p, 'heure', 0)))),
                      h(
                        'span.marque-ligne',
                        { class: res === 'ok' ? 'ok' : res === 'echec' ? 'echec' : 'sec' },
                        res === 'ok' ? '✓' : res === 'sec' ? 's' : '✗'
                      ),
                      h('span.fleche', { 'aria-hidden': 'true' }, '›')
                    );
                  })
              : gros.length
                ? []
                : [h('span.petit', J.aucunPassage)]),
            gros.length > 0 &&
              h(
                'button.ligne',
                { 'data-nom': 'resume-gros', on: { click: () => panneauEnGros(s, ici) } },
                h('span.lib', T.enGros.titre, h('span.petit', gros.map(l => `${l.cote} : ${l.ok}/${l.essais}`).join(' · '))),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
          )
      )
    )
  );
  if (o.ajout) passageOublie();
}

/**
 * « Comment c'était » (1.16, N37) : effort, forme et douleur à leur couleur, ce que j'ai appris, la prochaine fois. Chaque case se
 * touche pour changer.
 * @param {Element} s @param {Element[]} douleurs @param {() => void} ici @param {() => void} bilan
 */
function carteCommentCetait(s, douleurs, ici, bilan) {
  const B = T.bilan,
    effort = Number(lire(s, 'effort', 0)),
    debut = Number(lire(s, 'debut', 0)),
    cle = cleDuJour(debut),
    f = formeDu(cle),
    mal = Math.max(0, ...douleurs.map(d => Number(lire(d, 'intensite', 0))));
  const une = (
    /** @type {string} */ nom,
    /** @type {string} */ titre,
    /** @type {string} */ val,
    /** @type {Record<string, string>} */ a,
    /** @type {() => void} */ toucher
  ) => h('button.case-corps', { 'data-nom': nom, ...a, on: { click: toucher } }, h('span', titre), h('b', val));
  const mot = (/** @type {string} */ nom, /** @type {string} */ titre, /** @type {string} */ t) =>
    t && h('div.apercu-regle', { 'data-nom': nom }, h('b', titre), h('span.texte-libre', t));
  return h(
    'section.carte',
    { 'data-nom': 'comment-cetait' },
    h('h2', B.commentCetait),
    h(
      'div.trois-cases',
      une(
        'fiche-effort',
        B.effortMot,
        effort ? J.surDixLong(effort) : '+',
        effort ? { style: `background:${EFFORT[effort - 1]};color:${encreEffort(effort)}` } : {},
        bilan
      ),
      une(
        'fiche-forme',
        T.jour.forme,
        f ? T.jour.formes[/** @type {'1'} */ (String(f))] : '+',
        f ? { class: 'pleine', style: `background:${FORME[f - 1].fond}` } : {},
        () => panneauForme(cle, ici)
      ),
      une(
        'fiche-douleur',
        T.jour.douleur,
        douleurs.length ? T.jour.surDix(mal) : String(lire(s, 'douleurDepart', '')) === 'aucune' ? T.jour.aucuneMaj : '+',
        douleurs.length ? { class: 'mal' } : {},
        () => panneauDouleur(s.id, ici, Number(lire(s, 'fin', 0)) || debut)
      )
    ),
    douleurs.length > 0 && h('span', douleurs.map(d => `${zoneCote(d)} : ${T.jour.surDix(Number(lire(d, 'intensite', 0)))}`).join(' · ')),
    mot('fiche-appris', B.appris, String(lire(s, 'appris', ''))),
    mot('fiche-prochaine', B.prochaineFois, String(lire(s, 'prochaineFois', ''))),
    h('button.btn', { 'data-nom': 'modifier-bilan', on: { click: bilan } }, lire(s, 'bilanFait', false) ? B.modifier : B.ecrire)
  );
}

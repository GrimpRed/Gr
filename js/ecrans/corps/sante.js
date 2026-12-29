// Santé, État et « À surveiller » (Gᴿ 1.1, D15, Q241, Q269, D13, toile page 24, Moi1 et Moi3).
// Des repères et des phrases, jamais un diagnostic. Tout est donnée de santé (D3) : chiffré, jamais partagé
// sans l'accord de l'athlète. Un épisode suit une blessure du début au retour, avec ses propres mots.

import { carteMoisParMois } from './douleursmois.js';
import { date, JOUR, jourMoisAn } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { parZone, signalDouleur, suites, suitesEnCours } from '../../noyau/surveiller.js';
import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
import { afficher, h, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesDouleurs, mesEpisodes, touteLaCarriere } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { panneauDouleur } from '../seance/douleur.js';
import { panneauEncoreMal } from './encoremal.js';
import { lieu } from './signal.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {'avis'|'reeducation'|'retour'|'rechute'|'note'} Sorte */
/** @typedef {{date: number, sorte: Sorte, texte: string}} Ligne */

const S = T.sante;

const V = T.surveiller;

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranSante(racine, retour) {
  const ici = () => ecranSante(racine, retour);
  touteLaCarriere('[data-nom="sante"]', ici);
  const douleurs = mesDouleurs(),
    episodes = mesEpisodes();
  const toutes = suites(douleurs),
    cours = suitesEnCours(douleurs);
  const ouvert = (/** @type {Element} */ d) =>
    episodes.find(
      e =>
        !lire(e, 'fin', 0) &&
        lire(e, 'zone', '') === lire(d, 'zone', '') &&
        lire(e, 'cote', '') === lire(d, 'cote', '') &&
        (!lire(e, 'detail', '') || lire(e, 'detail', '') === lire(d, 'detail', ''))
    );
  const zones = parZone(douleurs, episodes);
  const max = Math.max(1, ...zones.map(z => z.n + z.episodes));
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'sante' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', S.titre)),
        h(
          'button.icone',
          {
            'aria-label': S.ajouter,
            on: {
              click: () =>
                panneau(S.ajouter, fermer => [
                  h(
                    'div.lignes',
                    h(
                      'button.ligne',
                      {
                        on: {
                          click: () => {
                            fermer();
                            panneauDouleur('', ici);
                          }
                        }
                      },
                      h('span.lib', S.noterDouleur),
                      h('span.fleche', { 'aria-hidden': 'true' }, '›')
                    ),
                    h(
                      'button.ligne',
                      {
                        on: {
                          click: () => {
                            fermer();
                            ecrans.editeurEpisode(racine, ici);
                          }
                        }
                      },
                      h('span.lib', S.nouvelEpisode, h('span.petit', S.aucunEpisode)),
                      h('span.fleche', { 'aria-hidden': 'true' }, '›')
                    )
                  )
                ])
            }
          },
          '+'
        )
      ),
      h(
        'div.contenu',
        h(
          'section.carte',
          { 'data-nom': 'en-cours' },
          h('div.ligne-titre-carte', h('b', S.enCours), h('span.petit', String(cours.length))),
          !cours.length && h('span.petit', S.aucune),
          ...cours.map(s => {
            const d = s.notes[s.notes.length - 1];
            const m = toutes.find(y => y.notes[0].id === s.notes[0].id) ?? s;
            const g = signalDouleur(m, toutes);
            const oui = s.notes.filter(x => lire(x, 'suiviDe', '')).length;
            const ep = ouvert(d);
            return h(
              'div.douleur-en-cours',
              h(
                'button.corps-signal',
                { on: { click: () => panneauEncoreMal(d.id, ici) } },
                g ? pastilleMot(g.niveau) : null,
                h(
                  'span',
                  h('b', lieu(d)),
                  h(
                    'span.petit',
                    [
                      S.notee(
                        Number(lire(d, 'intensite', 0)),
                        s.notes.length,
                        date(Number(lire(s.notes[0], 'heure', 0)), { day: 'numeric', month: 'short' })
                      ),
                      oui ? S.encore(oui) : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  )
                ),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              ),
              g?.niveau === 'important' &&
                h('div.rappel', { style: 'padding:10px 12px' }, h('span', h('b', V.examiner), ` ${S.diagnostic}`)),
              ep
                ? h(
                    'button.ligne',
                    { on: { click: () => ecrans.ficheEpisode(racine, ep.id, ici) } },
                    h('span.lib', String(lire(ep, 'titre', '')), h('span.petit', `${S.episode} · ${S.enCoursMot}`)),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  )
                : h(
                    'button.ligne',
                    { 'data-nom': 'ouvrir-episode', on: { click: () => ecrans.editeurEpisode(racine, ici, { douleur: s.notes[0] }) } },
                    h('span.lib', S.ouvrirEpisode, h('span.petit', S.depuisDouleur)),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  )
            );
          })
        ),
        h(
          'section.carte',
          { 'data-nom': 'episodes', style: 'gap:2px' },
          h('h2', S.episodes),
          !episodes.length
            ? h('span.petit', S.aucunEpisode)
            : h(
                'div.lignes.lignes-plates',
                ...episodes.map(e => {
                  const deb = Number(lire(e, 'debut', 0)),
                    fin = Number(lire(e, 'fin', 0));
                  return h(
                    'button.ligne',
                    { on: { click: () => ecrans.ficheEpisode(racine, e.id, ici) } },
                    h(
                      'span.lib',
                      String(lire(e, 'titre', '')),
                      h('span.petit', `${jourMoisAn(deb)} · ${S.dureeJours(Math.max(1, Math.round(((fin || Date.now()) - deb) / JOUR)))}`)
                    ),
                    h('span.mot', { class: fin ? 'stable' : 'surveiller' }, fin ? S.termine : S.enCoursMot),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  );
                })
              )
        ),
        carteMoisParMois(ici),
        zones.length > 0 &&
          h(
            'section.carte',
            h('h2', S.parZone),
            ...zones.map(z =>
              h(
                'div.ligne-zone',
                h('span', T.seance.zones[/** @type {'doigts'} */ (z.zone)] ?? z.zone),
                h('span.barre-obj.douleur', h('span', { style: `width:${Math.round(((z.n + z.episodes) / max) * 100)}%` })),
                h('span.petit', S.nFois(z.n, z.episodes))
              )
            )
          ),
        h('p.petit.prive', picto(PICTOS.cadenas, { taille: 13 }), S.prive)
      )
    )
  );
}

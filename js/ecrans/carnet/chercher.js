// Chercher dans tout le carnet.

import { titreSeance } from '../../mots/souvenirs.js';
import { estCompetition } from '../../noyau/competition.js';
import { date } from '../../noyau/dates.js';
import { normal } from '../../noyau/fiches.js';
import * as M from '../../noyau/memoire.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct } from '../commun/activite.js';
import { afficher, h } from '../commun/dom.js';
import { mesEntrees, mesEpisodes, mesSeances, nomAct, touteLaCarriere } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { lienNomme, ligneEntree } from './entrees.js';

/** @typedef {import('../../noyau/memoire.js').SorteEntree} SorteEntree */

const X = T.memoire;

// ---- Chercher (Q243) ----
/** Ce qu'on cherche, gardé tant que l'app tourne. */
const recherche = { texte: '', /** @type {SorteEntree|''} */ sorte: '' };

/**
 * Chercher dans le Carnet, trié par année.
 * @param {HTMLElement} racine
 * @param {() => void} retour
 */
export function ecranChercher(racine, retour) {
  const ici = () => ecranChercher(racine, retour);
  touteLaCarriere('[data-ecran="chercher"]', ici);
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
  const S = T.seance;
  /** @type {Array<{t: number, mots: string, el: () => HTMLElement, sorte: string}>} */
  const tout = [
    ...mesEntrees().map(e => ({
      t: Number(lire(e, 'date', 0)),
      sorte: String(lire(e, 'sorte', '')),
      mots:
        ['titre', 'texte', 'garde', 'livreDe', 'avec', 'lieu', 'photo'].map(k => String(lire(e, k, ''))).join(' ') +
        ' ' +
        M.liensDe(e)
          .map(l => lienNomme(l)?.nom ?? '')
          .join(' '),
      el: () => ligneEntree(racine, e, ici)
    })),
    ...mesSeances()
      .filter(s => lire(s, 'fin', 0))
      .map(s => {
        const lieu = coffre.trouver(String(lire(s, 'salle', '')));
        const c = estCompetition(s);
        const titre = titreSeance(s, coffre.trouver),
          note = [String(lire(s, 'appris', '')), String(lire(s, 'prochaineFois', ''))].filter(Boolean).join(' · ');
        return {
          t: Number(lire(s, 'debut', 0)),
          sorte: 'seance',
          mots: [
            titre,
            nomAct(String(lire(s, 'activite', ''))),
            lieu ? String(lire(lieu, 'nom', '')) : '',
            String(lire(s, 'lieu', '')),
            String(lire(s, 'categorie', '')),
            note,
            ...lire(s, 'avec', /** @type {string[]} */ ([])),
            ...lire(s, 'etapes', /** @type {string[]} */ ([])),
            ...(c ? /** @type {Array<{texte?: string}>} */ (lire(s, 'tours', [])).map(x => x.texte ?? '') : [])
          ].join(' '),
          el: () =>
            h(
              'button.entree-fil',
              { on: { click: () => ecrans.seancePassee(racine, s.id, ici) } },
              lettreAct(String(lire(s, 'activite', ''))),
              h(
                'span.corps-fil',
                h('b', titre),
                h('span.petit', date(Number(lire(s, 'debut', 0)), { weekday: 'short', day: 'numeric', month: 'short' })),
                note && h('span.citation', `« ${note.slice(0, 140)}${note.length > 140 ? '…' : ''} »`)
              ),
              h('span.fleche', '›')
            )
        };
      }),
    ...mesEpisodes().map(e => ({
      t: Number(lire(e, 'debut', 0)),
      sorte: 'episode',
      mots: [
        String(lire(e, 'titre', '')),
        S.zones[/** @type {'dos'} */ (String(lire(e, 'zone', '')))] ?? String(lire(e, 'zone', '')),
        .../** @type {Array<{texte?: string}>} */ (lire(e, 'lignes', [])).map(l => l.texte ?? '')
      ].join(' '),
      el: () =>
        h(
          'button.entree-fil',
          { on: { click: () => ecrans.ficheEpisode(racine, e.id, ici) } },
          h('span.lettre-act.douleur', { 'aria-hidden': 'true' }, '+'),
          h(
            'span.corps-fil',
            h('b', T.carnet.episode(T.sante.episode, String(lire(e, 'titre', '')))),
            h('span.petit', date(Number(lire(e, 'debut', 0)), { day: 'numeric', month: 'long' }))
          ),
          h('span.fleche', '›')
        )
    }))
  ].sort((a, b) => b.t - a.t);
  const puces = h('div.filtres.serres', { role: 'group', 'aria-label': T.carnet.filtrer });
  const dessiner = () => {
    const mots = normal(recherche.texte).split(/\s+/).filter(Boolean);
    const vie = (/** @type {string} */ s) => M.SORTES_ENTREE.includes(/** @type {SorteEntree} */ (s));
    const l = tout.filter(
      x => (recherche.sorte ? x.sorte === recherche.sorte : mots.length > 0 || vie(x.sorte)) && mots.every(w => normal(x.mots).includes(w))
    );
    puces.replaceChildren(
      .../** @type {Array<[SorteEntree|'', string]>} */ ([['', X.toutes], ...M.SORTES_ENTREE.map(s => [s, X.sortes[s]])]).map(([k, lib]) =>
        h(
          'button.puce',
          {
            'aria-pressed': String(recherche.sorte === k),
            on: {
              click: () => {
                recherche.sorte = k;
                dessiner();
              }
            }
          },
          lib
        )
      )
    );
    /** @type {HTMLElement[]} */
    const out = [h('p.petit', { role: 'status', style: 'margin:0' }, mots.length || recherche.sorte ? X.trouves(l.length) : X.sansTexte)];
    let an = 0;
    for (const x of l.slice(0, 200)) {
      const a = new Date(x.t).getFullYear();
      if (a !== an) {
        an = a;
        out.push(h('h2.annee-recherche', String(a)));
      }
      out.push(x.el());
    }
    zone.replaceChildren(...out);
  };
  const champ = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'search',
      value: recherche.texte,
      placeholder: X.chercherAide,
      'aria-label': X.chercherTitre,
      on: {
        input: () => {
          recherche.texte = champ.value;
          dessiner();
        }
      }
    })
  );
  dessiner();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'chercher' },
      h(
        'header.entete',
        h(
          'button.icone',
          {
            'aria-label': T.retour,
            on: {
              click: () => {
                recherche.texte = '';
                recherche.sorte = '';
                retour();
              }
            }
          },
          '‹'
        ),
        h('h1', X.chercherTitre)
      ),
      h('div.contenu', champ, puces, zone)
    )
  );
}

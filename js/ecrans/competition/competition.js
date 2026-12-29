// La compétition (Gᴿ 1.3, Q240, Q257, Q259.5, Q374 à Q377, Q385 ; toile page 21, S6). C'est une séance d'activité
// « competition » : bande, repos, douleur et bilan sont ceux d'une séance. Prévue dans Plan (et reliée à Cap), en
// direct depuis ▶, ou notée après coup depuis le Carnet. Le même écran sert en direct et après coup.
// Sans nouvelle maquette pour la compétition à venir et la fiche passée (Q386).

import { preparerSon } from '../../adaptateurs/son.js';
import * as K from '../../noyau/competition.js';
import { lire } from '../../noyau/modele.js';
import { avecSeance } from '../../noyau/retirer.js';
import { changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, panneau, picto } from '../commun/dom.js';
import { monReglage } from '../commun/reglerici.js';
import { ICO } from '../commun/tuiles.js';
import { bande } from '../seance/bande.js';
import { panneauDouleur } from '../seance/douleur.js';
import { reposParDefaut } from '../seance/repos.js';
import { cleVue, enFile, ligneClassement, nomCompetition } from './compcommun.js';
import { panneauCompetition } from './creer.js';
import { corpsTour, garder, segTours, tourVu } from './tour.js';

/** @typedef {import('../../noyau/competition.js').CleTour} CleTour */

const X = T.competition;

const S = T.seance;

/**
 * En direct (S6).
 * @param {HTMLElement} racine @param {string} id @param {{retour: () => void, bilan: (id: string) => void}} nav
 */
export function ecranCompetition(racine, id, nav) {
  const s = coffre.trouver(id);
  if (!s || lire(s, 'fin', 0)) {
    nav.retour();
    return;
  }
  // une écriture qui finit après avoir quitté l'écran ne doit pas y ramener
  const ici = () => {
    if (document.querySelector(`[data-ecran="en-cours:${id}"]`)) ecranCompetition(racine, id, nav);
  };
  const vu = tourVu(s),
    tours = K.toursDe(s),
    enCours = K.tourEnCours(s);
  const f = K.formatDe(s);
  const b = bande(
    racine,
    s,
    'competition',
    {
      titre: nomCompetition(s),
      sous: [X.titre.toLowerCase(), X.formats[f].toLowerCase(), String(lire(s, 'categorie', ''))].filter(Boolean).join(' · '),
      quitter: () => nav.retour(),
      menu: () => menu(),
      nomMenu: X.laCompetition
    },
    () => ecranCompetition(racine, id, nav)
  );
  const suivant = K.TOURS.find(c => {
    const t = tours.find(x => x.cle === c);
    return !t || !t.debut;
  });
  const commencer = (/** @type {CleTour} */ c) =>
    enFile(async () => {
      sessionStorage.setItem(cleVue(id), c);
      await garder(id, c, t => ({ ...t, debut: t.debut || 0, fin: 0 }), true);
      ici();
    });
  const finTour = () =>
    enFile(async () => {
      const x = coffre.trouver(id);
      if (!x) return;
      const t = Date.now();
      b.arreter();
      await changer(x, { dernier: t, tours: K.toursDe(x).map(u => (u.debut && !u.fin ? { ...u, fin: t } : u)) });
      ici();
    });
  const finir = () =>
    enFile(async () => {
      const x = coffre.trouver(id);
      if (!x) return;
      const t = Date.now();
      b.arreter();
      await changer(x, { fin: t, tours: K.toursDe(x).map(u => (u.debut && !u.fin ? { ...u, fin: t } : u)) });
      nav.bilan(id);
    });
  const tourVuFini = tours.find(t => t.cle === vu && t.fin > 0);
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
                panneauDouleur(id);
              }
            }
          },
          h('span.lib', S.noterDouleur),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        tourVuFini &&
          !enCours &&
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  void commencer(vu);
                }
              }
            },
            h('span.lib', X.reprendreTour),
            h('span.val', X.toursCourt[vu])
          ),
        enCours &&
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  void finir();
                }
              }
            },
            h('span.lib', X.fin),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneau(X.abandonner, f2 => [
                  h('p', { style: 'margin:0;line-height:1.45' }, X.abandonnerAide),
                  h(
                    'button.btn.danger',
                    {
                      on: {
                        click: async () => {
                          b.arreter();
                          await supprimer(avecSeance(coffre.trouver(id) ?? s, [], coffre.liste('douleur')));
                          f2();
                          nav.retour();
                        }
                      }
                    },
                    S.abandonnerOui
                  )
                ]);
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, X.abandonner)
        )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran.seance',
      { 'data-ecran': `en-cours:${id}` },
      b.el,
      h(
        'div.contenu',
        { style: 'gap:10px' },
        segTours(s, vu, ici),
        !enCours && h('p.petit', { style: 'margin:0' }, X.entreTours),
        ...corpsTour(s, vu, {
          direct: true,
          ici,
          essai: () => {
            if (monReglage('reposComp')) {
              preparerSon();
              b.lancer(reposParDefaut('competition') * 60_000);
            }
          }
        }),
        ligneClassement(id)
      ),
      h(
        'div.bas.rangee',
        b.repos,
        enCours
          ? h(
              'button.btn.douleur',
              { on: { click: () => panneauDouleur(id) } },
              picto(ICO.eclair, { taille: 18, plein: true, trait: 1.5 }),
              S.douleur
            )
          : h('button.btn', { class: suivant ? '' : 'principal', on: { click: finir } }, X.fin),
        enCours
          ? h('button.btn.principal', { on: { click: finTour } }, X.finTour)
          : suivant && h('button.btn.principal', { on: { click: () => commencer(suivant) } }, X.debutTour(X.toursCourt[suivant]))
      )
    )
  );
}

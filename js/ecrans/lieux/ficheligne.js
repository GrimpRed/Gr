// La fiche d'une voie ou d'un bloc de falaise.

import { heureCourte, jourMoisAn } from '../../noyau/dates.js';
import { coteTopo } from '../../noyau/echelles.js';
import { bilanLigne, estGrandeVoie } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { panneauLigne } from './editeurligne.js';
import { ligneEssai, panneauEssai } from './essai.js';
import {
  avecTout,
  badge,
  basculerMarque,
  details,
  marque,
  nomDe,
  nomLigne,
  passagesLigne,
  phraseHaut,
  projetDe,
  sorteDe
} from './falaisecommun.js';
import { carteCourbe, carteMethode, lignesJours } from './projet.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const F = T.falaise;

/**
 * La fiche d'une voie ou d'un bloc : état, projet, ★, tous mes essais.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function ficheLigne(racine, id, retour) {
  const l = coffre.trouver(id);
  if (!l || lire(l, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheLigne(racine, id, retour);
  if (!avecTout(racine, ici)) return;
  const d = sorteDe(l),
    site = coffre.trouver(String(lire(l, 'salle', '')));
  const ps = passagesLigne(id).sort((a, b) => Number(lire(b, 'heure', 0)) - Number(lire(a, 'heure', 0)));
  const b = bilanLigne(l, ps);
  const retiree = Boolean(lire(l, 'archive', false));
  const eq = coteTopo(d, String(lire(l, 'niveau', '')));
  const options = () =>
    panneau(nomLigne(l), fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneauLigne({ site: String(lire(l, 'salle', '')), sorte: d, ligne: l }, ici);
              }
            }
          },
          h('span.lib', F.modifier[d]),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                if (!ps.length && !retiree) {
                  const r = await supprimer([l, ...(projetDe(id) ? [/** @type {Element} */ (projetDe(id))] : [])]);
                  retour();
                  message(F.ligneRetiree, {
                    annuler: async () => {
                      await r();
                      retour();
                    }
                  });
                  return;
                }
                await changer(l, { archive: !retiree });
                message(retiree ? F.ligneRemise : F.ligneRetiree);
                retour();
              }
            }
          },
          h('span.lib', retiree ? F.remettre : F.retirerLigne, h('span.petit', F.retirerLigneAide)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    ]);
  /** @param {string} lib @param {string} aide @param {'actif'|'etoile'} k */
  const interr = (lib, aide, k) => {
    const on = marque(id, k);
    return h(
      'button.carte-lien',
      {
        role: 'switch',
        'aria-checked': String(on),
        on: {
          click: async () => {
            await basculerMarque(id, k);
            ici();
          }
        }
      },
      h('span.corps', { style: 'gap:2px' }, h('b', lib), h('span.petit', aide)),
      h('span.interrupteur', { 'aria-hidden': 'true', 'aria-checked': String(on) })
    );
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `ligne:${id}` },
      h(
        'header.entete.falaise',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', F.titreLigne[d]),
        h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.entete-act.falaise',
          h(
            'span.ligne-titre',
            { style: 'gap:12px' },
            h('b.cote-grande', String(lire(l, 'niveau', '')) || '?'),
            h('b.titre-act', nomLigne(l))
          ),
          h('span.petit', [nomDe(site), nomDe(coffre.trouver(String(lire(l, 'secteur', ''))))].filter(Boolean).join(' · ')),
          details(l) && h('span.petit', details(l)),
          eq && eq !== lire(l, 'niveau', '') && h('span.petit', F.compteComme(eq))
        ),
        retiree && h('p.aide', F.estRetiree),
        b.essais > 0 &&
          h(
            'section.carte',
            h('div.ligne-titre-carte', h('b', F.nEssais(b.essais, b.jours)), badge(l, b)),
            h('span', b.enEssais ? F.reussieEn(b.enEssais, jourMoisAn(b.quand)) : phraseHaut(l, b)),
            b.style === 'moulinette' && h('span.petit', F.horsNiveau)
          ),
        carteMethode(id, ici),
        interr(F.projet, F.projetAide, 'actif'),
        interr(F.etoile, F.etoileAide, 'etoile'),
        h(
          'section.carte.liste-essais',
          h(
            'div.ligne-titre-carte',
            h('b', F.mesEssais),
            h('button.btn.ajout.petit-btn', { 'aria-label': F.plusEssai, on: { click: () => panneauEssai(l, {}, ici) } }, '+')
          ),
          ...(!ps.length
            ? [h('span.petit', F.aucunEssai)]
            : estGrandeVoie(l)
              ? ps.map(p => ligneEssai(p, l, jourMoisAn(Number(lire(p, 'heure', 0))), () => panneauEssai(l, { passage: p }, ici)))
              : // 1.9 (PR5) : un jour par ligne ; un toucher ouvre ses essais
                lignesJours(l, ps, (p, fermer) =>
                  ligneEssai(p, l, heureCourte(Number(lire(p, 'heure', 0))), () => {
                    fermer();
                    panneauEssai(l, { passage: p }, ici);
                  })
                ))
        ),
        !estGrandeVoie(l) && carteCourbe(l, ps)
      )
    )
  );
}

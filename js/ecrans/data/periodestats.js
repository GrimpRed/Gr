// La période regardée dans les stats.

import { saisonDe, saisonNommee } from '../../noyau/cap.js';
import { depuisIso, iso, minuit, moisAnnee, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { finCycle, genreCycle } from '../../noyau/plan.js';
import * as N from '../../noyau/stats.js';
import { T } from '../../textes.js';
import { nomSaison } from '../cap/capcommun.js';
import { nomCycle } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { mesCycles, moisSaison } from '../commun/mesdonnees.js';
import { analyse } from './analyse.js';
import { dates, etat } from './cartesstats.js';

const S = T.stats;

/** La période regardée. */
export function periode() {
  const { faits } = analyse();
  if (etat.sorte === 'choisir' && etat.choix) return { ...etat.choix, a: Math.min(etat.choix.a, Date.now()) };
  return { ...N.periodeDe(etat.sorte === 'choisir' ? '3m' : etat.sorte, faits[0]?.t ?? 0), nom: '' };
}

// ---- Choisir une période (St4) ----
/** @param {() => void} ici */
export function choisirPeriode(ici) {
  const auj = minuit(Date.now()),
    premier = analyse().faits[0]?.t ?? auj,
    mois = moisSaison();
  const p = periode();
  /** @typedef {{id: string, nom: string, sous: string, de: number, au: number}} Choix */
  const cycles = mesCycles()
    .filter(c => genreCycle(c) !== 'avenir')
    .reverse()
    .map(c => {
      const de = Number(lire(c, 'debut', 0)),
        au = plusJours(finCycle(c), -1);
      return /** @type {Choix} */ ({
        id: c.id,
        nom: nomCycle(c),
        sous: dates(de, plusJours(au, 1)) + (genreCycle(c) === 'encours' ? S.enCours : ''),
        de,
        au
      });
    });
  /** @type {Choix[]} */
  const saisons = [];
  for (let n = saisonDe(auj, mois).nom; ; n--) {
    const s = saisonNommee(n, mois);
    saisons.push({
      id: `s${n}`,
      nom: T.cap.saison(nomSaison(n)),
      sous: S.dates(moisAnnee(s.debut, 'short'), moisAnnee(plusJours(s.fin, -1), 'short')) + (s.fin > auj ? S.enCours : ''),
      de: s.debut,
      au: plusJours(s.fin, -1)
    });
    if (s.debut <= premier || saisons.length > 80) break;
  }
  const v = { id: '', nom: '', de: minuit(p.de), au: minuit(p.a - 1) };
  const deja =
    etat.sorte === 'choisir' && [...cycles, ...saisons].find(c => c.de === etat.choix?.de && plusJours(c.au, 1) === etat.choix?.a);
  if (deja) Object.assign(v, deja);
  /** @type {Set<string>} */
  const ouverts = new Set();
  panneau(S.choisirTitre, fermer => {
    const zone = h('div.zone-regle'),
      err = h('p.erreur', { role: 'alert' });
    const dessiner = () => {
      /** @param {string} titre @param {Choix[]} l */
      const groupe = (titre, l) => {
        const vus = ouverts.has(titre) ? l : l.slice(0, 3);
        return l.length
          ? [
              h('span.etiquette', titre),
              ...vus.map(c =>
                h(
                  'button.choix-periode',
                  {
                    'aria-pressed': String(v.id === c.id),
                    on: {
                      click: () => {
                        Object.assign(v, c);
                        err.textContent = '';
                        dessiner();
                      }
                    }
                  },
                  h('span', h('b', c.nom), h('span.petit', c.sous)),
                  v.id === c.id && h('span', { 'aria-hidden': 'true' }, '✓')
                )
              ),
              l.length > vus.length &&
                h(
                  'button.btn.petit-btn',
                  {
                    on: {
                      click: () => {
                        ouverts.add(titre);
                        dessiner();
                      }
                    }
                  },
                  S.autres(l.length - vus.length)
                )
            ]
          : [];
      };
      const jour = (/** @type {'de'|'au'} */ k, /** @type {string} */ lib) => {
        const c = /** @type {HTMLInputElement} */ (
          h('input.texte', {
            type: 'date',
            value: iso(v[k]),
            'aria-label': lib,
            on: {
              change: () => {
                if (c.value) {
                  v[k] = depuisIso(c.value);
                  v.id = '';
                  v.nom = '';
                  zone.querySelectorAll('.choix-periode').forEach(b => b.setAttribute('aria-pressed', 'false'));
                }
              }
            }
          })
        );
        return h('label.champ', { style: 'flex:1' }, lib, c);
      };
      zone.replaceChildren(
        ...[
          ...groupe(S.mesCycles, cycles),
          ...groupe(S.mesSaisons, saisons),
          h('span.etiquette', S.deA),
          h('div.rangee.deux-dates', jour('de', S.du), jour('au', S.au))
        ].filter(n => n instanceof Node)
      );
    };
    dessiner();
    return [
      zone,
      err,
      h('p.petit', { style: 'margin:0' }, S.compareA),
      h(
        'button.btn.principal',
        {
          'data-nom': 'afficher-periode',
          on: {
            click: () => {
              if (v.au < v.de) {
                err.textContent = S.datesFausses;
                return;
              }
              if (v.de > auj) {
                err.textContent = S.dansLeFutur;
                return;
              }
              etat.sorte = 'choisir';
              etat.choix = { de: v.de, a: plusJours(v.au, 1), nom: v.nom };
              etat.barre = -1;
              fermer();
              ici();
            }
          }
        },
        S.afficher
      )
    ];
  });
}

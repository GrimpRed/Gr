// Écrire une période : un coach, un cadre, des dates.

import * as K from '../../noyau/coachs.js';
import { JOUR, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { champDate } from '../commun/champdate.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesCoachs, mesObjectifs } from '../commun/mesdonnees.js';
import { etat, lesPeriodes, nomDe, nomPeriode } from './coachcommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const C = T.coachs;

/**
 * Une période, nouvelle ou à modifier (Co3). @param {{periode?: Element, coach?: string, debut?: number}} o @param {() => void} apres
 */
export function panneauPeriode(o, apres) {
  const p = o.periode,
    coachs = mesCoachs();
  const v = {
    coach: p ? String(lire(p, 'coach', '')) : (o.coach ?? (coachs.length ? '' : '+')),
    nom: '',
    cadre: p ? String(lire(p, 'cadre', 'autre')) : 'club',
    debut: p ? Number(lire(p, 'debut', 0)) : (o.debut ?? 0),
    fin: p ? Number(lire(p, 'fin', 0)) : 0,
    objectifs: new Set(p ? lire(p, 'objectifs', /** @type {string[]} */ ([])) : [])
  };
  const objectifs = mesObjectifs()
    .filter(x => v.objectifs.has(x.id) || !lire(x, 'abandonne', false))
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
  panneau(p ? C.modifier : C.nouvelle, fermer => {
    const err = h('p.erreur', { role: 'alert' });
    const nom = /** @type {HTMLInputElement} */ (
      h('input.texte', {
        type: 'text',
        maxlength: 60,
        autocomplete: 'off',
        'aria-label': C.sonNom,
        on: {
          input: () => {
            v.nom = nom.value;
          }
        }
      })
    );
    const champNom = h('label.champ', C.sonNom, nom),
      puces = h('div.filtres', { role: 'group', 'aria-label': C.coach }),
      cadres = h('div.segments', { role: 'group', 'aria-label': C.cadre }),
      temps = h('div.rappel.meme-temps', { role: 'status' }),
      cases = h('div.lignes.lignes-plates');
    const jour = (/** @type {'debut'|'fin'} */ k, /** @type {string} */ lib) => {
      const c = champDate({
        valeur: v[k],
        aria: lib,
        change: t => {
          v[k] = t;
          meme();
        },
        ...(k === 'debut' ? { repos: () => minuit(Date.now()) } : {})
      });
      return h('label.champ', { style: 'flex:1' }, lib, c);
    };
    const meme = () => {
      const q = v.debut ? K.chevauchent({ de: v.debut, a: v.fin ? v.fin + JOUR : Infinity, id: p?.id }, lesPeriodes()) : [];
      temps.hidden = !q.length;
      temps.textContent = q.length ? C.chevauche([...new Set(q.map(nomPeriode))].join(', ')) : '';
    };
    const dessiner = () => {
      const puce = (/** @type {string} */ k, /** @type {string} */ lib) =>
        h(
          'button.puce',
          {
            'aria-pressed': String(v.coach === k),
            on: {
              click: () => {
                v.coach = k;
                dessiner();
                if (k === '+') nom.focus();
              }
            }
          },
          lib
        );
      puces.replaceChildren(...coachs.map(c => puce(c.id, nomDe(c.id))), puce('+', C.nouveau));
      champNom.hidden = v.coach !== '+';
      cadres.replaceChildren(
        ...K.CADRES.map(k =>
          h(
            'button',
            {
              'aria-pressed': String(v.cadre === k),
              on: {
                click: () => {
                  v.cadre = k;
                  dessiner();
                }
              }
            },
            C.cadresBoutons[k]
          )
        )
      );
      cases.replaceChildren(
        ...objectifs.map(x =>
          h(
            'button.ligne',
            {
              role: 'checkbox',
              'aria-checked': String(v.objectifs.has(x.id)),
              on: {
                click: () => {
                  if (v.objectifs.has(x.id)) v.objectifs.delete(x.id);
                  else v.objectifs.add(x.id);
                  dessiner();
                }
              }
            },
            h('span.case-periode', { 'aria-hidden': 'true' }, v.objectifs.has(x.id) ? '✓' : ''),
            h('span.lib', String(lire(x, 'titre', '')))
          )
        )
      );
    };
    dessiner();
    meme();
    const garder = async () => {
      if (!v.coach || (v.coach === '+' && !v.nom.trim())) {
        err.textContent = C.nomManque;
        return;
      }
      if (!v.debut) {
        err.textContent = C.dateManque;
        return;
      }
      if (v.fin && v.fin < v.debut) {
        err.textContent = C.datesFausses;
        return;
      }
      // un nom déjà connu ne crée pas un second coach
      const id =
        v.coach !== '+'
          ? v.coach
          : (
              coachs.find(c => nomDe(c.id).trim().toLowerCase() === v.nom.trim().toLowerCase()) ??
              (await ajouter('coach', { nom: v.nom.trim(), depuis: Date.now() }))
            ).id;
      const champs = { coach: id, cadre: v.cadre, debut: v.debut, fin: v.fin, objectifs: [...v.objectifs] };
      if (p) await changer(coffre.trouver(p.id) ?? p, champs);
      else await ajouter('periode', champs);
      etat.choisies = null;
      fermer();
      apres();
    };
    return [
      !p && h('span.etiquette', C.coach),
      !p && puces,
      champNom,
      h('span.etiquette', C.cadre),
      cadres,
      h('div.rangee.deux-dates', jour('debut', C.du), jour('fin', C.au)),
      h('span.petit', C.sansFin),
      temps,
      objectifs.length > 0 && h('span.etiquette', C.objectifsAide),
      objectifs.length > 0 && cases,
      err,
      h('button.btn.principal', { on: { click: garder } }, T.enregistrer),
      p &&
        h(
          'button.btn.danger',
          {
            on: {
              click: async () => {
                const r = await supprimer([p]);
                etat.choisies = null;
                fermer();
                apres();
                message(C.supprimee, {
                  annuler: async () => {
                    await r();
                    apres();
                  }
                });
              }
            }
          },
          C.supprimer
        )
    ];
  });
}

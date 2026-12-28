// Montrer un bilan (Gᴿ 1.3, Q263, Q383, toile J5) : une période, ce qu'il contient, pour qui, puis un PDF dans la
// feuille de partage. Le PDF est lisible par qui le reçoit (exception à P4, dite à l'écran). La santé est éteinte
// à chaque ouverture ; rien n'est retenu d'une fois à l'autre.

import { saisonDe, saisonNommee } from '../../noyau/cap.js';
import { depuisIso, iso, JOUR, jourMoisAn, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { finCycle, genreCycle } from '../../noyau/plan.js';
import { documentBilan, PARTIES, PARTIES_SANTE, partiesParDefaut } from '../../sorties/bilanPdf.js';
import { ecrirePdf } from '../../sorties/pdf.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { contexte, phraseCritere } from '../cap/capcommun.js';
import { nomCycle } from '../commun/activite.js';
import { afficher, h, message } from '../commun/dom.js';
import {
  mesBilans,
  mesCoachs,
  mesCycles,
  mesDouleurs,
  mesEpisodes,
  mesJours,
  mesPrevues,
  moisSaison,
  monProfil,
  touteLaCarriere
} from '../commun/mesdonnees.js';
import { roue } from '../commun/roue.js';
import { envoyer } from '../outils/sauvegarde.js';
import { donnees, memoire } from './moments.js';

/** @typedef {'cycle'|'saison'|'annee'|'choisir'} Sorte */

const B = T.bilanPdf;

/**
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {{periode: 'cycle'|'saison'|'annee', nom?: number, cycle?: string}} o
 */
export function ecranMontrer(racine, retour, o) {
  const cycles = mesCycles()
    .filter(c => genreCycle(c) !== 'avenir')
    .reverse();
  const mois = moisSaison(),
    auj = minuit(Date.now());
  const etat = {
    sorte: /** @type {Sorte} */ (o.periode === 'cycle' && !cycles.length ? 'saison' : o.periode),
    cycle: o.cycle ?? cycles[0]?.id ?? '',
    saison: o.periode === 'saison' && o.nom ? o.nom : saisonDe(auj, mois).nom,
    annee: o.periode === 'annee' && o.nom ? o.nom : new Date().getFullYear(),
    du: plusJours(auj, -28),
    au: auj,
    parties: partiesParDefaut(),
    pour: '',
    autre: ''
  };
  /** La période choisie (fin exclue), ou null. @returns {{de: number, a: number, nom: string}|null} */
  const periode = () => {
    if (etat.sorte === 'cycle') {
      const c = cycles.find(x => x.id === etat.cycle);
      return c ? { de: Number(lire(c, 'debut', 0)), a: finCycle(c), nom: `${B.cycle(nomCycle(c))} · ` } : null;
    }
    if (etat.sorte === 'saison') {
      const s = saisonNommee(etat.saison, mois);
      return { de: s.debut, a: s.fin, nom: `${T.cap.saison(s.nom)} · ` };
    }
    if (etat.sorte === 'annee')
      return {
        de: new Date(etat.annee, 0, 1).getTime(),
        a: new Date(etat.annee + 1, 0, 1).getTime(),
        nom: `${B.periodes.annee} ${etat.annee} · `
      };
    return etat.au >= etat.du ? { de: etat.du, a: plusJours(etat.au, 1), nom: '' } : null;
  };
  const texte = (/** @type {{de: number, a: number}} */ p) => `${jourMoisAn(p.de)} – ${jourMoisAn(p.a - JOUR / 2)}`;
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div.contenu');
  const anPremier = 1990;
  const dessiner = () => {
    const p = periode();
    const ouvrirChoix =
      etat.sorte === 'cycle'
        ? () =>
            roue(B.periodes.cycle, [{ valeurs: cycles.map(c => ({ v: c.id, t: nomCycle(c) })), choix: etat.cycle }], ([x]) => {
              etat.cycle = String(x);
              dessiner();
            })
        : etat.sorte === 'saison'
          ? () => {
              const n = saisonDe(auj, mois).nom;
              roue(
                B.periodes.saison,
                [{ valeurs: Array.from({ length: n - anPremier }, (_, i) => ({ v: n - i, t: T.cap.saison(n - i) })), choix: etat.saison }],
                ([x]) => {
                  etat.saison = Number(x);
                  dessiner();
                }
              );
            }
          : () => {
              const n = new Date().getFullYear();
              roue(
                B.periodes.annee,
                [{ valeurs: Array.from({ length: n - anPremier }, (_, i) => ({ v: n - i, t: String(n - i) })), choix: etat.annee }],
                ([x]) => {
                  etat.annee = Number(x);
                  dessiner();
                }
              );
            };
    const jour = (/** @type {'du'|'au'} */ k, /** @type {string} */ lib) => {
      const c = /** @type {HTMLInputElement} */ (
        h('input.texte', {
          type: 'date',
          value: iso(etat[k]),
          'aria-label': lib,
          on: {
            change: () => {
              if (c.value) {
                etat[k] = depuisIso(c.value);
                err.textContent = etat.au < etat.du ? B.datesFausses : '';
              }
            }
          }
        })
      );
      return h('label.champ', { style: 'flex:1' }, lib, c);
    };
    const nom = /** @type {HTMLInputElement} */ (
      h('input.texte', {
        type: 'text',
        maxlength: 60,
        value: etat.autre,
        autocomplete: 'off',
        placeholder: B.autreAide,
        'aria-label': B.nom,
        on: {
          input: () => {
            etat.autre = nom.value;
          }
        }
      })
    );
    const choixPour = /** @type {Array<[string, string]>} */ ([
      ['', B.personne],
      ...mesCoachs()
        .map(c => [String(lire(c, 'nom', '')), String(lire(c, 'nom', ''))])
        .filter(c => c[0]),
      ['*', B.autre]
    ]);
    zone.replaceChildren(
      ...[
        h(
          'section.carte',
          h('h2', B.periode),
          h(
            'div.segments',
            { role: 'group', 'aria-label': B.periode },
            .../** @type {Sorte[]} */ (['cycle', 'saison', 'annee', 'choisir']).map(k =>
              h(
                'button',
                {
                  'aria-pressed': String(etat.sorte === k),
                  on: {
                    click: () => {
                      etat.sorte = k;
                      err.textContent = '';
                      dessiner();
                    }
                  }
                },
                B.periodes[k]
              )
            )
          ),
          etat.sorte === 'choisir'
            ? h('div.rangee', jour('du', B.du), jour('au', B.au))
            : p
              ? h(
                  'div.lignes.lignes-plates',
                  h(
                    'button.ligne',
                    { 'data-nom': 'choix-periode', on: { click: ouvrirChoix } },
                    h('span.lib', p.nom.replace(/ · $/, ''), h('span.petit', texte(p))),
                    h('span.val', '›')
                  )
                )
              : h('span.petit', B.aucunCycle),
          err
        ),
        h(
          'section.carte',
          { style: 'gap:2px', 'data-nom': 'contenu' },
          h('h2', B.contenu),
          h(
            'div.lignes.lignes-plates',
            ...PARTIES.map(k => {
              const oui = etat.parties.has(k);
              return h(
                'button.ligne',
                {
                  role: 'switch',
                  'aria-checked': String(oui),
                  'data-partie': k,
                  on: {
                    click: () => {
                      if (oui) etat.parties.delete(k);
                      else etat.parties.add(k);
                      err.textContent = '';
                      dessiner();
                    }
                  }
                },
                h('span.lib', `${B.parties[k]}${/** @type {readonly string[]} */ (PARTIES_SANTE).includes(k) ? ` · ${B.sante}` : ''}`),
                h('span.interrupteur', { 'aria-hidden': 'true' })
              );
            })
          )
        ),
        h(
          'section.carte',
          { style: 'gap:6px' },
          h('h2', B.pourTitre),
          h('span.petit', B.pourAide),
          h(
            'div.filtres',
            { role: 'group', 'aria-label': B.pourTitre },
            ...choixPour.map(([k, lib]) =>
              h(
                'button.puce',
                {
                  'aria-pressed': String(etat.pour === k),
                  on: {
                    click: () => {
                      etat.pour = k;
                      dessiner();
                    }
                  }
                },
                lib
              )
            )
          ),
          etat.pour === '*' && h('label.champ', B.nom, nom)
        ),
        h(
          'div.rappel',
          { style: 'display:block;font-size:calc(15px*var(--t));line-height:1.45;padding:12px 14px', 'data-nom': 'avertissement' },
          h('b', B.attention1),
          B.attention2,
          etat.parties.has('notes') && h('span', { style: 'display:block;margin-top:6px;font-weight:700' }, B.relis)
        )
      ].filter(x => x instanceof Node)
    );
  };
  dessiner();
  const bouton = /** @type {HTMLButtonElement} */ (
    h(
      'button.btn.principal',
      {
        'data-nom': 'preparer',
        on: {
          click: async () => {
            const p = periode();
            if (!p) {
              err.textContent = etat.sorte === 'cycle' ? B.aucunCycle : B.datesFausses;
              return;
            }
            if (!etat.parties.size) {
              message(B.rienChoisi);
              return;
            }
            bouton.disabled = true;
            bouton.textContent = B.preparation;
            try {
              await coffre.toutOuvrir();
              const m = memoire(),
                profil = monProfil();
              const doc = documentBilan(
                {
                  ...donnees(),
                  douleurs: mesDouleurs(),
                  episodes: mesEpisodes(),
                  jours: mesJours(),
                  cycles: mesCycles(),
                  prevues: mesPrevues(),
                  bilans: mesBilans(),
                  reussites: m.reussites,
                  forts: m.moments,
                  contexte: contexte(),
                  phraseCritere
                },
                {
                  prenom: profil ? String(lire(profil, 'prenom', '')).trim() : '',
                  pour: (etat.pour === '*' ? etat.autre : etat.pour).trim(),
                  periode: p.nom + texte(p),
                  de: p.de,
                  a: p.a,
                  parties: etat.parties
                }
              );
              const r = await envoyer(B.fichier(iso(Date.now())), ecrirePdf(doc), 'application/pdf', B.pret);
              if (r !== 'annule') message(B.pret);
            } finally {
              bouton.disabled = false;
              bouton.textContent = B.preparer;
            }
          }
        }
      },
      B.preparer
    )
  );
  // toutes les années s'ouvrent pendant qu'on choisit : le fichier est prêt plus vite après le toucher
  touteLaCarriere('[data-ecran="montrer"]', () => {});
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'montrer' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', B.montrer))),
      zone,
      h('div.bas', bouton)
    )
  );
}

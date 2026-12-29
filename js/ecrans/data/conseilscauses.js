// « Deux exercices pour ça » (1.12), sous « Souvent en cause » : choisis pour le niveau de l'athlète, ou par lui ; à ouvrir, ou à
// ajouter à une séance prévue. Rien pendant une douleur ou une fatigue importante. Le choix de l'app : `noyau/conseilscauses.js`.

import { aDesConseils, conseilsPour } from '../../noyau/conseilscauses.js';
import { date, minuit, plusJours } from '../../noyau/dates.js';
import { rangGrimpeur } from '../../noyau/entrainement.js';
import { lire } from '../../noyau/modele.js';
import { enEtapes, exercice, partiesDe } from '../../noyau/parties.js';
import * as PL from '../../noyau/plan.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { titrePrevue } from '../commun/activite.js';
import { h, message, panneau } from '../commun/dom.js';
import { listeUn } from '../commun/filtres.js';
import { affiche, mesExercices, mesPrevues, mesSeances, monProfil, signaux } from '../commun/mesdonnees.js';
import { mesNiveaux } from '../cycle/gabarits.js';
import { choisirExercice } from '../outils/choisirexercice.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** Une cause dans une discipline, là où l'athlète réussit le moins. @typedef {{cause: string, d: 'bloc'|'voie', incl: string}} Quoi */

const X = T.exosCause;

/** Ce que l'athlète a choisi lui-même, « cause|discipline » → noms de fiches. @returns {Record<string, string[]>} */
const mesChoix = () => {
  const p = monProfil();
  return p ? lire(p, 'exercicesCauses', {}) : {};
};

const cle = (/** @type {Quoi} */ q) => `${q.cause}|${q.d}`;

const choixApp = (/** @type {Quoi} */ q) => conseilsPour(q.cause, q.d, q.incl, mesExercices(), rangGrimpeur(mesNiveaux()));

/**
 * L'athlète choisit ses exercices pour cette cause ; « Revenir au choix de l'app » les oublie.
 * @param {Quoi} q
 * @param {() => void} apres
 */
function changerExercices(q, apres) {
  const k = cle(q),
    noms = mesChoix()[k] ?? choixApp(q);
  const garder = async (/** @type {string[]|null} */ v) => {
    const p = monProfil(),
      m = { ...mesChoix() };
    if (!p) return;
    if (v) m[k] = [...new Set(v)];
    else delete m[k];
    await changer(p, { exercicesCauses: m });
    apres();
  };
  const ligne = (/** @type {string} */ lib, /** @type {(nom: string) => string[]} */ suite) => (/** @type {() => void} */ fermer) =>
    h(
      'button.ligne',
      {
        'data-nom': 'changer-exercice',
        on: {
          click: () => {
            fermer();
            choisirExercice(async nom => {
              await garder(suite(nom));
              changerExercices(q, apres);
            });
          }
        }
      },
      h('span.lib', lib),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  panneau(X.exercicesPour(T.bilan.causes[/** @type {'pieds'} */ (q.cause)].toLowerCase()), fermer => [
    h('p.petit', { style: 'margin:0' }, X.changerAide),
    h(
      'div.lignes',
      ...noms.map((n, i) => ligne(n, nom => noms.map((x, j) => (j === i ? nom : x)))(fermer)),
      noms.length < 2 && ligne(X.plusUn, nom => [...noms, nom])(fermer)
    ),
    mesChoix()[k] &&
      h(
        'button.btn',
        {
          'data-nom': 'choix-app',
          on: {
            click: async () => {
              fermer();
              await garder(null);
            }
          }
        },
        X.choixApp
      )
  ]);
}

/** Cet exercice se fait-il hors du mur ? @param {string} nom */
const horsMur = nom =>
  Boolean(
    mesExercices()
      .find(x => x.nom === nom)
      ?.disciplines.includes('maison')
  );

/**
 * Les séances des deux semaines à venir où ces exercices ont leur place : la prépa aussi, s'ils se font tous hors du mur.
 * @param {string[]} noms
 * @param {string} d
 */
function seancesPour(noms, d) {
  const seances = mesSeances(),
    auj = minuit(Date.now()),
    ou = noms.every(horsMur) ? ['maison', d] : [d];
  return PL.prevuesEntre(mesPrevues(), auj, plusJours(auj, 14)).filter(
    p => ['aujourdhui', 'avenir'].includes(PL.statut(p, seances)) && ou.includes(String(lire(p, 'activite', '')))
  );
}

/**
 * Écrit les exercices à la fin de la séance prévue, sans doublon ; dans un cycle, elle devient « changée à part » (Q528).
 * @param {Element} p
 * @param {string[]} noms
 * @param {() => void} apres
 */
async function ecrireDans(p, noms, apres) {
  const etapes = PL.etapesDe(p),
    neufs = noms.filter(n => !etapes.some(e => e.includes(`« ${n} »`)));
  if (!neufs.length) {
    message(X.dejaLa);
    return;
  }
  const parties = partiesDe(p),
    avant = { etapes, aPart: lire(p, 'aPart', false), ...(parties.length ? { parties: structuredClone(parties) } : {}) };
  if (parties.length)
    for (const n of neufs) {
      const sorte = horsMur(n) ? 'renfo' : 'grimpe';
      let ou = parties.find(x => x.sorte === sorte);
      if (!ou) {
        ou = { sorte, minutes: 0, lignes: [] };
        parties.push(ou);
      }
      ou.lignes.push(exercice(n));
    }
  await changer(p, {
    etapes: parties.length ? enEtapes(parties) : [...etapes, ...neufs.map(n => `« ${n} »`)],
    ...(parties.length ? { parties } : {}),
    ...(lire(p, 'cycle', '') ? { aPart: true } : {})
  });
  apres();
  message(X.ajoutes(neufs.length), {
    annuler: async () => {
      await changer(coffre.trouver(p.id) ?? p, avant);
      apres();
    }
  });
}

/**
 * @param {string} d
 * @param {string[]} noms
 * @param {() => void} apres
 */
function ajouterA(d, noms, apres) {
  const l = seancesPour(noms, d),
    oui = new Set(noms);
  let vers = (l.find(p => String(lire(p, 'activite', '')) === 'maison') ?? l[0]).id;
  panneau(X.ajouterTitre, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const interrupteur = (/** @type {string} */ n) =>
      h(
        'button.ligne',
        {
          role: 'switch',
          'aria-checked': String(oui.has(n)),
          on: {
            click: () => {
              if (!oui.delete(n)) oui.add(n);
              dessiner();
            }
          }
        },
        h('span.lib', n),
        h('span.interrupteur', { 'aria-hidden': 'true' })
      );
    const dessiner = () =>
      zone.replaceChildren(
        h('div.lignes', ...noms.map(interrupteur)),
        listeUn({
          nom: 'seance-exercice',
          aria: X.quelle,
          choix: l.map(p => ({
            k: p.id,
            lib: `${date(Number(lire(p, 'jour', 0)), { weekday: 'short', day: 'numeric' })} · ${titrePrevue(p)}`
          })),
          choisi: vers,
          choisir: k => {
            vers = k;
            dessiner();
          }
        }),
        h(
          'button.btn.principal',
          {
            'data-nom': 'ajouter-exercices',
            disabled: !oui.size,
            on: {
              click: async () => {
                fermer();
                const p = coffre.trouver(vers);
                if (p) await ecrireDans(p, [...oui], apres);
              }
            }
          },
          X.ajouter
        )
      );
    dessiner();
    return [zone];
  });
}

/**
 * Sous « Souvent en cause », ou null : cause sans exercice, recommandations éteintes, douleur ou fatigue importante.
 * @param {HTMLElement} racine
 * @param {Quoi} q
 * @param {() => void} revenir
 */
export function exercicesConseilles(racine, q, revenir) {
  if (!aDesConseils(q.cause) || !affiche('recos') || signaux().some(s => s.niveau === 'important')) return null;
  const miens = mesChoix()[cle(q)],
    toutes = mesExercices(),
    fiches = (miens ?? choixApp(q)).flatMap(n => toutes.find(x => x.nom === n) ?? []),
    noms = fiches.map(x => x.nom);
  if (!fiches.length) return null;
  return h(
    'div.exos-cause',
    { 'data-nom': 'exos-cause' },
    h(
      'div.ligne-titre-carte',
      h('span', h('b', X.titre(fiches.length)), h('span.petit', miens ? X.parToi : X.parNiveau)),
      h('button.btn.petit-btn', { 'data-nom': 'changer-exos', on: { click: () => changerExercices(q, revenir) } }, X.changer)
    ),
    h(
      'div.boite-lignes',
      ...fiches.map(x =>
        h(
          'button.seance-sps',
          { on: { click: () => ecrans.ecranFiche(racine, x.id, revenir) } },
          h(
            'span.lib',
            x.nom,
            h('span.petit', [T.biblio.niveaux[x.niveau - 1], x.minutes ? T.biblio.min(x.minutes) : ''].filter(Boolean).join(' · '))
          ),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    ),
    seancesPour(noms, q.d).length > 0 &&
      h('button.btn', { 'data-nom': 'ajouter-a', on: { click: () => ajouterA(q.d, noms, revenir) } }, X.ajouterA)
  );
}

// « En gros » à l'écran (Gᴿ 1.5.1, toile page 30, N7) : une ligne par cote : refaits, nouveaux, ratés (1.16). En séance, au bilan et
// après coup ; il s'ajoute aux passages notés un par un.

import { COMMUNE } from '../../noyau/echelles.js';
import * as G from '../../noyau/engros.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { nombres, roue } from '../commun/roue.js';
import { maCote } from '../data/analyse.js';
import { echelleDe } from '../lieux/sallecommun.js';
import { passagesDe } from './passages.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const E = T.enGros;

/**
 * Les cotes d'une séance, de la plus facile à la plus dure : celles de la salle, sinon l'échelle commune (la falaise).
 * @param {Element} s
 */
function cotesDe(s) {
  const d = String(lire(s, 'activite', 'bloc')) === 'voie' ? 'voie' : 'bloc',
    lieu = coffre.trouver(String(lire(s, 'salle', '')));
  const echelle = lieu && lieu.type !== 'site' ? echelleDe(lieu, d) : [];
  const niveau = maCote(d, lieu?.type === 'site' ? 'falaise' : 'salle');
  const cotes = echelle.length ? echelle.map(x => x.n) : [...COMMUNE[d]];
  const i = niveau ? (echelle.length ? echelle.findIndex(x => x.eq === niveau) : cotes.indexOf(niveau)) : -1;
  // au départ : quatre cotes autour de son niveau, sinon les plus faciles de la salle
  const de = Math.max(0, Math.min(cotes.length - 4, i >= 0 ? i - 2 : echelle.length ? 0 : 6));
  return { cotes, depart: cotes.slice(de, de + 4) };
}

/** Les colonnes : en falaise, chaque voie est déjà précise, on ne parle pas de « nouveaux ». @param {boolean} dehors */
const colonnesDe = dehors =>
  /** @type {Array<[G.Nombre, string]>} */ ([
    ['refaits', dehors ? E.reussis : E.refaits],
    ...(dehors ? [] : [['nouveaux', E.nouveaux]]),
    ['rates', E.rates]
  ]);

/**
 * Le compteur (refait en 1.16, R83) : une ligne par cote ; un toucher sur un nombre ajoute un essai, ↶ retire le dernier, toucher la
 * cote corrige les nombres. Renvoie la zone à poser, et de quoi l'enregistrer.
 * @param {Element} seance @param {G.Ligne[]|null} [reprises] @param {string} [seule] une seule cote (la page de ces essais)
 */
export function compteur(seance, reprises, seule = '') {
  const { cotes, depart } = cotesDe(seance),
    zone = h('div.en-gros', { 'data-nom': 'compteur-gros' }),
    dehors = Boolean(lire(seance, 'falaise', false)),
    colonnes = colonnesDe(dehors);
  let lignes = G.lignesDe(passagesDe(seance.id), cotes);
  for (const c of seule ? [seule] : depart) if (!lignes.some(l => l.cote === c)) lignes.push({ cote: c, ok: 0, essais: 0 });
  lignes = G.ranger(lignes, cotes);
  // 1.7.1 (AC3) : ce qui était compté et pas encore enregistré
  let touche = Boolean(reprises?.length);
  if (reprises?.length) lignes = G.ranger(reprises, cotes);
  /** Ce qu'on vient de toucher, pour ↶. @type {G.Ligne[][]} */
  const avant = [];
  const poser = (/** @type {G.Ligne} */ l) => {
    avant.push(lignes);
    touche = true;
    lignes = lignes.map(x => (x.cote === l.cote ? l : x));
    dessiner();
  };
  const corriger = (/** @type {G.Ligne} */ l) => {
    const t = G.trois(l);
    roue(
      E.corriger(l.cote),
      colonnes.map(([k]) => ({ valeurs: nombres(0, G.MAX_GROS), choix: t[k] })),
      v => poser(G.ligneDe(l.cote, { ...t, ...Object.fromEntries(colonnes.map(([k], i) => [k, Number(v[i])])) })),
      { entetes: colonnes.map(([, lib]) => lib) }
    );
  };
  const nombre = (/** @type {G.Ligne} */ l, /** @type {G.Nombre} */ k, /** @type {string} */ lib) => {
    const t = G.trois(l),
      n = t[k];
    return h(
      'button.nombre-gros',
      {
        class: n ? k : '',
        'data-k': k,
        'aria-label': E.ajouter(lib, l.cote, n),
        disabled: n >= G.MAX_GROS,
        on: { click: () => poser(G.ligneDe(l.cote, { ...t, [k]: n + 1 })) }
      },
      n ? String(n) : '+'
    );
  };
  const autre = () =>
    panneau(E.autre, fermer => [
      h(
        'div.boites',
        { style: 'grid-template-columns:repeat(4,1fr)' },
        ...cotes
          .filter(c => !lignes.some(l => l.cote === c))
          .map(c =>
            h(
              'button.boite',
              {
                style: 'min-height:46px;font-size:calc(15px*var(--t))',
                on: {
                  click: () => {
                    fermer();
                    avant.push(lignes);
                    touche = true;
                    lignes = G.ranger([...lignes, { cote: c, ok: 0, essais: 0 }], cotes);
                    dessiner();
                  }
                }
              },
              c
            )
          )
      )
    ]);
  const dessiner = () => {
    const vues = seule ? lignes.filter(l => l.cote === seule) : lignes,
      ok = vues.reduce((n, l) => n + l.ok, 0),
      essais = vues.reduce((n, l) => n + l.essais, 0);
    zone.replaceChildren(
      ...[
        h(
          'div.ligne-gros.tete-gros',
          h(
            'button.btn.petit-btn',
            {
              'data-nom': 'retirer-dernier',
              'aria-label': E.retirer,
              disabled: !avant.length,
              on: {
                click: () => {
                  lignes = avant.pop() ?? lignes;
                  dessiner();
                }
              }
            },
            '↶'
          ),
          ...colonnes.map(([, lib]) => h('span', lib))
        ),
        ...vues.map(l =>
          h(
            'div.ligne-gros',
            { 'data-cote': l.cote },
            h('button.cote-gros', { 'aria-label': E.corriger(l.cote), on: { click: () => corriger(l) } }, l.cote),
            ...colonnes.map(([k, lib]) => nombre(l, k, lib))
          )
        ),
        !seule &&
          lignes.length < cotes.length &&
          h('button.btn.ajout.moyen', { 'data-nom': 'autre-cote', on: { click: autre } }, E.plusAutre),
        h('p.petit', { style: 'margin:0', role: 'status' }, `${E.total(ok, essais)} ${E.mode}`)
      ].filter(x => x instanceof Node)
    );
    zone.classList.toggle('deux', dehors);
  };
  dessiner();
  const enregistrer = async () => {
    if (!touche) return;
    const s = coffre.trouver(seance.id) ?? seance,
      { ajouter: plus, retirer } = G.difference(passagesDe(s.id), lignes),
      act = String(lire(s, 'activite', 'bloc'));
    const heure = Number(lire(s, 'fin', 0)) || Date.now();
    await ensemble(async () => {
      for (const x of plus)
        await ajouter('passage', {
          seance: s.id,
          enGros: true,
          cote: x.cote,
          resultat: x.resultat,
          ...(x.nouveau ? { nouveau: true } : {}),
          heure,
          discipline: act,
          salle: String(lire(s, 'salle', '')),
          ...(dehors ? { falaise: true } : {}),
          ...(act === 'voie' ? { assurage: String(lire(s, 'assurage', '')) || (dehors ? 'tete' : '') } : {})
        });
      if (retirer.length) await supprimer(retirer);
    });
  };
  return { zone, enregistrer, enAttente: () => (touche ? lignes : null) };
}

/**
 * En séance : le même compteur dans un panneau.
 * @param {Element} seance
 * @param {() => void} apres
 */
export function panneauEnGros(seance, apres) {
  const c = compteur(seance);
  panneau(E.titre, fermer => [
    h('p.petit', { style: 'margin:0;font-size:calc(15px*var(--t))' }, E.aide),
    c.zone,
    h('p.petit', { style: 'margin:0' }, E.compte),
    h(
      'button.btn.principal',
      {
        'data-nom': 'garder-gros',
        on: {
          click: async () => {
            await c.enregistrer();
            fermer();
            apres();
          }
        }
      },
      T.enregistrer
    )
  ]);
}

/** « En gros » au bilan d'une séance passée : une carte avec son titre (1.15, RS68), toujours ouverte. @param {{zone: HTMLElement}} c */
export const carteEnGros = c =>
  h(
    'section.carte',
    { 'data-nom': 'en-gros' },
    h('h2', E.titre),
    h('p.petit', { style: 'margin:0' }, E.aide),
    c.zone,
    h('p.petit', { style: 'margin:0' }, E.compte)
  );

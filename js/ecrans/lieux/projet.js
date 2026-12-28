// La fiche d'un projet (Gᴿ 1.9, PR5, PB2), la même en salle et en falaise : Ma méthode, Mes essais (un jour par ligne), une phrase
// par essai, la courbe du point haut. Une partie vide ne s'affiche pas. Rien de tout cela ne part dans une salle ou un topo partagés.

import { jma } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { angleDe } from '../../noyau/pan.js';
import * as PJ from '../../noyau/projet.js';
import { ajouter, changer, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { courbe } from '../commun/graphes.js';
import { monReglage } from '../commun/reglerici.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const X = T.projet;

/** @param {string} id celui du bloc ou de la voie */
export const projetDe = id => coffre.liste('projet').find(p => p.carnet === monCarnet() && lire(p, 'bloc', '') === id);

export const estProjet = (/** @type {string} */ id) => Boolean(lire(projetDe(id) ?? /** @type {any} */ ({ champs: {} }), 'actif', false));

/** @param {string} id @param {Record<string, unknown>} v */
export async function ecrireProjet(id, v) {
  const p = projetDe(id);
  if (p) await changer(p, v);
  else await ajouter('projet', { bloc: id, actif: false, etoile: false, ...v });
}

export const methodeDe = (/** @type {string} */ id) => String(lire(projetDe(id) ?? /** @type {any} */ ({ champs: {} }), 'methode', ''));

const essaisDe = (/** @type {string} */ id) => coffre.liste('passage').filter(p => p.carnet === monCarnet() && lire(p, 'bloc', '') === id);

/**
 * « 6e mouvement sur 9 », « 12e dégaine sur 14 ».
 * @param {number|'top'|0} v
 * @param {Element} l
 * @param {boolean} [seul] sans « point haut : »
 */
export function phraseHaut(v, l, seul = false) {
  if (!v) return '';
  const t = v === 'top' ? X.top : X.haut(Number(v), PJ.totalDe(l), String(lire(l, 'discipline', 'bloc')) === 'voie');
  return seul ? t : X.pointHaut(t);
}

/**
 * Écrire un texte libre.
 * @param {string} titre
 * @param {string} aide
 * @param {string} valeur
 * @param {number} max
 * @param {(t: string) => Promise<void>} garder
 */
const ecrireTexte = (titre, aide, valeur, max, garder) =>
  panneau(titre, fermer => {
    const c = /** @type {HTMLTextAreaElement} */ (
      h('textarea.texte', { rows: max > 500 ? 8 : 3, maxlength: max, placeholder: aide, 'aria-label': titre })
    );
    c.value = valeur;
    return [
      c,
      h('p.petit', { style: 'margin:0' }, X.prive),
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-texte',
          on: {
            click: async () => {
              fermer();
              await garder(c.value.trim());
            }
          }
        },
        T.enregistrer
      )
    ];
  });

/** @param {string} id @param {() => void} apres */
export const ecrireMethode = (id, apres) =>
  ecrireTexte(X.methode, X.methodeAide, methodeDe(id), 4000, async t => {
    await ecrireProjet(id, { methode: t });
    apres();
  });

/** Une phrase sur un essai. @param {string} idPassage @param {() => void} apres */
export const ecrirePhrase = (idPassage, apres) => {
  const p = coffre.trouver(idPassage);
  if (p)
    ecrireTexte(X.phrase, X.phraseAide, String(lire(p, 'phrase', '')), 300, async t => {
      await changer(coffre.trouver(idPassage) ?? p, { phrase: t });
      apres();
    });
};

/**
 * La phrase d'un essai, à toucher (panneau d'un essai).
 * @param {Element} p
 * @param {() => void} apres
 */
export const lignePhrase = (p, apres) =>
  h(
    'button.ligne',
    { 'data-nom': 'phrase', on: { click: () => ecrirePhrase(p.id, apres) } },
    h('span.lib', X.phrase, h('span.petit', String(lire(p, 'phrase', '')) || X.facultatif)),
    h('span.val', '✎')
  );

/**
 * Ma méthode, en tête de la fiche ; sans texte, une ligne pour l'écrire quand c'est un projet.
 * @param {string} id
 * @param {() => void} ici
 */
export function carteMethode(id, ici) {
  const m = methodeDe(id);
  if (m)
    return h(
      'section.carte',
      { 'data-nom': 'methode', style: 'gap:6px' },
      h(
        'div.ligne-titre-carte',
        h('b', X.methode),
        h('button.btn.petit-btn', { 'aria-label': X.changerMethode, on: { click: () => ecrireMethode(id, ici) } }, '✎')
      ),
      h('span.texte-libre', m)
    );
  return estProjet(id)
    ? h('button.btn.ajout', { 'data-nom': 'plus-methode', on: { click: () => ecrireMethode(id, ici) } }, X.plusMethode)
    : null;
}

/** Pendant la séance : la méthode du bloc choisi, lisible sans rien ouvrir. @param {string} id */
export function methodeEnSeance(id) {
  const m = methodeDe(id);
  return m ? h('div.methode-seance', { 'data-nom': 'methode-seance' }, h('b', X.methode), h('span.texte-libre', m)) : null;
}

/** Le point haut, une fois noté deux jours différents. @param {Element} l @param {Element[]} ps */
export function carteCourbe(l, ps) {
  const js = PJ.jours(ps),
    total = PJ.totalDe(l),
    pts = PJ.courbeHaut(js, total);
  if (pts.length < 2) return null;
  const v = pts.map(p => p.v),
    mieux = js.reduce((a, j) => PJ.plusHaut(a, j.haut), /** @type {number|'top'|0} */ (0)),
    quand = [...js].reverse().find(j => j.haut === mieux);
  return h(
    'section.carte',
    { 'data-nom': 'courbe-haut', style: 'gap:6px' },
    h('div.ligne-titre-carte', h('b', X.courbe), h('span.petit', `${phraseHaut(mieux, l, true)}${quand ? `, ${jma(quand.t)}` : ''}`)),
    courbe(pts, {
      min: Math.min(...v, total ? 0 : v[0]),
      max: Math.max(total, ...v),
      classe: 'projet',
      haut: 90,
      aria: `${X.courbe} : ${v.join(', ')}`
    }),
    h('div.ligne-titre-carte', h('span.petit', jma(pts[0].t)), h('span.petit', jma(pts[pts.length - 1].t)))
  );
}

/** Au-delà, les jours plus anciens s'ouvrent d'un toucher. */
const JOURS_VUS = 10;

/**
 * Mes essais, un jour par ligne ; un toucher ouvre le jour.
 * @param {Element} l
 * @param {Element[]} ps
 * @param {(p: Element, fermer: () => void) => HTMLElement} ligneEssai
 */
export function lignesJours(l, ps, ligneEssai) {
  const tous = PJ.jours(ps),
    ligne = (/** @type {PJ.Jour} */ j) => {
      const un = j.essais.length === 1,
        angles = [...new Set(j.essais.map(angleDe).filter(a => a !== null))],
        dire = [angles.map(a => T.pan.degres(Number(a))).join(', '), X.nEssais(j.essais.length, j.ok), j.ok ? '' : phraseHaut(j.haut, l)]
          .filter(Boolean)
          .join(' · ');
      return h(
        'button.ligne',
        {
          'data-jour': new Date(j.t).toLocaleDateString('fr-CA'),
          on: { click: () => panneau(jma(j.t), fermer => [h('div.lignes', ...j.essais.map(p => ligneEssai(p, fermer)))]) }
        },
        h('span.lib', jma(j.t), h('span.petit', dire), ...j.phrases.slice(0, 3).map(x => h('span.phrase-essai', x))),
        h('span.marque-ligne', { class: j.ok ? 'ok' : 'echec' }, j.ok ? '✓' : un ? '✗' : `✗${j.essais.length}`)
      );
    };
  const reste = tous.slice(JOURS_VUS),
    plus = h(
      'button.btn',
      { 'data-nom': 'jours-anciens', on: { click: () => plus.replaceWith(...reste.map(ligne)) } },
      X.joursAnciens(reste.length)
    );
  return [...tous.slice(0, JOURS_VUS).map(ligne), ...(reste.length ? [plus] : [])];
}

/**
 * Une rangée de nombres, puis « top » : jusqu'où.
 * @param {Element} l
 * @param {number|string} choisi
 * @param {(v: number|string) => void} f
 * @param {number|string} [vers]
 */
export function rangeeMouvements(l, choisi, f, vers = 0) {
  const el = h(
    'div.point-haut',
    { role: 'group', 'aria-label': X.jusquOu },
    ...Array.from({ length: PJ.totalDe(l) }, (_, i) => i + 1).map(k =>
      h(
        'button',
        {
          'aria-pressed': String(choisi === k),
          'aria-label': X.haut(k, PJ.totalDe(l), false),
          'data-k': String(k),
          on: { click: () => f(k) }
        },
        String(k)
      )
    )
  );
  requestAnimationFrame(() => {
    const c = /** @type {HTMLElement|null} */ (el.querySelector(`[data-k="${choisi || vers}"]`));
    if (c) el.scrollLeft = c.offsetLeft - el.offsetLeft - el.clientWidth / 2 + 20;
  });
  return el;
}

/**
 * Les blocs qui résistent : l'app propose une fois d'en faire des projets (bilan).
 * @param {string[]} ids
 * @param {(id: string) => string} nom
 * @param {() => void} apres
 */
export function carteProposition(ids, nom, apres) {
  const seuil = monReglage('essaisProjet'),
    l = ids.filter(i => PJ.aProposer(essaisDe(i), projetDe(i), seuil));
  if (!l.length) return null;
  const repondre = (/** @type {string} */ i, /** @type {boolean} */ oui) => async () => {
    await ecrireProjet(i, { propose: Date.now(), ...(oui ? { actif: true } : {}) });
    apres();
  };
  return h(
    'section.carte',
    { 'data-nom': 'proposer-projet', style: 'gap:8px' },
    h('h2', X.enFaire),
    h('p.petit', { style: 'margin:0' }, X.enFaireAide(seuil)),
    ...l.map(i =>
      h(
        'div.ligne-proposition',
        h('span.lib', h('b', nom(i)), h('span.petit', X.nEssais(essaisDe(i).length, 0))),
        h('button.btn.petit-btn', { on: { click: repondre(i, false) } }, X.non),
        h('button.btn.petit-btn.principal', { 'data-nom': 'oui-projet', on: { click: repondre(i, true) } }, X.oui)
      )
    )
  );
}

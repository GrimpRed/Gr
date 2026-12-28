// Un site, ses secteurs et ses lignes. Une voie ou un bloc de falaise est une « ligne » ; ses passages la désignent par « bloc
// », comme en salle.

import { jourMoisAn } from '../../noyau/dates.js';
import { COMMUNE, INCLINAISONS } from '../../noyau/echelles.js';
import { bilanLigne, estGrandeVoie } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { seNote } from '../../noyau/projet.js';
import { ajouter, changer, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { affiche } from '../commun/mesdonnees.js';
import { resumeLongueurs } from './longueurs.js';
import { phraseHaut as direPointHaut } from './projet.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {'voie'|'bloc'} Sorte */
/** @typedef {'ok'|'sec'|'echec'} Resultat */

const F = T.falaise;

const parOrdre = (/** @type {Element} */ a, /** @type {Element} */ b) =>
  Number(lire(a, 'ordre', 0)) - Number(lire(b, 'ordre', 0)) || a.id.localeCompare(b.id);

export const nomDe = (/** @type {Element|undefined} */ e) => (e ? String(lire(e, 'nom', '')) : '');

/** @param {Element} l @returns {Sorte} */
export const sorteDe = l => (String(lire(l, 'discipline', '')) === 'bloc' ? 'bloc' : 'voie');

/** Les sites, par ordre alphabétique. @param {boolean} [archives] avec ceux qui sont archivés */
export const mesSites = (archives = false) =>
  coffre
    .liste('site')
    .filter(s => archives || !lire(s, 'archive', false))
    .sort((a, b) => nomDe(a).localeCompare(nomDe(b), 'fr'));

/** @param {string} site */
export const secteursDuSite = site =>
  coffre
    .liste('secteur')
    .filter(s => lire(s, 'salle', '') === site)
    .sort(parOrdre);

/**
 * Les lignes du topo, dans l'ordre où elles ont été encodées.
 * @param {string} site
 * @param {boolean} [retirees]
 */
export const lignesDuSite = (site, retirees = false) =>
  coffre
    .liste('ligne')
    .filter(l => lire(l, 'salle', '') === site && Boolean(lire(l, 'archive', false)) === retirees)
    .sort(parOrdre);

/** Mes passages, rangés par ligne. @returns {Map<string, Element[]>} */
export function passagesParLigne() {
  /** @type {Map<string, Element[]>} */
  const m = new Map();
  for (const p of coffre.liste('passage'))
    if (p.carnet === monCarnet() && lire(p, 'falaise', false)) {
      const k = String(lire(p, 'bloc', ''));
      const l = m.get(k);
      if (l) l.push(p);
      else m.set(k, [p]);
    }
  return m;
}

/** @param {string} id */
export const passagesLigne = id => coffre.liste('passage').filter(p => p.carnet === monCarnet() && lire(p, 'bloc', '') === id);

export const projetDe = (/** @type {string} */ id) =>
  coffre.liste('projet').find(p => p.carnet === monCarnet() && lire(p, 'bloc', '') === id);

/** @param {string} id @param {'actif'|'etoile'} k */
export const marque = (id, k) => {
  const p = projetDe(id);
  return Boolean(p && lire(p, k, false));
};

/** @param {string} id @param {'actif'|'etoile'} k */
export async function basculerMarque(id, k) {
  const p = projetDe(id);
  if (p) await changer(p, { [k]: !lire(p, k, false) });
  else await ajouter('projet', { bloc: id, actif: false, etoile: false, [k]: true });
}

/** Nom d'une ligne : « Le Pilier », ou « 6b sans nom ». @param {Element} l */
export const nomLigne = l => nomDe(l) || `${lire(l, 'niveau', '') || '?'} ${F.sansNom}`;

/** La cote du topo sur fond de rocher. @param {Element} l */
export const pastilleCote = l => h('span.cote-ligne', String(lire(l, 'niveau', '')) || '?');

/** « 28 m · dévers · 12 dégaines ». @param {Element} l */
export const details = l =>
  estGrandeVoie(l)
    ? resumeLongueurs(l)
    : [
        Number(lire(l, 'longueur', 0)) ? F.metres(Number(lire(l, 'longueur', 0))) : '',
        lire(l, 'inclinaison', '') ? (INCLINAISONS[/** @type {'dalle'} */ (lire(l, 'inclinaison', ''))]?.nom.toLowerCase() ?? '') : '',
        Number(lire(l, 'degaines', 0)) ? F.nDegaines(Number(lire(l, 'degaines', 0))) : ''
      ]
        .filter(Boolean)
        .join(' · ');

/** @param {Element} l @param {ReturnType<typeof bilanLigne>} b */
export const phraseHaut = (l, b) =>
  estGrandeVoie(l) || b.fait || !b.essais || !seNote(l)
    ? ''
    : b.style === 'moulinette'
      ? ''
      : b.pointHaut === 'top'
        ? F.pointTop
        : direPointHaut(b.pointHaut, l);

/**
 * L'état d'une ligne, en un badge (un seul par ligne).
 * @param {Element} l
 * @param {ReturnType<typeof bilanLigne>} b
 */
export function badge(l, b) {
  if (b.fait) return h('span.etat-ligne.ok', b.style ? F.etats[b.style] : T.grandeVoie.faite);
  if (marque(l.id, 'actif')) return h('span.etat-ligne.projet', F.projetJour(b.jours));
  if (b.style === 'moulinette') return h('span.etat-ligne.moulinette', F.etats.moulinette);
  if ('longueurs' in b && b.essais) return h('span.etat-ligne', `${b.longueurs?.mieux} / ${b.longueurs?.sur}`);
  if (b.essais) return h('span.etat-ligne', `✗ ${b.essais}`);
  return marque(l.id, 'etoile') ? h('span.etat-ligne.etoile', F.etoile) : null;
}

/**
 * Une ligne du topo, à toucher. @param {Element} l @param {Element[]} ps ses passages @param {() => void} f
 * @param {{choisie?: boolean, secteur?: string}} [o] secteur : son nom, quand la liste mélange les secteurs
 */
export function boutonLigne(l, ps, f, o = {}) {
  const b = bilanLigne(l, ps);
  const sous = [o.secteur, details(l), phraseHaut(l, b) || (b.fait ? jourMoisAn(b.quand) : b.essais ? '' : F.jamais[sorteDe(l)])]
    .filter(Boolean)
    .join(' · ');
  return h(
    'button.ligne.ligne-topo',
    { 'aria-pressed': o.choisie === undefined ? undefined : String(o.choisie), on: { click: f } },
    pastilleCote(l),
    h('span.lib', nomLigne(l), h('span.petit', sous)),
    badge(l, b)
  );
}

/**
 * Tout le carnet, avant de dire « premier essai » ou « jamais essayée » : une voie s'essaie sur plusieurs années (Q246).
 * @param {HTMLElement} racine
 * @param {() => void} suite
 */
export function avecTout(racine, suite) {
  if (coffre.estToutOuvert()) return true;
  afficher(racine, h('section.ecran', h('div.verrou', h('p.aide', { role: 'status' }, T.attente))));
  coffre.toutOuvrir().then(suite);
  return false;
}

/**
 * Les cotes proposées dans un critère, avec une cote de départ raisonnable.
 * @param {Sorte} d
 * @param {string} cote
 */
export const coteDepart = (d, cote) =>
  COMMUNE[d].find(c => c === cote) ?? COMMUNE[d].find(c => c.toLowerCase() === cote.toLowerCase()) ?? (d === 'bloc' ? '6A' : '6a');

/**
 * En salle ou en falaise (critère de Cap, feu vert ; Q352).
 * @param {'salle'|'falaise'} lieu
 * @param {(l: 'salle'|'falaise') => void} f
 */
export const segLieu = (lieu, f) =>
  lieu !== 'falaise' && !affiche('falaise')
    ? h('span', { hidden: true })
    : h(
        'div.segments',
        { role: 'group', 'aria-label': F.ou },
        .../** @type {const} */ ([
          ['salle', F.enSalle],
          ['falaise', F.enFalaise]
        ]).map(([k, t]) => h('button', { 'aria-pressed': String(lieu === k), on: { click: () => f(k) } }, t))
      );

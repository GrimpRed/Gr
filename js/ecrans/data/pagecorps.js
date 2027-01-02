// Profil › Corps (1.12) : aujourd'hui, ce qui est à surveiller, la forme et la nuit en barres, les douleurs sur un an,
// les doigts (refait en 1.16, R82). Les tests sont dans Progrès.

import { douleursSurUnAn } from '../../noyau/barres.js';
import { date, moisAnnee } from '../../noyau/dates.js';
import { FORME } from '../../noyau/forme.js';
import { lire } from '../../noyau/modele.js';
import { suitesEnCours } from '../../noyau/surveiller.js';
import { T } from '../../textes.js';
import { h, picto } from '../commun/dom.js';
import { affiche, douleursDites, mesDouleurs, mesEpisodes, touteLaCarriere } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { calendrierBarres, enHeures, moyenneDite } from '../corps/barresjour.js';
import { resumeDoigts } from '../corps/doigtscommun.js';
import { carteDoigtsDurs } from '../corps/doigtsdurs.js';
import { pointsJour } from '../corps/etat.js';
import { cleDuJour, jourDe, panneauForme, zoneCote, zoneDite } from '../corps/jourcommun.js';
import { douleurMax, panneauNuit, toucherDouleur } from '../corps/monjour.js';
import { carteSurveiller } from '../plan/recos.js';
import { ecrans } from '../registre.js';

const D = T.data;
const M = T.moi;
const J = T.jour;
const E_ = T.etat;

/** @param {HTMLElement} racine @param {{revenir: () => void}} nav @returns {Array<Node|false|null>} */
export function pageCorps(racine, nav) {
  const sante = () => ecrans.ecranSante(racine, nav.revenir),
    etatEcran = () => ecrans.ecranEtat(racine, nav.revenir);
  touteLaCarriere('.ecran[data-onglet="outils"] [data-page="corps"]', nav.revenir); // un an de douleurs, même en janvier
  const forme = pointsJour('forme', 28),
    nuit = pointsJour('nuit', 28),
    heures = pointsJour('heures', 28);
  const sorte = heures.length ? 'heures' : 'nuit',
    nuits = heures.length ? heures : nuit;
  const cours = suitesEnCours(mesDouleurs()),
    eps = mesEpisodes(),
    doigts = affiche('doigts') ? resumeDoigts() : null;
  const jm = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'long' });
  const quatreSemaines = (
    /** @type {'forme'|'nuit'|'heures'} */ k,
    /** @type {string} */ titre,
    /** @type {string} */ sous,
    /** @type {Array<{t: number, v: number}>} */ p
  ) =>
    h(
      'button.carte.carte-sujet',
      { 'data-nom': k === 'forme' ? 'carte-etat' : 'carte-nuit', on: { click: etatEcran } },
      h('span.ligne-titre-carte', h('b', titre), h('span.petit-lien', sous, h('span.fleche', { 'aria-hidden': 'true' }, ' ›'))),
      p.length ? calendrierBarres(k, p, titre) : h('span', M.etatVide)
    );
  return [
    aujourdhui(nav.revenir),
    carteSurveiller(racine, nav.revenir, s => (s.sujet === 'douleur' ? sante() : etatEcran())),
    quatreSemaines('forme', E_.forme, E_.echelleForme, forme),
    quatreSemaines(sorte, E_.nuit, nuits.length ? moyenneDite(sorte, nuits) : '', nuits),
    h(
      'section.carte',
      { 'data-nom': 'carte-sante' },
      ...anDeDouleurs(),
      ...cours.map(s => {
        const d = s.notes[s.notes.length - 1];
        return h(
          'button.ligne-signe',
          { on: { click: sante } },
          h('span.lib', h('b', zoneCote(d)), h('span.petit', D.depuisLe(jm(Number(lire(s.notes[0], 'heure', 0)))))),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        );
      }),
      ...eps.slice(0, 3).map(e => {
        const deb = Number(lire(e, 'debut', 0)),
          fin = Number(lire(e, 'fin', 0));
        return h(
          'button.ligne-signe',
          { on: { click: () => ecrans.ficheEpisode(racine, e.id, nav.revenir) } },
          h(
            'span.lib',
            h('b', String(lire(e, 'titre', ''))),
            h('span.petit', fin ? D.finie(date(deb, { month: 'long' }), moisAnnee(fin)) : D.depuisLe(jm(deb)))
          ),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        );
      }),
      h(
        'button.ligne-signe',
        { 'data-nom': 'toute-sante', on: { click: sante } },
        h(
          'span.lib',
          h('b', cours.length || eps.length ? D.touteMaSante : M.santeVide.replace('.', '')),
          h('span.petit', D.touteMaSanteAide)
        ),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      doigts &&
        h(
          'button.ligne-signe',
          { 'data-nom': 'carte-doigts', on: { click: () => ecrans.ecranDoigts(racine, nav.revenir) } },
          h('span.lib', h('b', T.doigts.titre), h('span.petit', doigts.phrase)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
    ),
    carteDoigtsDurs(nav.revenir)
  ];
}

/** Aujourd'hui : forme, nuit et douleur, chacune à sa couleur ; toucher pour noter ou changer. @param {() => void} revenir */
function aujourdhui(revenir) {
  const cle = cleDuJour(),
    j = jourDe(cle),
    n = (/** @type {string} */ k) => (j ? Number(lire(j, k, 0)) : 0),
    f = n('forme'),
    q = n('nuit'),
    hrs = n('heures'),
    mal = douleurMax();
  const une = (
    /** @type {string} */ nom,
    /** @type {string} */ titre,
    /** @type {string} */ val,
    /** @type {string} */ sous,
    /** @type {Record<string, string>} */ a,
    /** @type {() => void} */ toucher
  ) => h('button.case-corps', { 'data-nom': nom, ...a, on: { click: toucher } }, h('span', titre), h('b', val), sous && h('span', sous));
  return h(
    'section.carte.deuxieme',
    { 'data-nom': 'corps-aujourdhui' },
    h('h2', D.aujourdhuiMaj),
    h(
      'div.trois-cases',
      une(
        'corps-forme',
        J.forme,
        f ? J.formes[/** @type {'1'} */ (String(f))] : '+',
        f ? '' : D.aNoter,
        f ? { style: `background:${FORME[f - 1].fond}`, class: 'pleine' } : {},
        () => panneauForme(cle, revenir)
      ),
      une(
        'corps-nuit',
        J.nuit,
        hrs ? enHeures(hrs) : q ? J.surCinq(q) : '+',
        q ? J.qualites[q - 1].toLowerCase() : hrs ? '' : D.aNoter,
        q || hrs ? { class: 'nuit' } : {},
        () => panneauNuit(cle, revenir)
      ),
      une('corps-douleur', J.douleur, mal ? J.surDix(mal) : J.aucuneMaj, '', { class: mal ? 'mal' : 'bien' }, () => toucherDouleur(revenir))
    )
  );
}

/** Au plus tant de lignes : le reste se lit dans l'historique. */
const MAX_ZONES = 6;

/** « Douleurs sur un an » : une ligne par endroit, une case par mois ; sans douleur, seulement le titre de la carte. */
function anDeDouleurs() {
  const { mois, lignes } = douleursSurUnAn(douleursDites());
  if (!lignes.length) return [h('h2', D.maSante)];
  return [
    h('h2', h('span.signe-mal', picto(ICO.eclair, { taille: 17, plein: true, trait: 1.5 })), D.douleursAn),
    h(
      'div.an-douleurs',
      { role: 'img', 'aria-label': D.douleursAn },
      h('span'),
      ...mois.map(t => h('span', date(t, { month: 'long' }).slice(0, 1).toUpperCase())),
      ...lignes.slice(0, MAX_ZONES).flatMap(l => [h('b', zoneDite(l.zone, l.cote)), ...l.mois.map(x => h('i', { class: x ? 'mal' : '' }))])
    ),
    h('span.petit', `${D.douleursAnAide}${lignes.length > MAX_ZONES ? ` ${D.autresZones(lignes.length - MAX_ZONES)}.` : ''}`)
  ];
}

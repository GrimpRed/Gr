// Qui je suis (1.12) : la carte de l'athlète et son prochain but, en tête de Profil ; un bandeau court en haut de Ma journée.

import { avancement, etatObjectif, saisonDe } from '../../noyau/cap.js';
import { date, joursEntre } from '../../noyau/dates.js';
import { COMMUNE } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as N from '../../noyau/stats.js';
import { T } from '../../textes.js';
import { butDeSaison, contexte } from '../cap/capcommun.js';
import { h, picto } from '../commun/dom.js';
import { petiteMarche } from '../commun/graphes.js';
import { affiche, groupeDe, mesObjectifs, moisSaison, monProfil } from '../commun/mesdonnees.js';
import { crayon, ICO } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { analyse } from './analyse.js';
import { phraseCoachs } from './coachcommun.js';
import { maCouleur, maPhrase, mettrePhoto, panneauMaCarte } from './macarte.js';
import { connues } from './niveau.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {{revenir: () => void, effacer: () => Promise<void>}} Nav */

const D = T.data;
const M = T.moi;
const S = T.stats;

/** La cloche de « n à régler ». */
const CLOCHE = 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4';

/** Le but à montrer : celui de la saison, sinon le plus proche. */
function prochainBut() {
  const x = contexte(),
    vivant = (/** @type {Element|undefined} */ o) => Boolean(o && ['encours', 'aconfirmer', 'nonevalue'].includes(etatObjectif(o, x)));
  const b = butDeSaison(saisonDe(Date.now(), moisSaison()));
  const o = vivant(b)
    ? b
    : (mesObjectifs()
        .filter(y => vivant(y) && groupeDe(y) !== 'vision')
        .sort((p, q) => (Number(lire(p, 'echeance', 0)) || 9e15) - (Number(lire(q, 'echeance', 0)) || 9e15))[0] ??
      mesObjectifs().find(vivant));
  return o ? { o, a: avancement(o, x) } : null;
}

/**
 * Qui je suis : photo, depuis quand, avec qui, mes niveaux.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 */
export function carteAthlete(racine, nav) {
  const x = analyse(),
    connus = connues(x);
  const profil = monProfil(),
    prenom = profil ? String(lire(profil, 'prenom', '')) : '',
    photo = profil ? String(lire(profil, 'photo', '')) : '';
  const dg = profil ? String(lire(profil, 'debutGrimpe', '')) : '',
    debut = /^\d{4}-\d{2}$/.test(dg) ? dg.split('-').map(Number) : null,
    d = new Date();
  const mois = debut ? (d.getFullYear() - debut[0]) * 12 + d.getMonth() + 1 - debut[1] : -1;
  const infos = () => ecrans.afficherReglages(racine, { retour: nav.revenir, effacer: nav.effacer }, 'profil');
  const dehors = connus.some(k => k.lieu === 'falaise'),
    de = N.periodeDe('3m', x.faits[0]?.t ?? 0).de;
  const coach = affiche('coachs') ? phraseCoachs() : '';
  const phrase = maPhrase(),
    carte = () => panneauMaCarte(nav.revenir, infos);
  return h(
    'section.carte-athlete',
    { 'data-nom': 'athlete', class: `moi-${maCouleur()}` },
    // 1.11 (RS42) : un bandeau à sa couleur ; ✎ change la couleur, la photo et la phrase
    h(
      'div.bandeau-athlete.relief',
      h(
        'button.initiale-moi',
        {
          'aria-label': photo ? M.photoChanger : M.photoMettre,
          'data-nom': 'photo',
          on: { click: photo ? carte : () => void mettrePhoto(nav.revenir) }
        },
        photo ? h('img', { src: photo, alt: '' }) : (prenom || M.sansPrenom).slice(0, 1).toUpperCase()
      ),
      h(
        'span.qui-athlete',
        h('b.nom-moi', prenom || M.sansPrenom),
        mois >= 0 && h('span', M.grimpeDepuis(mois)),
        coach && h('span', coach),
        phrase && h('span.phrase-moi', M.guillemets(phrase))
      ),
      crayon(M.maCarte, carte)
    ),
    mois < 0 && !coach && h('button.btn', { 'data-nom': 'infos', on: { click: infos } }, D.completer),
    connus.length > 0 &&
      h(
        'div.niveaux-athlete',
        { 'data-nom': 'niveaux' },
        ...connus.map(k => {
          const c = x.chrono(k.d, k.lieu),
            r = N.connuA(c, Date.now()),
            g = N.crans(c, de, Date.now()) ?? 0,
            dur = N.plusDur(x.notes, k.d, k.lieu),
            lib = dehors && k.lieu === 'salle' ? D.enSalle(k.lib) : k.lib,
            tenu = r >= 0 ? `${D.tenuCourt(COMMUNE[k.d][r])} · ${D.crans3mois(g)}` : D.pasTenu;
          // 1.16 (R78) : à la couleur de l'activité, avec la marche du niveau tenu depuis le début
          return h(
            'button.niveau-moi',
            {
              class: k.classe,
              'data-niveau': `${k.d}-${k.lieu}`,
              'aria-label': `${S.monNiveau}, ${lib} : ${dur?.cote ?? ''}, ${tenu}`,
              on: { click: () => ecrans.ecranNiveau(racine, nav.revenir) }
            },
            h('span', lib),
            h('b', dur?.cote ?? ''),
            h('span', tenu),
            c.pas.length > 0 && petiteMarche(N.etatNiveau(c, c.pas[0].t, Date.now()).courbe)
          );
        })
      )
  );
}

/**
 * Mon prochain but, en violet : ce qui compte pour l'athlète.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 */
export function carteMonBut(racine, nav) {
  const but = prochainBut(),
    fin = but ? Number(lire(but.o, 'echeance', 0)) : 0,
    sem = fin ? Math.ceil(joursEntre(Date.now(), fin) / 7) : 0;
  const compte =
    !but || !but.a.evalue
      ? ''
      : but.a.criteres.length === 1
        ? but.a.criteres[0].compte
        : `${but.a.criteres.filter(c => c.atteint).length} / ${but.a.criteres.length}`;
  return h(
    'section.carte.carte-auber.relief.mon-but',
    { 'data-nom': 'mon-but' },
    h('h2', D.monBut),
    but
      ? h(
          'button.but-athlete',
          { 'data-nom': 'prochain-but', on: { click: () => ecrans.ficheObjectif(racine, but.o.id, nav.revenir) } },
          h(
            'span.ligne-but',
            picto(ICO.drapeau, { taille: 17, trait: 2.2 }),
            h('b.lib', String(lire(but.o, 'titre', '')) || T.cap.nouvelTitre),
            compte && h('b', compte)
          ),
          but.a.evalue &&
            h('span.barre-obj', { 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(Math.min(1, but.a.part) * 100)}%` })),
          fin > 0 &&
            h(
              'span',
              D.avantLe(
                date(fin, {
                  day: 'numeric',
                  month: 'long',
                  ...(new Date(fin).getFullYear() > new Date().getFullYear() + 1 ? { year: 'numeric' } : {})
                }),
                sem
              )
            )
        )
      : h(
          'button.but-athlete',
          { 'data-nom': 'premier-but', on: { click: () => ecrans.editeurObjectif(racine, nav.revenir) } },
          h(
            'span.ligne-but',
            picto(ICO.drapeau, { taille: 17, trait: 2.2 }),
            h('b.lib', D.premierBut),
            h('b.plus-but', { 'aria-hidden': 'true' }, '+')
          )
        )
  );
}

/** La première lettre du prénom. @param {string} prenom */
const initiale = prenom => prenom.slice(0, 1).toUpperCase();

/** Mon initiale sur ma couleur, pour la barre du bas ; jamais la photo. null sans prénom : le dessin habituel. */
export function monInitiale() {
  const p = monProfil(),
    prenom = p ? String(lire(p, 'prenom', '')) : '';
  return prenom ? h('span.rond-moi', { 'aria-hidden': 'true', class: `moi-${maCouleur()}` }, initiale(prenom)) : null;
}

/**
 * Le bandeau de Ma journée : photo ou initiale, prénom, phrase ; il ouvre Profil. La cloche dit combien de choses sont à régler,
 * jamais lesquelles.
 * @param {() => void} ouvrir
 * @param {number} aRegler
 * @param {() => void} regler
 */
export function bandeauMoi(ouvrir, aRegler, regler) {
  const p = monProfil(),
    prenom = (p ? String(lire(p, 'prenom', '')) : '') || M.sansPrenom,
    photo = p ? String(lire(p, 'photo', '')) : '',
    phrase = maPhrase();
  return h(
    'div.bandeau-court.relief',
    { class: `moi-${maCouleur()}` },
    h(
      'button.vers-profil',
      { 'data-nom': 'bandeau-moi', on: { click: ouvrir } },
      h('span.rond-moi', photo ? h('img', { src: photo, alt: '' }) : initiale(prenom)),
      h('span.qui-court', h('b', prenom), phrase && h('span', M.guillemets(phrase))),
      !aRegler && h('span.fleche', { 'aria-hidden': 'true' }, '›')
    ),
    aRegler > 0 &&
      h(
        'button.a-regler',
        { 'data-nom': 'rappels', 'aria-label': T.plan.aRegler(aRegler), on: { click: regler } },
        picto(CLOCHE, { taille: 21, trait: 2.1 }),
        h('b.nombre-regler', String(aRegler))
      )
  );
}

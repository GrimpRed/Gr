// Cap (Gᴿ 0.3, D15, D16, toile page 23) : où l'athlète va, sur des années.
// 1.6 (Q469, Q474, toile page 32, W18) : une seule page, quatre groupes rangés d'après la date (Un jour, Dans 3 à 5 ans, Cette
// saison, Ce cycle), chacun avec sa durée à régler, et « Construire mon programme ». La saison (W19) s'ouvre depuis Plan › Cycles.
// Fiche d'un objectif (Cap2), Nouvel objectif (Cap3, critères selon la sorte, Q264),
// Construire la saison (Cap5, Q265 : à rebours, cycles « à construire », Q267.2 et Q267.3).

import * as K from '../../noyau/cap.js';
import { date, JOUR, jourMois } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { sousObjectif } from '../commun/activite.js';
import { h, picto } from '../commun/dom.js';
import { bornesCap, dureesCap, groupeDe, mesObjectifs, monProfil } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { ecrans } from '../registre.js';
import { barre, confirmerAtteint, contexte, majObjectifs, nomGroupe, servis, titreDe } from './capcommun.js';
import { panneauRelier } from './relier.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {{revenir: () => void}} Nav */

const K_ = T.cap;

/** Ce qui est déplié, gardé tant que l'app tourne. */
const etat = { passes: false };

/**
 * La page Cap de Data (1.7, R42) : seulement son contenu, sous l'en-tête de Data.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {Array<HTMLElement|false|null>}
 */
export function ongletCap(racine, nav) {
  majObjectifs()
    .then(c => {
      if (c && document.querySelector('.ecran[data-onglet="data"] [data-page="cap"]')) nav.revenir();
    })
    .catch(() => {});
  return vueObjectifs(racine, nav);
}

/**
 * Toucher ouvre, appui long fait autre chose (relier).
 * @param {HTMLElement} el
 * @param {() => void} court
 * @param {() => void} long
 */
function toucherOuAppuyer(el, court, long) {
  let minuterie = 0,
    longFait = false;
  el.addEventListener('pointerdown', () => {
    longFait = false;
    minuterie = window.setTimeout(() => {
      longFait = true;
      long();
    }, 550);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => clearTimeout(minuterie));
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('click', () => {
    if (!longFait) court();
    longFait = false;
  });
  return el;
}

/**
 * Une carte d'objectif.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {Element} o
 * @param {ReturnType<typeof contexte>} x
 */
function carteObjectif(racine, nav, o, x) {
  const e = K.etatObjectif(o, x),
    a = K.avancement(o, x),
    sert = servis(o),
    fin = Number(lire(o, 'echeance', 0));
  // un seul critère : son compte (« 2 / 3 ») ; plusieurs : combien sont remplis
  const compte = !a.evalue
    ? ''
    : a.criteres.length === 1
      ? a.criteres[0].compte
      : `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}`;
  const quand = [
    fin
      ? date(fin, {
          day: 'numeric',
          month: 'long',
          ...(new Date(fin).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {})
        })
      : '',
    ['avenir', 'aconfirmer', 'nonevalue'].includes(e) && groupeDe(o) !== 'vision' ? K_.etats[e] : ''
  ]
    .filter(Boolean)
    .join(' · ');
  const b = h(
    'button.carte-obj',
    { class: `${groupeDe(o)} ${e}`, 'data-nom': 'objectif', 'aria-label': `${titreDe(o)} · ${K_.etats[e]}` },
    h(
      'span.tete-obj',
      h('b.titre-obj', titreDe(o)),
      compte && h('b.compte-obj', compte),
      h('span.fleche-obj', { 'aria-hidden': 'true' }, '›')
    ),
    a.evalue && barre(a.part, e),
    // 1.13 (R65) : ce que l'objectif sert à gauche, sa date à droite
    (quand || sert.length > 0) &&
      h('span.sous-obj', quand && h('span.quand-obj', quand), sert.length > 0 && h('span.sert-obj', K_.pour(sert.map(titreDe).join(' · '))))
  );
  return toucherOuAppuyer(
    b,
    () => ecrans.ficheObjectif(racine, o.id, nav.revenir),
    () => panneauRelier(o, nav.revenir)
  );
}

/**
 * Jusqu'où va un groupe : une boîte à toucher, pour régler sa durée (Red).
 * @param {K.Horizon} g
 * @param {() => void} apres
 */
function boutonDuree(g, apres) {
  if (g === 'vision' || g === 'semaine') return h('span.petit', g === 'vision' ? K_.sansDate : '');
  const b = bornesCap(),
    t =
      g === 'cycle'
        ? K_.jusquA(jourMois(b.cycle - JOUR / 2))
        : g === 'saison'
          ? K_.jusquA(
              date(b.saison - JOUR / 2, {
                day: 'numeric',
                month: 'short',
                ...(new Date(b.saison - JOUR / 2).getFullYear() > new Date().getFullYear() + 1 ? { year: 'numeric' } : {})
              })
            )
          : K_.jusquEn(new Date(b.annees).getFullYear());
  return h(
    'button.btn-duree',
    { 'data-nom': `duree-${g}`, 'aria-label': `${K_.dureeDe(nomGroupe(g))} : ${t}`, on: { click: () => reglerDuree(g, apres) } },
    t,
    h('span', { 'aria-hidden': 'true' }, ' ›')
  );
}

/** @param {K.Horizon} g @param {() => void} apres */
function reglerDuree(g, apres) {
  const d = dureesCap(),
    titre = K_.dureeDe(nomGroupe(g));
  const garder = async (/** @type {Partial<K.Durees>} */ v) => {
    const p = monProfil(),
      n = K.lireDurees({ ...d, ...v });
    if (p) await changer(p, { dureesCap: n });
    else await ajouter('profil', { dureesCap: n });
    apres();
  };
  if (g === 'annees')
    roue(
      titre,
      [
        { valeurs: nombres(1, 19, 1, K_.nAns), choix: d.de },
        { valeurs: nombres(2, 20, 1, K_.nAns), choix: d.a }
      ],
      ([de, a]) => garder({ de: Number(de), a: Number(a) }),
      { entetes: [K_.deEntete, K_.aEntete], aide: K_.dureesAide }
    );
  else if (g === 'saison')
    roue(
      titre,
      [{ valeurs: [{ v: 0, t: K_.finSaison }, ...nombres(4, 24, 1, K_.nMois)], choix: d.saison }],
      ([v]) => garder({ saison: Number(v) }),
      { aide: K_.dureesAide }
    );
  else
    roue(titre, [{ valeurs: nombres(1, 6, 1, K_.nMois), choix: d.cycle }], ([v]) => garder({ cycle: Number(v) }), { aide: K_.dureesAide });
}

/**
 * Les objectifs en cours et à venir, dans leur groupe ; les passés (atteints, non atteints, abandonnés) repliés en bas.
 * @param {HTMLElement} racine @param {Nav} nav
 */
function vueObjectifs(racine, nav) {
  const tous = mesObjectifs(),
    x = contexte();
  const construire = h(
    'button.btn.principal',
    { 'data-nom': 'construire-programme', on: { click: () => ecrans.ecranProgramme(racine, nav.revenir) } },
    T.programme.titre
  );
  if (!tous.length)
    return [
      h(
        'section.vide',
        { 'data-nom': 'cap-vide' },
        picto('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z', { taille: 30 }),
        h('strong', K_.videTitre),
        h('span', K_.vide),
        h('button.btn', { on: { click: () => ecrans.editeurObjectif(racine, nav.revenir) } }, K_.premier)
      ),
      construire
    ];
  const vivants = tous.filter(o => ['aconfirmer', 'encours', 'avenir', 'nonevalue'].includes(K.etatObjectif(o, x)));
  const aConf = K.aConfirmer(tous, x),
    passes = tous.filter(o => !vivants.includes(o));
  const ordre = (/** @type {Element} */ a, /** @type {Element} */ b) =>
    (Number(lire(a, 'echeance', 0)) || 9e15) - (Number(lire(b, 'echeance', 0)) || 9e15);
  return [
    aConf.length > 0 && blocAConfirmer(racine, nav, aConf),
    ...K.HORIZONS.map(g => {
      const l = vivants.filter(o => groupeDe(o) === g).sort(ordre);
      if (!l.length) return null;
      return h(
        'section.carte.groupe-cap',
        { class: g, 'data-horizon': g },
        h('h2', nomGroupe(g), boutonDuree(g, nav.revenir)),
        ...l.map(o => carteObjectif(racine, nav, o, x))
      );
    }).filter(y => y !== null),
    vivants.length > 0 ? null : h('p.aide', K_.aucunVivant),
    construire,
    passes.length > 0 &&
      h(
        'section.repli',
        { 'data-nom': 'objectifs-passes', ...(etat.passes ? { 'open-repli': true } : {}) },
        h(
          'button.tete',
          {
            'aria-expanded': String(etat.passes),
            on: {
              click: () => {
                etat.passes = !etat.passes;
                nav.revenir();
              }
            }
          },
          h('span', { style: 'color:var(--gris)', 'aria-hidden': 'true' }, etat.passes ? '▾' : '▸'),
          h('span', { style: 'flex:1' }, K_.passes),
          h('span.resume', String(passes.length))
        ),
        etat.passes && h('div.corps-repli', ...groupesPasses(racine, nav, passes, x))
      ),
    vivants.length > 1 && h('p.petit', { style: 'margin:0' }, K_.aideCarte)
  ];
}

/**
 * « Atteint ? Confirmer » (1.0, Q307) : les objectifs dont tous les critères sont remplis attendent
 * l'accord de l'athlète ; rien n'est marqué sans lui.
 * @param {HTMLElement} racine @param {Nav} nav @param {Element[]} l
 */
function blocAConfirmer(racine, nav, l) {
  return h(
    'section.carte-auber.a-confirmer.relief',
    { 'data-nom': 'a-confirmer' },
    ...l.flatMap(o => [
      h('span.sur-titre', K_.objectifAtteintQ),
      h('b.nom-atteint', titreDe(o)),
      h('span.sur-titre', sousObjectif(o)),
      h(
        'div.rangee',
        h('button.btn', { on: { click: () => ecrans.ficheObjectif(racine, o.id, nav.revenir) } }, K_.voir),
        h(
          'button.btn.principal',
          {
            'data-nom': 'confirmer-atteint',
            on: {
              click: async () => {
                await confirmerAtteint(o);
                ecrans.ecranAtteint(racine, o.id, nav.revenir, () => ecrans.ficheObjectif(racine, o.id, nav.revenir));
              }
            }
          },
          K_.confirmer
        )
      )
    ]),
    h('span.sur-titre', K_.aConfirmerAide)
  );
}

/**
 * Les objectifs passés, par état.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {Element[]} passes
 * @param {ReturnType<typeof contexte>} x
 */
function groupesPasses(racine, nav, passes, x) {
  /** @type {K.EtatObjectif[]} */
  const ordre = ['atteint', 'nonatteint', 'abandonne'];
  return ordre
    .map(e => {
      const l = passes
        .filter(o => K.etatObjectif(o, x) === e)
        .sort((a, b) => (Number(lire(b, 'echeance', 0)) || 9e15) - (Number(lire(a, 'echeance', 0)) || 9e15));
      if (!l.length) return null;
      return h(
        'div',
        { 'data-etat': e },
        h('span.etiquette', `${K_.groupes[e]} · ${l.length}`),
        h(
          'div.lignes.lignes-plates',
          ...l.map(o => {
            const a = K.avancement(o, x);
            const fini = Number(lire(o, 'atteintLe', 0));
            return h(
              'button.ligne',
              { on: { click: () => ecrans.ficheObjectif(racine, o.id, nav.revenir) } },
              h(
                'span.lib',
                titreDe(o),
                h(
                  'span.petit',
                  [sousObjectif(o), fini ? K_.atteintLe(date(fini, { day: 'numeric', month: 'short', year: 'numeric' })) : '']
                    .filter(Boolean)
                    .join(' · ')
                )
              ),
              a.evalue && e !== 'atteint' && h('span.val', `${Math.round(a.part * 100)} %`),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            );
          })
        )
      );
    })
    .filter(/** @returns {y is HTMLElement} */ y => y !== null);
}

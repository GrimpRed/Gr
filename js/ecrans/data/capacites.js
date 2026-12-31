// Capacités et batterie de tests (Gᴿ 1.1, Q237, Q273, toile pages 24 et 25, Moi2 et Out2).
// Le profil compare l'athlète à lui-même ; chaque qualité montre son test, sa valeur, celle d'avant et sa
// tendance ; la batterie se modifie entièrement et accueille des tests à soi.

import { AUTO, ecrire, memeNom, part, profil, QUALITES, tendance, valeurs } from '../../noyau/capacites.js';
import { date, depuisIso, iso, JOUR, jourMoisAn } from '../../noyau/dates.js';
import { parQualite } from '../../noyau/fiches.js';
import { lire } from '../../noyau/modele.js';
import { statut } from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { pastilleMot } from '../commun/activite.js';
import { afficher, h, panneau } from '../commun/dom.js';
import { radar } from '../commun/graphes.js';
import { mesExercices, mesMesures, mesPrevues, mesSeances, mesTests, touteLaCarriere } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { avantTests, nouvelleJourneeTests, prevoirTests } from './journeetests.js';

/** @typedef {import('../../noyau/capacites.js').Test} Test */

const C = T.capacites;

const B = T.batterie;

const etat = { vue: /** @type {'profil'|'qualite'|'historique'} */ ('profil') };

/** Le nom court d'une ligne d'auto-évaluation. @param {string} n */
export const court = n => T.tests.autoLignes[/** @type {'Lecture · auto-évaluation'} */ (n)]?.[0] ?? n;

/** Le radar du profil. @param {Test[]} tests @param {number} [taille] */
export function dessinProfil(tests, taille) {
  return radar(
    profil(tests, mesMesures()).map(p => ({ lib: C.qualites[p.qualite], part: p.part, avant: p.avant })),
    C.profilAria,
    { taille }
  );
}

/** La prochaine journée tests prévue. */
export const prochaineJournee = () =>
  mesPrevues()
    .filter(p => String(lire(p, 'activite', '')) === 'tests' && ['aujourdhui', 'avenir'].includes(statut(p, mesSeances())))
    .sort((a, b) => Number(lire(a, 'jour', 0)) - Number(lire(b, 'jour', 0)))[0];

/**
 * @param {HTMLElement} racine @param {() => void} retour @param {(id: string) => void} ouvrirSeance
 */
export function ecranCapacites(racine, retour, ouvrirSeance) {
  const ici = () => ecranCapacites(racine, retour, ouvrirSeance);
  touteLaCarriere('[data-nom="capacites"]', ici);
  const tests = mesTests();
  const mesures = mesMesures();
  const avecValeurs = tests.map(t => ({ t, vs: valeurs(t.nom, mesures) }));
  const autos = AUTO.map(a => ({ a, vs: valeurs(a.nom, mesures) }));
  const p = profil(tests, mesures);
  const travail = parQualite(mesExercices(), Date.now() - 91 * JOUR);
  const derniere = Math.max(
    0,
    ...avecValeurs.flatMap(x => x.vs.map(v => v.date)),
    ...autos.flatMap(x => x.vs.map(v => v.date)),
    ...mesures.map(m => Number(lire(m, 'date', 0)))
  );

  /**
   * Une ligne « nom, mot, barre, valeur, avant ».
   * @param {string} nom
   * @param {Array<{v: number}>} vs
   * @param {string} unite
   * @param {'haut'|'bas'} sens
   * @param {() => void} f
   * @param {number} [sur5]
   */
  const ligneValeur = (nom, vs, unite, sens, f, sur5) => {
    // 1.9 (PB1) : la valeur à laquelle le mot compare
    const l = vs.map(x => x.v),
      v = l.at(-1),
      n = Math.min(4, l.length),
      av = l.length > 1 ? l.at(-n) : undefined;
    const ec = (/** @type {number} */ x) => (sur5 ? `${x} / 5` : ecrire(x, unite));
    return h(
      'button.ligne-capacite',
      { on: { click: f } },
      h(
        'span.tete-capacite',
        h('span.lib', nom),
        v === undefined ? h('span.petit', C.aucuneValeur) : pastilleMot(tendance(vs, sens).mot),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      v !== undefined &&
        h(
          'span.barre-capacite',
          h('span.barre-obj.tests', h('span', { style: `width:${Math.round((sur5 ? v / 5 : part(v, l, sens)) * 100)}%` })),
          h('b', ec(v)),
          av !== undefined && h('span.petit', n > 2 ? C.ilYaTests(ec(av), n - 1) : C.avant(ec(av)))
        )
    );
  };
  const parQual = () =>
    QUALITES.map(q => {
      const ts = avecValeurs.filter(x => x.t.qualite === q && (x.t.actif || x.vs.length));
      const as = autos.filter(x => x.a.qualite === q);
      if (!ts.length && !as.length) return null;
      const vides = !ts.some(x => x.vs.length) && !as.some(x => x.vs.length);
      return h(
        'section.carte',
        { class: vides ? 'grise' : '', style: 'gap:4px' },
        h(
          'div.ligne-titre-carte',
          h('b', C.qualites[q]),
          travail[q]
            ? h(
                'button.btn.petit-btn.discret',
                { on: { click: () => ecrans.ecranBibliotheque(racine, ici, { qualite: q }) } },
                C.travail(travail[q])
              )
            : null
        ),
        ...ts.map(({ t, vs }) => ligneValeur(t.nom, vs, t.unite, t.sens, () => ecrans.ficheTest(racine, t.cle, ici))),
        ...as.map(({ a, vs }) => ligneValeur(court(a.nom), vs, '/ 5', 'haut', () => ecrans.ficheTest(racine, a.nom, ici), 5))
      );
    });
  const historique = () => {
    /** @type {Map<string, Array<{nom: string, v: string, t: number}>>} */
    const jours = new Map();
    for (const { t, vs } of avecValeurs)
      for (const v of vs) {
        const k = iso(v.date);
        jours.set(k, [...(jours.get(k) ?? []), { nom: t.nom, v: ecrire(v.v, t.unite), t: v.date }]);
      }
    for (const { a, vs } of autos)
      for (const v of vs) {
        const k = iso(v.date);
        jours.set(k, [...(jours.get(k) ?? []), { nom: court(a.nom), v: `${v.v} / 5`, t: v.date }]);
      }
    // 1.2 (Q344) : les valeurs d'un test renommé ou supprimé restent lisibles ici, sous leur ancien nom
    const connus = [...tests.map(t => t.nom), ...AUTO.map(a => a.nom)];
    for (const m of mesures) {
      const nom = String(lire(m, 'test', '')),
        t = Number(lire(m, 'date', 0));
      if (!nom || !t || connus.some(c => memeNom(c, nom))) continue;
      const k = iso(t);
      jours.set(k, [
        ...(jours.get(k) ?? []),
        { nom: `${nom} (${B.ancienTest})`, v: ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', ''))), t }
      ]);
    }
    return [...jours]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([k, l]) =>
        h(
          'section.carte',
          { style: 'gap:6px' },
          h('b', jourMoisAn(depuisIso(k))),
          ...l.map(x => h('div.ligne-resultat', h('span', x.nom), h('b', x.v)))
        )
      );
  };
  const vide = h('section.vide', h('b', C.vide), h('span', C.videAide));
  const prochaine = prochaineJournee();
  const corps = !derniere
    ? [vide]
    : etat.vue === 'historique'
      ? historique()
      : [
          etat.vue === 'profil' &&
            h(
              'section.carte.centre',
              dessinProfil(tests, 340),
              p.filter(x => x.part !== null).length < 3 && h('b', C.profilVide),
              h('p.petit', { style: 'margin:0' }, C.legende),
              h(
                'button.btn.petit-btn.discret',
                { on: { click: () => panneau(T.aide.commentCalcule, () => [h('p', { style: 'margin:0;line-height:1.5' }, C.calcul)]) } },
                `ⓘ ${T.aide.commentCalcule}`
              )
            ),
          ...(etat.vue === 'qualite' ? parQual() : [])
        ];
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'capacites', 'data-ecran': `capacites|${etat.vue}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', C.titre), derniere && h('span.sous-titre', T.moi.dernierTest(jourMoisAn(derniere))))
      ),
      h(
        'div.contenu',
        h(
          'div.segments',
          { role: 'group', 'aria-label': C.titre },
          .../** @type {const} */ (['profil', 'qualite', 'historique']).map(k =>
            h(
              'button',
              {
                'aria-pressed': String(etat.vue === k),
                on: {
                  click: () => {
                    etat.vue = k;
                    ici();
                  }
                }
              },
              C.vues[k]
            )
          )
        ),
        ...corps,
        h(
          'section.carte',
          { style: 'gap:6px' },
          h('h2', C.mesTests),
          h(
            'button.ligne',
            {
              'data-nom': 'faire-tests',
              on: {
                click: async () => {
                  return avantTests(ici, ouvrirSeance);
                  const s = await nouvelleJourneeTests();
                  ouvrirSeance(s.id);
                }
              }
            },
            h('span.lettre-act.tests', { 'aria-hidden': 'true' }, 'T'),
            h('span.lib', C.journee, h('span.petit', C.journeeAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          prochaine
            ? h(
                'button.ligne',
                { on: { click: () => ecrans.fichePrevue(racine, prochaine.id, ici, ouvrirSeance) } },
                h('span.lib', C.prochaine),
                h('span.val', date(Number(lire(prochaine, 'jour', 0)), { weekday: 'short', day: 'numeric', month: 'short' })),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            : h(
                'button.ligne',
                { on: { click: () => prevoirTests(ici) } },
                h('span.lib', C.prevoir),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              ),
          h(
            'button.ligne',
            { 'data-nom': 'batterie', on: { click: () => ecrans.ecranBatterie(racine, ici) } },
            h('span.lib', C.batterie),
            h('span.val', C.nTests(tests.filter(t => t.actif).length)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      )
    )
  );
}

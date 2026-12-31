// La fiche d'un objectif : où j'en suis, critère par critère.

import * as K from '../../noyau/cap.js';
import { date, JOUR, jourMois, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { changer, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { entreesReliees } from '../carnet/entrees.js';
import { nomCycle } from '../commun/activite.js';
import { afficher, h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { groupeDe, mesCycles, mesObjectifs, mesPrevues, mesSeances, nomAct } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { detailCompetition, nomCompetition } from '../competition/compcommun.js';
import { ecrans } from '../registre.js';
import { confirmerAtteint, contexte, nomGroupe, pastilleEtat, phraseCritere, servis, titreDe } from './capcommun.js';
import { corrigerDates } from './datesobjectif.js';
import { noterValeur } from './notervaleur.js';
import { panneauRelier } from './relier.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/cap.js').Critere} Critere */
/** @typedef {import('../../noyau/cap.js').Sorte} Sorte */

const CR = T.cap.c;
const K_ = T.cap;

// ---- Fiche d'un objectif (Cap2) ----
/** Texte « comment c'est calculé » d'un critère. @param {Critere} c */
const infoDe = c =>
  c.type === 'cote'
    ? CR.infoCote
    : c.type === 'test'
      ? CR.infoTest
      : c.type === 'regularite'
        ? CR.infoRegularite
        : c.type === 'auto'
          ? CR.infoAuto
          : c.type === 'classement'
            ? CR.infoClassement
            : CR.infoCoche;

/**
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 */
export function ficheObjectif(racine, id, retour) {
  const o = coffre.trouver(id);
  if (!o || lire(o, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheObjectif(racine, id, retour);
  const x = contexte();
  const e = K.etatObjectif(o, x);
  const a = K.avancement(o, x);
  const sorte = /** @type {Sorte} */ (lire(o, 'sorte', 'resultat'));
  const ech = Number(lire(o, 'echeance', 0));
  const fini = Number(lire(o, 'atteintLe', 0));
  const debut = Number(lire(o, 'debut', 0));
  const sert = servis(o);
  const sv = K.servants(o, mesObjectifs());
  const cycles = K.cyclesDe(o, mesCycles());
  /** @type {Critere[]} */
  const crit = lire(o, 'criteres', []);
  const dans = ech ? dansCombien(ech) : '';
  // 1.3 : les compétitions prévues ou faites qui servent cet objectif, et ce que le journal y relie
  const pour = (/** @type {Element} */ e) =>
    String(lire(e, 'activite', '')) === 'competition' &&
    (lire(e, 'objectifs', /** @type {string[]} */ ([])).includes(id) || crit.some(c => c.type === 'classement' && K.viseCompetition(c, e)));
  const comps = [
    ...mesPrevues()
      .filter(p => pour(p) && !PL.seanceDe(p, mesSeances()))
      .map(p => ({
        t: Number(lire(p, 'jour', 0)),
        e: p,
        f: () =>
          ecrans.fichePrevue(racine, p.id, ici, sid =>
            ecrans.ecranSeance(racine, sid, { retour: ici, bilan: i => ecrans.ecranBilan(racine, i, ici) })
          )
      })),
    ...mesSeances()
      .filter(s => lire(s, 'fin', 0) && pour(s))
      .map(s => ({ t: Number(lire(s, 'debut', 0)), e: s, f: () => ecrans.seancePassee(racine, s.id, ici) }))
  ].sort((p, q) => p.t - q.t);
  const journal = entreesReliees(racine, id, ici);

  // séances du Carnet où un passage a compté (critères de cote)
  /** @type {Set<string>} */
  const idsSeances = new Set();
  for (const c of crit)
    if (c.type === 'cote') {
      const f = K.fenetreCote(c, o, Date.now());
      const ids = K.blocsReussis(c, x.passages, x.trouver, f.de, f.a);
      for (const p of x.passages) {
        const t = Number(lire(p, 'heure', 0));
        if (ids.has(String(lire(p, 'bloc', ''))) && lire(p, 'resultat') === 'ok' && t >= f.de && t <= f.a) {
          const s = String(lire(p, 'seance', ''));
          if (s) idsSeances.add(s);
        }
      }
    }
  const seances = [...idsSeances]
    .map(i => coffre.trouver(i))
    .filter(s => s && !lire(s, 'supprime', false))
    .map(s => /** @type {Element} */ (s))
    .sort((p, q) => Number(lire(q, 'debut', 0)) - Number(lire(p, 'debut', 0)))
    .slice(0, 6);

  const changerCritere = async (/** @type {number} */ i, /** @type {Partial<Critere>} */ v) => {
    const l = crit.map((c, j) => (j === i ? /** @type {Critere} */ ({ ...c, ...v }) : c));
    await changer(coffre.trouver(id) ?? o, { criteres: l });
    ici();
  };

  const quand = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
  const ligneCritere = (/** @type {typeof a.criteres[number]} */ ec, /** @type {number} */ i) => {
    const c = ec.critere;
    /** @type {HTMLElement[]} */
    const plus = [];
    if (c.type === 'test') {
      const m = K.derniereMesure(c.test, x.mesures);
      plus.push(
        h('span.petit', m ? CR.derniere(jourMois(Number(lire(m, 'date', 0)))) : CR.aucuneValeur),
        h(
          'button.btn.tonal.petit-btn',
          { 'data-nom': 'noter-valeur', on: { click: () => noterValeur(c.test, c.unite ?? '', ici) } },
          K_.noterValeur
        )
      );
    }
    if (c.type === 'auto')
      plus.push(
        h(
          'div.boites',
          { style: 'grid-template-columns:repeat(5,1fr)', role: 'group', 'aria-label': K_.autoEval },
          ...[1, 2, 3, 4, 5].map(n =>
            h(
              'button.boite',
              {
                'aria-pressed': String(Number(lire(o, 'auto', 0)) === n),
                on: {
                  click: async () => {
                    await changer(coffre.trouver(id) ?? o, { auto: n });
                    ici();
                  }
                }
              },
              String(n)
            )
          )
        )
      );
    const coche = c.type === 'coche' || c.type === 'acquis';
    const corps = [
      h('span.feu', { class: ec.atteint ? 'vert' : '' }, ec.atteint ? '✓' : ''),
      h('span.lib', phraseCritere(c)),
      !coche && h('b', ec.compte)
    ];
    return h(
      'div.critere-obj',
      { 'data-critere': c.type },
      coche
        ? h(
            'button.ligne-feu',
            {
              role: 'switch',
              'aria-checked': String(ec.atteint),
              on: {
                click: () =>
                  c.type === 'coche'
                    ? changerCritere(i, { fait: !c.fait })
                    : changer(coffre.trouver(id) ?? o, { acquis: !lire(o, 'acquis', false) }).then(ici)
              }
            },
            ...corps
          )
        : h(
            'div.ligne-feu',
            ...corps,
            h(
              'button.info',
              {
                'aria-label': T.aide.commentCalcule,
                on: { click: () => panneau(T.aide.commentCalcule, () => [h('p', { style: 'margin:0;line-height:1.5' }, infoDe(c))]) }
              },
              'ⓘ'
            )
          ),
      ...plus
    );
  };

  const menu = () =>
    panneau(K_.fiche, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                ecrans.editeurObjectif(racine, ici, o);
              }
            }
          },
          h('span.lib', K_.modifierTitre),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneauRelier(o, ici);
              }
            }
          },
          h('span.lib', K_.relier),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        !lire(o, 'abandonne', false) &&
          h(
            'button.ligne',
            {
              'data-nom': fini ? 'rouvrir' : 'marquer-atteint',
              on: {
                click: async () => {
                  fermer();
                  await changer(coffre.trouver(id) ?? o, { atteintLe: fini ? 0 : Date.now() });
                  ici();
                }
              }
            },
            h('span.lib', fini ? K_.rouvrir : K_.marquerAtteint)
          ),
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                await changer(coffre.trouver(id) ?? o, { abandonne: !lire(o, 'abandonne', false) });
                ici();
              }
            }
          },
          h('span.lib', lire(o, 'abandonne', false) ? K_.reprendre : K_.abandonner)
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                supprimerObjectif(o, retour);
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, K_.supprimer)
        )
      )
    ]);

  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `objectif:${id}`, 'data-barre': '1' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', K_.fiche),
        h('button.icone', { 'aria-label': K_.fiche, 'data-nom': 'menu-objectif', on: { click: menu } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.carte-obj-tete',
          { class: e },
          h('span.sous-jour', `${nomGroupe(groupeDe(o))} · ${K_.sorteCourt[sorte]}`),
          h('b.titre-jour', titreDe(o)),
          a.evalue &&
            h(
              'span.barre-obj.epaisse',
              { 'aria-hidden': 'true' },
              h('span', { style: `width:${Math.round(Math.max(0, Math.min(1, a.part)) * 100)}%` })
            ),
          h(
            'span.compte-dans',
            a.evalue &&
              h('b', a.criteres.length === 1 ? a.criteres[0].compte : `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}`),
            h('span', [ech ? date(ech, { day: 'numeric', month: 'long', year: 'numeric' }) : K_.sansDate, dans].filter(Boolean).join(' · '))
          ),
          h(
            'span.tete-obj',
            pastilleEtat(e),
            fini ? h('span.sous-jour', K_.atteintLe(date(fini, { day: 'numeric', month: 'short', year: 'numeric' }))) : null
          ),
          e === 'aconfirmer' &&
            h(
              'div.confirmer-fiche',
              h('span.sous-jour', K_.confirmerAide),
              h(
                'button.btn.principal',
                {
                  'data-nom': 'confirmer-atteint',
                  on: {
                    click: async () => {
                      await confirmerAtteint(o);
                      ecrans.ecranAtteint(racine, id, retour, ici);
                    }
                  }
                },
                K_.confirmerAtteint
              )
            ),
          sert.length > 0 && h('span.sous-jour', `${K_.sert} : ${sert.map(titreDe).join(' · ')}`),
          String(lire(o, 'note', '')) && h('span.sous-jour', { style: 'font-style:italic' }, String(lire(o, 'note', '')))
        ),
        h(
          'div.lignes',
          h(
            'button.ligne',
            { 'data-nom': 'corriger-dates', on: { click: () => corrigerDates(o, ici) } },
            picto(ICO.jours, { taille: 20 }),
            h(
              'span.lib',
              debut
                ? K_.duAu(
                    ech && new Date(ech).getFullYear() === new Date(debut).getFullYear() ? jourMois(debut) : quand(debut),
                    ech ? quand(ech) : ''
                  )
                : ech
                  ? K_.jusquau(quand(ech))
                  : K_.sansDate,
              debut > Date.now() && h('span.petit', K_.pasCommence)
            ),
            h('span.val', K_.corriger)
          )
        ),
        h(
          'section.carte',
          { 'data-nom': 'criteres' },
          h('h2', K_.criteres, h('span.petit', a.evalue ? `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}` : '')),
          ...(crit.length ? a.criteres.map(ligneCritere) : [h('p.aide', K_.aucunCritere)]),
          debut > 0 &&
            crit.some(c => c.type === 'cote' && K.semainesCote(c) === 0) &&
            h('span.petit', K_.depuisLe(date(debut, { day: 'numeric', month: 'short', year: 'numeric' }))),
          e === 'aconfirmer' && h('span.petit', K_.pasEncore)
        ),
        h(
          'section.carte',
          { style: 'gap:4px', 'data-nom': 'travaille' },
          h('h2', K_.ceQuiYTravaille),
          cycles.length || sv.length || comps.length
            ? h(
                'div.lignes.lignes-plates',
                ...comps.map(c =>
                  h(
                    'button.ligne',
                    { 'data-nom': 'competition-servie', on: { click: c.f } },
                    h('span.ico-ajout', '◆'),
                    h(
                      'span.lib',
                      `${T.competition.deLobjectif} · ${nomCompetition(c.e)}`,
                      h(
                        'span.petit',
                        [
                          date(c.t, { day: 'numeric', month: 'short', year: 'numeric' }),
                          c.e.type === 'seance' ? detailCompetition(c.e) : K_.aVenir
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      )
                    ),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  )
                ),
                ...cycles.map(c => {
                  const g = PL.genreCycle(c);
                  const ec = PL.etatCycle(c, [], [], Date.now());
                  return h(
                    'button.ligne',
                    { on: { click: () => ecrans.ficheCycle(racine, c.id, ici) } },
                    h('span.ico-ajout', { 'aria-hidden': 'true' }, picto(PICTOS.plan, { taille: 18 })),
                    h(
                      'span.lib',
                      `${K_.cycleServi} · ${nomCycle(c)}`,
                      h(
                        'span.petit',
                        lire(c, 'aConstruire', false)
                          ? K_.aConstruire(Number(lire(c, 'semaines', 0)))
                          : g === 'encours'
                            ? `S${ec.semaine + 1} / ${ec.semaines}`
                            : g === 'passe'
                              ? K_.fait
                              : K_.aVenir
                      )
                    ),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  );
                }),
                ...sv.map(s => {
                  const as = K.avancement(s, x);
                  const es = K.etatObjectif(s, x);
                  return h(
                    'button.ligne',
                    { on: { click: () => ficheObjectif(racine, s.id, ici) } },
                    h('span.losange', '◎'),
                    h('span.lib', `${K_.serviPar} · ${titreDe(s)}`, h('span.petit', K_.etats[es])),
                    as.evalue && h('span.val', `${Math.round(as.part * 100)} %`),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  );
                })
              )
            : h('p.aide', K_.rien)
        ),
        journal.length > 0 && h('div.groupe', h('span.titre', T.memoire.relieDansJournal), ...journal),
        crit.some(c => c.type === 'cote') &&
          h(
            'section.carte',
            { style: 'gap:4px' },
            h('h2', K_.dansLeCarnet, h('span.petit', String(idsSeances.size))),
            seances.length
              ? h(
                  'div.lignes.lignes-plates',
                  ...seances.map(s =>
                    h(
                      'button.ligne',
                      { on: { click: () => ecrans.seancePassee(racine, s.id, ici) } },
                      h('span.lib', nomAct(String(lire(s, 'activite', 'bloc'))), h('span.petit', K_.carnetAide)),
                      h('span.val', date(Number(lire(s, 'debut', 0)), { day: 'numeric', month: 'short' })),
                      h('span.fleche', { 'aria-hidden': 'true' }, '›')
                    )
                  )
                )
              : h('p.aide', K_.aucuneSeance)
          )
      )
    )
  );
}

/** « 8 mois », « 3 semaines », « 5 jours ». @param {number} t */
function dansCombien(t) {
  const j = Math.round((minuit(t) - minuit(Date.now())) / JOUR);
  if (j < 0) return '';
  if (j < 14) return K_.dansN(`${j} jour${j > 1 ? 's' : ''}`);
  if (j < 70) return K_.dansN(`${Math.round(j / 7)} semaines`);
  const m = Math.round(j / 30.4);
  return K_.dansN(m < 24 ? `${m} mois` : `${Math.round(m / 12)} ans`);
}

/** @param {Element} o @param {() => void} retour */
function supprimerObjectif(o, retour) {
  panneau(K_.supprimer, fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, K_.supprimerAide),
    h(
      'div.rangee',
      h('button.btn', { on: { click: fermer } }, K_.annuler),
      h(
        'button.btn.danger',
        {
          on: {
            click: async () => {
              // les liens vers lui disparaissent aussi (objectifs qui le servaient, cycles qui le visaient)
              const r = await ensemble(async () => {
                for (const x of mesObjectifs()) {
                  const l = /** @type {string[]} */ (lire(x, 'sert', []));
                  if (l.includes(o.id)) await changer(x, { sert: l.filter(i => i !== o.id) });
                }
                for (const c of mesCycles()) {
                  const l = /** @type {string[]} */ (lire(c, 'objectifs', []));
                  if (l.includes(o.id)) await changer(c, { objectifs: l.filter(i => i !== o.id) });
                }
                const r = await supprimer([o]);
                return r;
              });
              fermer();
              retour();
              message(K_.supprime, {
                annuler: async () => {
                  await r();
                  retour();
                }
              });
            }
          }
        },
        K_.supprimerOui
      )
    )
  ]);
}

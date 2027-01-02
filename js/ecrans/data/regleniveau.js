// « Ma règle du niveau » (St3 ; refaite en 1.16, R81) : ce qu'il faut pour tenir une cote, dit en phrases. Le résultat se voit avant
// d'enregistrer. Et, après une longue pause, le conseil de compter depuis la reprise (Q557).

import { date, jma, JOUR, minuit } from '../../noyau/dates.js';
import { COMMUNE } from '../../noyau/echelles.js';
import { estSupprime, lire } from '../../noyau/modele.js';
import * as G from '../../noyau/regleniveau.js';
import * as N from '../../noyau/stats.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { champDate } from '../commun/champdate.js';
import { h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { affiche, mesRecos, mesSeances, monProfil } from '../commun/mesdonnees.js';
import { monReglage } from '../commun/reglerici.js';
import { colonneTaux, nombres, roue } from '../commun/roue.js';
import { analyse, maRegle } from './analyse.js';

/** @typedef {'bloc'|'voie'|'falaise-voie'|'falaise-bloc'} CleRegle */
/** @typedef {import('../../noyau/regleniveau.js').Regle} Regle */

const S = T.stats,
  R = T.stats.regle;

const lieuDe = (/** @type {CleRegle} */ k) => /** @type {'salle'|'falaise'} */ (k.startsWith('falaise') ? 'falaise' : 'salle'),
  disc = (/** @type {CleRegle} */ k) => /** @type {'bloc'|'voie'} */ (k.replace('falaise-', ''));

/** La règle en une phrase : « la moitié des blocs en place, 5 différents au moins, en 12 semaines ». @param {Regle} g @param {boolean} voie */
export const phraseRegle = (g, voie) =>
  R.phrase(
    g.part ?? 0,
    g.n,
    voie,
    g.mode === 'debut' ? R.toujours : g.mode === 'date' && g.date ? R.depuisLe(jma(g.date)) : R.en(g.semaines)
  ) + (g.taux ? R.avecTaux(g.taux) : '');

/** Ce qu'il manque pour la cote d'après, en une phrase. @param {ReturnType<typeof N.etatNiveau>} e @param {Regle} g @param {boolean} voie */
export function phraseManque(e, g, voie) {
  const v = e.vers;
  if (!v) return '';
  const manque = g.n - v.n,
    part = v.part && v.part.sur ? v.part : null;
  return [
    R.pour(v.cote),
    part ? R.partFaite(Math.min(part.n, part.sur), part.sur, part.ok, g.part ?? 0) : '',
    manque > 0 ? R.manque(manque, g.n, voie) : part ? '' : R.assez(g.n, voie),
    v.taux && v.pct !== null && v.pct < v.taux ? R.tauxManque(v.pct, v.taux) : ''
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Le panneau : une discipline à la fois, chaque réglage en une ligne qui dit ce qu'il fait.
 * @param {ReturnType<typeof analyse>} x
 * @param {number} a
 * @param {() => void} ici
 */
export function panneauRegle(x, a, ici) {
  // 1.9 (PR1) : la falaise a sa règle ; on ne montre que ce que l'athlète pratique
  const dehors = (/** @type {'bloc'|'voie'} */ d) => affiche('falaise') && x.notes.some(n => n.falaise && n.d === d);
  const cles = /** @type {CleRegle[]} */ ([
    'bloc',
    'voie',
    ...(dehors('voie') || (affiche('falaise') && !dehors('bloc')) ? ['falaise-voie'] : []),
    ...(dehors('bloc') ? ['falaise-bloc'] : [])
  ]);
  const nom = (/** @type {CleRegle} */ k) =>
    k === 'falaise-voie' ? S.falaise : k === 'falaise-bloc' ? S.blocFalaise : S[/** @type {'bloc'} */ (k)];
  const r = /** @type {Record<CleRegle, Regle>} */ (Object.fromEntries(cles.map(k => [k, maRegle(disc(k), lieuDe(k))])));
  const avant = structuredClone(r);
  let plateau = N.plateauDe(monProfil()),
    k = cles[0];
  const etatDe = (/** @type {CleRegle} */ q, /** @type {Regle} */ g) =>
    N.etatNiveau(N.chronologie(x.notes, disc(q), lieuDe(q), g, x.murs), a - 91 * JOUR, a, plateau);
  const cote = (/** @type {CleRegle} */ q, /** @type {Regle} */ g) => {
    const chr = N.chronologie(x.notes, disc(q), lieuDe(q), g, x.murs),
      c = N.connuA(chr, a),
      dit = R.cote(nom(q), c >= 0 ? COMMUNE[disc(q)][c] : '');
    return c >= 0 && N.rangTenu(chr, a) < 0 ? R.enAttendant(dit) : dit;
  };
  const apercu = (/** @type {Regle} */ g, /** @type {string} */ titre) => {
    const change = cote(k, avant[k]) !== cote(k, g);
    return h(
      'div.apercu-regle',
      { role: 'status', 'data-nom': 'apercu-regle' },
      h('b', titre, cote(k, g)),
      h('span.petit', phraseManque(etatDe(k, g), g, disc(k) === 'voie')),
      change && h('span.petit', S.avantRegle(cote(k, avant[k])))
    );
  };
  const ligne = (
    /** @type {string} */ n,
    /** @type {string} */ lib,
    /** @type {string} */ aide,
    /** @type {string} */ val,
    /** @type {() => void} */ f
  ) => h('button.ligne', { 'data-nom': n, on: { click: f } }, h('span.lib', h('b', lib), h('span.petit', aide)), h('span.val', `${val} ›`));
  panneau(S.regleTitre, fermer => {
    const zone = h('div.zone-regle');
    const dessiner = () => {
      const g = r[k],
        voie = disc(k) === 'voie';
      const poser = (/** @type {Partial<Regle>} */ v) => {
        r[k] = { ...g, ...v };
        dessiner();
      };
      zone.replaceChildren(
        h(
          'div.segments',
          { role: 'group', 'aria-label': S.discipline, 'data-nom': 'quoi-regle' },
          ...cles.map(q =>
            h(
              'button',
              {
                'aria-pressed': String(q === k),
                on: {
                  click: () => {
                    k = q;
                    dessiner();
                  }
                }
              },
              nom(q)
            )
          )
        ),
        h('p', { style: 'margin:0;line-height:1.45' }, R.jeTiens),
        h(
          'div.lignes.lignes-plates',
          ...(lieuDe(k) === 'salle'
            ? [
                ligne('regle-part', R.part(g.part ?? 0, voie), g.part ? R.partAide : R.partSans, g.part ? `${g.part} %` : S.tauxSans, () =>
                  roue(R.partTitre(voie), [colonneTaux(g.part ?? 0)], ([v]) => poser({ part: Number(v) }), { aide: R.partExplique })
                )
              ]
            : []),
          ligne('regle-n', R.minimum(g.n, voie, Boolean(g.part)), g.part ? R.minimumAide : R.minimumSeul, String(g.n), () =>
            roue(S.differents, [{ valeurs: nombres(...G.REGLE_N), choix: g.n }], ([v]) => poser({ n: Number(v) }))
          ),
          ligne(
            'regle-periode',
            g.mode === 'debut' ? R.debut : g.mode === 'date' && g.date ? R.depuisLe(jma(g.date), true) : R.dernieres(g.semaines),
            lieuDe(k) === 'salle' ? R.demontes(voie) : R.periodeAide,
            g.mode === 'glisse' ? S.semCourt(g.semaines) : '',
            () =>
              panneauPeriode(
                g,
                v => apercu(v, R.avecChoix),
                v => poser(v)
              )
          )
        ),
        h('b.petit', R.exigeant),
        h(
          'div.lignes.lignes-plates',
          ligne('regle-taux', R.taux(voie), g.taux ? R.tauxAide(g.taux) : R.tauxSans, g.taux ? `${g.taux} %` : S.tauxSans, () =>
            roue(R.taux(voie), [colonneTaux(g.taux)], ([v]) => poser({ taux: Number(v) }), { aide: R.tauxExplique })
          )
        ),
        apercu(g, R.avec),
        h(
          'div.lignes.lignes-plates',
          // Q416 (Red) : au bout de combien de temps dire « plateau »
          ligne('plateau', S.plateauApres, S.plateauAide, S.semCourt(plateau), () =>
            roue(S.plateauApres, [{ valeurs: nombres(...N.PLATEAU_BORNES, 1, S.semaines), choix: plateau }], ([v]) => {
              plateau = Number(v);
              dessiner();
            })
          )
        )
      );
    };
    dessiner();
    const garder = async () => {
      await enregistrer(r, { plateauSemaines: plateau });
      fermer();
      ici();
      message(S.regleGardee);
    };
    return [
      zone,
      h('p.petit', { style: 'margin:0' }, S.regleRecalcul),
      h(
        'button.btn',
        {
          on: {
            click: () => {
              for (const q of cles) r[q] = G.regleDepart(disc(q), lieuDe(q));
              plateau = N.PLATEAU;
              dessiner();
            }
          }
        },
        S.regleDefaut
      ),
      h('button.btn.principal', { on: { click: garder } }, T.enregistrer)
    ];
  });
}

/** Les règles choisies, sans toucher aux autres. @param {Partial<Record<CleRegle, Regle>>} r @param {Record<string, unknown>} [plus] */
async function enregistrer(r, plus = {}) {
  const p = monProfil(),
    v = { regleNiveau: { ...(p ? lire(p, 'regleNiveau', /** @type {any} */ ({})) : {}), ...structuredClone(r) }, ...plus };
  if (p) await changer(p, v);
  else await ajouter('profil', v);
}

/**
 * « Compter depuis quand ? » : les dernières semaines, depuis une date, ou depuis le début.
 * @param {Regle} g
 * @param {(g: Regle) => HTMLElement} apercu
 * @param {(v: Partial<Regle>) => void} ok
 */
function panneauPeriode(g, apercu, ok) {
  const v = { ...g, date: g.date || minuit(Date.now()) };
  panneau(R.quand, fermer => {
    const zone = h('div.zone-regle');
    const choix = (
      /** @type {G.Mode} */ m,
      /** @type {string} */ lib,
      /** @type {string} */ aide,
      /** @type {string} */ val,
      /** @type {() => void} */ f
    ) =>
      h(
        'button.ligne',
        { role: 'radio', 'aria-checked': String(v.mode === m), 'data-mode': m, on: { click: f } },
        h('span.lib', h('b', lib), h('span.petit', aide)),
        h('span.val', { class: v.mode === m ? 'choisie' : '' }, v.mode === m ? `${val} ✓` : val)
      );
    const dessiner = () =>
      zone.replaceChildren(
        h(
          'div.lignes.lignes-plates',
          { role: 'radiogroup', 'aria-label': R.quand },
          choix('glisse', R.glisse, R.glisseAide, S.semCourt(v.semaines), () => {
            v.mode = 'glisse';
            dessiner();
            roue(R.glisse, [{ valeurs: nombres(...G.REGLE_SEMAINES, 1, S.semaines), choix: v.semaines }], ([n]) => {
              v.semaines = Number(n);
              dessiner();
            });
          }),
          choix('date', R.date, R.dateAide, v.mode === 'date' ? jma(v.date) : '', () => {
            v.mode = 'date';
            dessiner();
          }),
          choix('debut', R.debut, R.debutAide, '', () => {
            v.mode = 'debut';
            dessiner();
          })
        ),
        ...(v.mode === 'date'
          ? [
              champDate({
                valeur: v.date,
                aria: R.date,
                nom: 'regle-date',
                repos: () => minuit(Date.now()),
                change: t => {
                  if (t && t <= Date.now()) v.date = t;
                },
                fini: dessiner
              })
            ]
          : []),
        apercu(v)
      );
    dessiner();
    return [
      zone,
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-periode',
          on: {
            click: () => {
              fermer();
              ok({ mode: v.mode, semaines: v.semaines, date: v.mode === 'date' ? v.date : 0 });
            }
          }
        },
        R.choisir
      )
    ];
  });
}

/**
 * La reprise qui suit une longue pause : on grimpe de nouveau depuis moins de 4 semaines, après au moins tant de semaines sans rien.
 * @param {number} semaines
 */
function repriseRecente(semaines) {
  const ts = mesSeances()
    .filter(s => !estSupprime(s) && lire(s, 'fin', 0) && ['bloc', 'voie', 'competition'].includes(String(lire(s, 'activite', ''))))
    .map(s => minuit(Number(lire(s, 'debut', 0))))
    .sort((a, b) => a - b);
  for (let i = ts.length - 1; i > 0 && ts[i] > Date.now() - 28 * JOUR; i--)
    if (ts[i] - ts[i - 1] >= semaines * 7 * JOUR)
      return { t: ts[i], avant: ts[i - 1], semaines: Math.round((ts[i] - ts[i - 1]) / (7 * JOUR)) };
  return null;
}

/** Après une longue pause : compter le niveau depuis la reprise ? null : rien à demander. @param {() => void} apres */
export function carteNiveauReprise(apres) {
  if (!affiche('conseils')) return null;
  const p = repriseRecente(monReglage('pauseNiveau'));
  if (!p || mesRecos().some(r => String(lire(r, 'code', '')) === 'niveau' && lire(r, 'cle', '') === String(p.t))) return null;
  const x = analyse();
  const l = /** @type {const} */ (['bloc', 'voie'])
    .map(d => ({ d, g: maRegle(d), c: N.connuA(x.chrono(d, 'salle'), p.avant) }))
    .filter(y => y.c >= 0 && y.g.mode !== 'debut' && !(y.g.mode === 'date' && Number(y.g.date) >= p.t));
  if (!l.length) return null;
  const jour = date(p.t, { weekday: 'long', day: 'numeric', month: 'long' });
  const repondre = async (/** @type {boolean} */ oui) => {
    if (oui) await enregistrer(Object.fromEntries(l.map(y => [y.d, { ...y.g, mode: 'date', date: p.t }])));
    await ajouter('reco', {
      date: Date.now(),
      code: 'niveau',
      cle: String(p.t),
      titre: R.reprise(p.semaines),
      raison: R.repriseQuestion,
      choix: oui ? 'appliquee' : 'repoussee',
      gravite: 1,
      rouverte: false
    });
    apres();
    message(oui ? S.regleGardee : R.repriseGarde);
  };
  return h(
    'section.conseil',
    { 'data-nom': 'niveau-reprise' },
    h('span.titre-conseil', picto(PICTOS.cap, { taille: 18, trait: 2.2 }), h('b', R.reprise(p.semaines))),
    h('span', R.repriseTenu(l.map(y => R.cote(S[y.d], COMMUNE[y.d][y.c])).join(', ')), ' ', R.repriseQuestion),
    h(
      'div.rangee.deux',
      h('button.btn', { on: { click: () => repondre(false) } }, l[0].g.mode === 'glisse' ? R.non(l[0].g.semaines) : R.nonGarder),
      h('button.btn.principal', { on: { click: () => repondre(true) } }, R.oui(jour))
    )
  );
}

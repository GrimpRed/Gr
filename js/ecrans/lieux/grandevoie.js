// Les grandes voies (Gᴿ 1.5, Q429, toile page 29, Gv1) : plusieurs longueurs notées une par une, en tête ou en second.
// Une seule note par longueur et par séance : la noter à nouveau la corrige. Pas de repos lancé d'office.

import { duree, hm } from '../../noyau/calculs.js';
import { depuisIso, iso } from '../../noyau/dates.js';
import { COTES_TOPO } from '../../noyau/echelles.js';
import * as F from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, ensemble, monCarnet, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { nombres, roue } from '../commun/roue.js';
import { nomLigne } from './falaisecommun.js';
import { resumeLongueurs } from './longueurs.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/falaise.js').Longueur} Longueur */
/** @typedef {{assurage: string, resultat: string}} Note */

const G = T.grandeVoie;

const X = T.falaise;

const passages = (/** @type {string} */ ligne) =>
  coffre.liste('passage').filter(p => p.carnet === monCarnet() && lire(p, 'bloc', '') === ligne);

/** « longueur 3 · 5c+ · en tête ». @param {Element} p @param {Element} l */
export const notesLongueur = (p, l) => {
  const n = F.numeroDe(p);
  return [
    G.longueurN(n).toLowerCase(),
    F.longueursDe(l)[n - 1]?.cote ?? '',
    String(lire(p, 'assurage', '')) === 'second' ? G.enSecond : G.enTete
  ]
    .filter(Boolean)
    .join(' · ');
};

/** @param {string} cote @param {(c: string) => void} f @param {number} n */
const choisirCote = (cote, f, n) =>
  roue(
    G.coteDe(n),
    [
      {
        valeurs: [
          { v: '', t: X.nonDit },
          ...(cote && !COTES_TOPO.voie.includes(cote) ? [{ v: cote, t: cote }] : []),
          ...COTES_TOPO.voie.map(c => ({ v: c, t: c }))
        ],
        choix: cote || '5c'
      }
    ],
    ([c]) => f(String(c))
  );

/**
 * Les longueurs dans l'éditeur d'une voie du topo.
 * @param {Longueur[]} l la liste, changée sur place
 * @param {number} gardees la dernière longueur déjà grimpée : elle ne se retire plus
 * @param {() => void} redessiner
 */
export function editeurLongueurs(l, gardees, redessiner) {
  return h(
    'section.carte.creux',
    { 'data-nom': 'longueurs', style: 'gap:4px' },
    h('div.ligne-titre-carte', h('b', G.longueurs), h('span.petit', F.coteMax(l) ? G.max(F.coteMax(l)) : '')),
    ...l.map((x, i) =>
      h(
        'div.ligne-longueur',
        h('b', G.L(i + 1)),
        h(
          'button.btn.petit-btn',
          {
            'aria-label': `${G.coteDe(i + 1)} : ${x.cote || X.nonDit}`,
            on: {
              click: () =>
                choisirCote(
                  x.cote,
                  c => {
                    x.cote = c;
                    redessiner();
                  },
                  i + 1
                )
            }
          },
          x.cote || G.sansCote
        ),
        h(
          'button.btn.petit-btn',
          {
            'aria-label': `${G.longueurDe(i + 1)} : ${x.longueur || X.nonDit}`,
            on: {
              click: () =>
                roue(
                  G.longueurDe(i + 1),
                  [{ valeurs: [{ v: 0, t: X.nonDit }, ...nombres(5, 80, 1, X.metres)], choix: x.longueur || 30 }],
                  ([m]) => {
                    x.longueur = Number(m);
                    redessiner();
                  }
                )
            }
          },
          x.longueur ? X.metres(x.longueur) : G.metres
        )
      )
    ),
    h(
      'div.rangee.deux',
      l.length < F.MAX_LONGUEURS &&
        h(
          'button.btn.moyen',
          {
            on: {
              click: () => {
                l.push({ cote: '', longueur: 0 });
                redessiner();
              }
            }
          },
          G.plus
        ),
      l.length > 1 &&
        h(
          'button.btn.moyen',
          {
            on: {
              click: () => {
                if (l.length <= gardees) {
                  message(G.gardee);
                  return;
                }
                l.pop();
                redessiner();
              }
            }
          },
          G.retirerDerniere
        )
    )
  );
}

/** La dernière longueur déjà notée. @param {string} ligne */
export const derniereNotee = ligne => Math.max(0, ...passages(ligne).map(F.numeroDe));

/** Le badge d'une longueur. @param {string} r */
const badge = r => (r === 'ok' ? h('span.etat-ligne.ok', G.reussieMot) : h('span.etat-ligne', G.pasReussieMot));

/** La minuterie du chrono : une seule à la fois. */
let minuterie = 0;

/**
 * Une grande voie pendant une séance en falaise (Gv1).
 * @param {HTMLElement} racine
 * @param {string} idSeance
 * @param {string} idLigne
 * @param {() => void} retour
 * @param {{n?: number, assurage?: string}} [vue]
 */
export function ecranGrandeVoie(racine, idSeance, idLigne, retour, vue = {}) {
  const s = coffre.trouver(idSeance),
    l = coffre.trouver(idLigne);
  clearInterval(minuterie);
  if (!s || !l || lire(s, 'fin', 0)) {
    retour();
    return;
  }
  const ici = (/** @type {typeof vue} */ v = {}) => ecranGrandeVoie(racine, idSeance, idLigne, retour, v);
  const quitter = () => {
    clearInterval(minuterie);
    retour();
  };
  const longueurs = F.longueursDe(l),
    c = F.cordee(l, passages(idLigne), idSeance),
    n = vue.n ?? c.suivante,
    x = longueurs[n - 1],
    note = n ? c.notes[n - 1] : undefined;
  const derniere = c.notes.filter(Boolean).at(-1),
    assurage = vue.assurage ?? String(lire(/** @type {any} */ (note ?? derniere ?? { champs: {} }), 'assurage', 'tete')),
    site = coffre.trouver(String(lire(l, 'salle', ''))),
    avec = /** @type {string[]} */ (lire(s, 'avec', []));
  const changerLongueurs = async (/** @type {Longueur[]} */ v) => {
    await changer(coffre.trouver(idLigne) ?? l, { longueurs: v, niveau: F.coteMax(v) });
  };
  const noter = async (/** @type {'ok'|'echec'} */ r) => {
    const val = { resultat: r, assurage };
    if (note) await changer(coffre.trouver(note.id) ?? note, val);
    else
      await ajouter('passage', {
        seance: idSeance,
        bloc: idLigne,
        salle: String(lire(l, 'salle', '')),
        falaise: true,
        discipline: 'voie',
        heure: Date.now(),
        pointHaut: 0,
        longueur: n,
        ...val
      });
    ici();
  };
  const plus = async () => {
    const v = [...longueurs, { cote: '', longueur: 0 }];
    await changerLongueurs(v);
    ici({ n: vue.n ?? (c.suivante || v.length) });
  };
  // la bande : le temps de la séance, les longueurs, la pause
  const pauses = /** @type {Array<{debut: number, fin?: number}>} */ (lire(s, 'pauses', [])),
    enPause = pauses.some(p => !p.fin),
    temps = h('b.temps-seance', { class: enPause ? 'arretee' : '' }, hm(duree(s)));
  if (!enPause)
    minuterie = window.setInterval(() => {
      if (!temps.isConnected) {
        clearInterval(minuterie);
        return;
      }
      temps.textContent = hm(duree(s));
    }, 1000);
  const pause = async () => {
    await changer(coffre.trouver(idSeance) ?? s, {
      pauses: enPause ? pauses.map(p => (p.fin ? p : { ...p, fin: Date.now() })) : [...pauses, { debut: Date.now() }]
    });
    ici(vue);
  };
  afficher(
    racine,
    h(
      'section.ecran.seance',
      { 'data-ecran': `grande-voie:${idLigne}` },
      h(
        'header.entete.tete-seance.falaise',
        h(
          'div.rang-titre',
          h('button.icone', { 'aria-label': T.retour, on: { click: quitter } }, '‹'),
          h(
            'div.titres',
            h('h1', nomLigne(l)),
            h('span.sous-titre', [site ? String(lire(site, 'nom', '')) : '', resumeLongueurs(l)].filter(Boolean).join(' · '))
          )
        ),
        h(
          'div.rang-temps',
          temps,
          h(
            'span.a-cote-temps',
            h('b', enPause ? T.seance.enPauseLib : T.seance.seanceLib),
            h('span', `${G.longueurs} ${c.notees} / ${longueurs.length}`)
          ),
          h(
            'button.rond-nuit',
            { 'aria-label': enPause ? T.seance.reprendre : T.seance.pause, 'aria-pressed': String(enPause), on: { click: pause } },
            enPause ? picto(PICTOS.lancer, { taille: 18, plein: true, trait: 1.5 }) : picto(PICTOS.pause, { taille: 18, trait: 3 })
          )
        )
      ),
      h(
        'div.contenu',
        h(
          'section.carte',
          { 'data-nom': 'longueurs', style: 'gap:2px' },
          h('div.ligne-titre-carte', h('b', G.longueurs), avec.length > 0 && h('span.petit', G.avec(avec.join(', ')))),
          ...longueurs.map((y, i) => {
            const p = c.notes[i],
              cette = n === i + 1;
            return h(
              'button.ligne-longueur.toucher',
              { 'aria-pressed': String(cette), on: { click: () => ici(cette && vue.n ? {} : { n: i + 1 }) } },
              h('b', G.L(i + 1)),
              h('span.cote-ligne', y.cote || G.sansCote),
              h(
                'span.lib',
                [y.longueur ? X.metres(y.longueur) : '', p ? (String(lire(p, 'assurage', '')) === 'second' ? G.enSecond : G.enTete) : '']
                  .filter(Boolean)
                  .join(' · ')
              ),
              p ? badge(String(lire(p, 'resultat', ''))) : cette && h('span.etat-ligne.maintenant', G.maintenant)
            );
          }),
          h(
            'div.rangee.deux',
            longueurs.length < F.MAX_LONGUEURS && h('button.btn.contour', { on: { click: plus } }, G.plus),
            h('button.btn', { 'data-nom': 'arreter-ici', on: { click: quitter } }, G.arreter)
          )
        ),
        !n && h('p.aide', `${G.fini} ${G.corriger}`)
      ),
      x &&
        h(
          'div.bas.panneau-noter',
          { role: 'region', 'aria-label': G.longueurN(n) },
          h(
            'div.tete-panneau',
            h(
              'button.cote-ligne.a-toucher',
              {
                'aria-label': `${G.coteDe(n)} : ${x.cote || X.nonDit}`,
                on: {
                  click: () =>
                    choisirCote(
                      x.cote,
                      async k => {
                        await changerLongueurs(longueurs.map((y, i) => (i === n - 1 ? { ...y, cote: k } : y)));
                        message(G.changee);
                        ici(vue);
                      },
                      n
                    )
                }
              },
              x.cote || G.sansCote
            ),
            h(
              'span',
              { style: 'flex:1;display:flex;flex-direction:column;line-height:1.25' },
              h('b', G.longueurN(n)),
              h('span.petit', G.touche)
            ),
            note &&
              h(
                'button.btn.petit-btn',
                {
                  'aria-label': G.effacer,
                  on: {
                    click: async () => {
                      const r = await supprimer([note]);
                      ici();
                      message(G.effacee, {
                        annuler: async () => {
                          await r();
                          ici();
                        }
                      });
                    }
                  }
                },
                '✕'
              )
          ),
          h(
            'div.segments',
            { role: 'group', 'aria-label': X.assurage },
            .../** @type {const} */ ([
              ['tete', G.tete],
              ['second', G.second]
            ]).map(([k, t]) => h('button', { 'aria-pressed': String(assurage === k), on: { click: () => ici({ n, assurage: k }) } }, t))
          ),
          h(
            'div.rangee',
            { style: 'flex-wrap:nowrap' },
            h('button.btn.resultat.ok', { style: 'font-size:calc(15px*var(--t))', on: { click: () => noter('ok') } }, `✓ ${G.reussie}`),
            h(
              'button.btn.resultat.echec',
              { style: 'font-size:calc(15px*var(--t))', on: { click: () => noter('echec') } },
              `✗ ${G.pasReussie}`
            )
          ),
          h('span.petit', G.compte)
        )
    )
  );
}

/**
 * Noter ou corriger une grande voie après coup : toutes ses longueurs d'une même sortie.
 * @param {Element} l @param {{passage?: Element, seance?: Element}} o @param {() => void} apres
 */
export function panneauCordee(l, o, apres) {
  const auj = iso(Date.now()),
    jour = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: auj, max: auj }));
  let s = o.seance ?? (o.passage ? coffre.trouver(String(lire(o.passage, 'seance', ''))) : undefined);
  const id = o.passage ? String(lire(o.passage, 'seance', '')) : (s?.id ?? ''),
    longueurs = F.longueursDe(l),
    notes = id || o.passage ? F.cordee(l, passages(l.id), id).notes : [];
  /** @type {Note[]} */
  const v = longueurs.map((_, i) => {
    const p = notes[i];
    return p
      ? { assurage: String(lire(p, 'assurage', 'tete')), resultat: String(lire(p, 'resultat', '')) }
      : { assurage: 'tete', resultat: '' };
  });
  panneau(nomLigne(l), fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const dessiner = () =>
      zone.replaceChildren(
        ...longueurs.map((y, i) =>
          h(
            'div.note-longueur',
            h('b', G.L(i + 1)),
            h('span.cote-ligne', y.cote || G.sansCote),
            h(
              'button.btn.petit-btn',
              {
                'aria-label': `${G.longueurN(i + 1)} : ${v[i].assurage === 'second' ? G.second : G.tete}`,
                on: {
                  click: () => {
                    v[i].assurage = v[i].assurage === 'second' ? 'tete' : 'second';
                    dessiner();
                  }
                }
              },
              v[i].assurage === 'second' ? G.second : G.tete
            ),
            .../** @type {const} */ ([
              ['ok', '✓', G.reussie],
              ['echec', '✗', G.pasReussie]
            ]).map(([k, t, lib]) =>
              h(
                'button.btn.petit-btn.res-longueur',
                {
                  class: v[i].resultat === k ? k : '',
                  'aria-label': `${G.longueurN(i + 1)} : ${lib}`,
                  'aria-pressed': String(v[i].resultat === k),
                  on: {
                    click: () => {
                      v[i].resultat = v[i].resultat === k ? '' : k;
                      dessiner();
                    }
                  }
                },
                t
              )
            )
          )
        )
      );
    dessiner();
    return [
      !s && !o.passage && h('label.champ', X.quand, jour),
      zone,
      h('span.petit', G.compte),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              let heure = o.passage ? Number(lire(o.passage, 'heure', 0)) : s ? Number(lire(s, 'fin', 0)) || Date.now() : Date.now();
              if (!s && !o.passage) {
                if (jour.value && jour.value !== auj) heure = depuisIso(jour.value) + 12 * 3_600_000;
                s = coffre
                  .liste('seance')
                  .find(
                    y =>
                      y.carnet === monCarnet() &&
                      lire(y, 'salle', '') === lire(l, 'salle', '') &&
                      iso(Number(lire(y, 'debut', 0))) === iso(heure)
                  );
                if (s && iso(heure) !== auj) heure = Number(lire(s, 'fin', 0)) || heure;
              }
              await ensemble(async () => {
                for (let i = 0; i < v.length; i++) {
                  const p = notes[i];
                  if (p && !v[i].resultat) await supprimer([p]);
                  else if (p) await changer(coffre.trouver(p.id) ?? p, v[i]);
                  else if (v[i].resultat)
                    await ajouter('passage', {
                      seance: s?.id ?? '',
                      bloc: l.id,
                      salle: String(lire(l, 'salle', '')),
                      falaise: true,
                      discipline: 'voie',
                      heure: heure + (o.passage ? 0 : i),
                      pointHaut: 0,
                      longueur: i + 1,
                      ...v[i]
                    });
                }
              });
              fermer();
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

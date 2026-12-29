// Journée tests (Gᴿ 1.1, Q257, Q259.4, toile page 21, S5) : la batterie du jour, guidée test par test.
// C'est une séance d'activité « tests » : bande, repos, douleur et bilan sont ceux d'une séance. Chaque essai
// est gardé tout de suite ; le meilleur devient une mesure (santé). Un test sauté reste vide, sans pénalité.

import { heureCentree } from '../commun/heure.js';
import { preparerSon } from '../../adaptateurs/son.js';
import { finDe } from '../../noyau/calculs.js';
import { AUTO, CLE_AUTO, ecrire, meilleur, memeNom, valeurs } from '../../noyau/capacites.js';
import { date } from '../../noyau/dates.js';
import { enPart, poidsValable } from '../../noyau/mesures.js';
import { lire } from '../../noyau/modele.js';
import { avecSeance } from '../../noyau/retirer.js';
import { ajouter, changer, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau, picto } from '../commun/dom.js';
import { mesMesures, mesTests } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { bande } from '../seance/bande.js';
import { panneauDouleur } from '../seance/douleur.js';
import { reposAuto } from '../seance/repos.js';
import { nomLigne } from './journeetests.js';
import { mesuresDe } from './resultatstests.js';
import { champPoids, champValeur, lirePoids, poidsDuJour } from './saisirtest.js';
import { conditions } from './testcommun.js';

/** @typedef {import('../../noyau/capacites.js').Test} Test */

const X = T.tests;

const S = T.seance;

/** La clé des essais d'un test, un côté à la fois (1.9). @param {string} nom @param {string} [c] */
const cleEssais = (nom, c = '') => (c ? `${nom}|${c}` : nom);

const COTES = /** @type {const} */ (['g', 'd']);

/**
 * Garde les essais d'un test et sa mesure (le meilleur).
 * @param {string} id
 * @param {Test} t
 * @param {number[]} essais
 * @param {string} [c] le côté
 */
async function garderEssais(id, t, essais, c = '') {
  const s = coffre.trouver(id);
  if (!s) return;
  await changer(s, { essais: { .../** @type {Record<string, number[]>} */ (lire(s, 'essais', {})), [cleEssais(t.nom, c)]: essais } });
  const m = mesuresDe(id).find(x => memeNom(String(lire(x, 'test', '')), t.nom) && String(lire(x, 'cote', '')) === c),
    corps = t.relatif ? poidsValable(lire(s, 'corps', 0)) : 0;
  if (!essais.length) {
    if (m) await changer(m, { supprime: true });
    return;
  }
  const v = meilleur(essais, t.sens);
  if (m) await changer(m, { valeur: v });
  else
    await ajouter('mesure', {
      date: Date.now(),
      test: t.nom,
      valeur: v,
      unite: t.uniteSaisie,
      seance: id,
      ...(c ? { cote: c } : {}),
      ...(corps ? { corps } : {})
    });
}

/**
 * Le poids du jour (1.9, PR3) : gardé avec la journée tests et avec ses valeurs rapportées au poids.
 * @param {string} id
 * @param {number} corps
 */
async function garderPoids(id, corps) {
  const s = coffre.trouver(id);
  if (!s) return;
  const relatifs = mesTests().filter(t => t.relatif);
  await ensemble(async () => {
    await changer(s, { corps });
    for (const m of mesuresDe(id)) if (relatifs.some(t => memeNom(t.nom, String(lire(m, 'test', ''))))) await changer(m, { corps });
  });
}

/** Note l'auto-évaluation (une ligne). @param {string} id @param {string} nom @param {number} v */
async function garderAuto(id, nom, v) {
  const m = mesuresDe(id).find(x => lire(x, 'test', '') === nom);
  if (m) await changer(m, v ? { valeur: v } : { supprime: true });
  else if (v) await ajouter('mesure', { date: Date.now(), test: nom, valeur: v, unite: '/ 5', seance: id });
}

/**
 * L'écran guidé.
 * @param {HTMLElement} racine @param {string} id @param {{retour: () => void, bilan: (id: string) => void}} nav
 */
export function ecranTests(racine, id, nav) {
  const seance = coffre.trouver(id);
  if (!seance || lire(seance, 'fin', 0)) {
    nav.retour();
    return;
  }
  const ici = () => ecranTests(racine, id, nav);
  const batterie = mesTests();
  /** @type {string[]} */
  const noms = lire(seance, 'tests', /** @type {string[]} */ ([])).filter(n => n === CLE_AUTO || batterie.some(t => memeNom(t.nom, n)));
  /** @type {Record<string, number[]>} */
  const essais = lire(seance, 'essais', {});
  const auto = Object.fromEntries(mesuresDe(id).map(m => [String(lire(m, 'test', '')), Number(lire(m, 'valeur', 0))]));
  const fait = (/** @type {string} */ n) =>
    n === CLE_AUTO ? AUTO.some(a => auto[a.nom]) : ['', ...COTES].some(c => (essais[cleEssais(n, c)] ?? []).length > 0);
  const cleIci = 'test-' + id,
    cleChrono = 'test-chrono-' + id;
  const garde = sessionStorage.getItem(cleIci);
  const courant = garde && noms.includes(garde) ? garde : (noms.find(n => !fait(n)) ?? noms[0] ?? '');
  const i = noms.indexOf(courant);
  const choisir = (/** @type {string} */ n) => {
    sessionStorage.removeItem(cleChrono);
    sessionStorage.setItem(cleIci, n);
    ici();
  };
  const b = bande(
    racine,
    seance,
    'tests',
    { titre: X.titre, sous: X.nTests(noms.length), quitter: () => nav.retour(), menu: () => menu() },
    ici
  );
  const t = batterie.find(x => memeNom(x.nom, courant));

  const demanderPoids = () =>
    panneau(X.poids, fermer => {
      const p = champPoids(poidsValable(lire(seance, 'corps', 0)) || poidsDuJour()),
        err = h('p.erreur', { role: 'alert' });
      return [
        h('label.champ', X.poids, p),
        h('p.petit', { style: 'margin:0' }, X.poidsAide),
        err,
        h(
          'button.btn.principal',
          {
            'data-nom': 'garder-poids',
            on: {
              click: async () => {
                const k = lirePoids(p);
                if (p.value.trim() && !k) {
                  err.textContent = X.poidsFaux;
                  return;
                }
                fermer();
                await garderPoids(id, k);
                ici();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  /** @param {Test} t */
  const carteTest = t => {
    const cleCote = 'test-cote-' + id,
      c = t.cotes ? (sessionStorage.getItem(cleCote) === 'd' ? 'd' : 'g') : '',
      u = t.uniteSaisie;
    const l = essais[cleEssais(t.nom, c)] ?? [],
      corps = poidsValable(lire(seance, 'corps', 0));
    const avant = valeurs(
      t.nom,
      mesMesures().filter(m => lire(m, 'seance', '') !== id)
    ).at(-1);
    const chrono = u === 's' || u === 'min',
      dire = (/** @type {{v: number, g?: number, d?: number}} */ x) => ecrire(c ? (x[c] ?? x.v) : x.v, t.unite);
    const depart = Number(sessionStorage.getItem(cleChrono) || 0);
    const noter = async (/** @type {number} */ v) => {
      sessionStorage.removeItem(cleChrono);
      sessionStorage.setItem(cleIci, t.nom);
      await garderEssais(id, t, [...l, v], c);
      if (reposAuto() && t.repos && l.length + 1 < t.essais) {
        preparerSon();
        b.lancer(t.repos * 1000);
      }
      ici();
    };
    const grand = h('b.chrono-test', l.length ? ecrire(l[l.length - 1], u) : chrono ? heureCentree('0:00,0') : '—');
    if (depart) {
      const maj = () => {
        if (!grand.isConnected) {
          clearInterval(m);
          return;
        }
        const ms = Date.now() - depart;
        const s = Math.floor(ms / 1000);
        grand.replaceChildren(heureCentree(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')},${Math.floor(ms / 100) % 10}`));
      };
      const m = window.setInterval(maj, 100);
      setTimeout(maj, 0);
    }
    const main = () =>
      panneau(t.nom, fermer => {
        const v = champValeur(X.valeur(u), u);
        const err = h('p.erreur', { role: 'alert' });
        return [
          v.el,
          err,
          h(
            'button.btn.principal',
            {
              on: {
                click: async () => {
                  const n = v.lire();
                  if (n === null) {
                    err.textContent = X.valeurFausse;
                    return;
                  }
                  fermer();
                  await noter(n);
                }
              }
            },
            T.enregistrer
          )
        ];
      });
    return h(
      'section.carte-jour.carte-test',
      { 'data-nom': 'test-courant' },
      h('span.sur-nuit', X.testN(i + 1, noms.length, T.capacites.qualites[t.qualite])),
      h('b.titre-jour', t.nom),
      conditions(t) && h('b', conditions(t)),
      h('span.sous-jour', t.protocole),
      h(
        'div.valeur-test',
        grand,
        h(
          'span.a-cote',
          h('span', X.essai(l.length + 1, t.essais)),
          l.length > 0 &&
            h(
              'span',
              X.meilleur(
                ecrire(meilleur(l, t.sens), u) + (t.relatif && corps ? ` = ${ecrire(enPart(meilleur(l, t.sens), corps), '%')}` : '')
              )
            ),
          h('span', avant ? X.avant(dire(avant), date(avant.date, { month: 'short', year: 'numeric' })) : X.premiere)
        )
      ),
      c &&
        h(
          'div.segments.sur-violet',
          { role: 'group', 'aria-label': X.quelCote },
          ...COTES.map(k =>
            h(
              'button',
              {
                'aria-pressed': String(c === k),
                'data-cote-test': k,
                on: {
                  click: () => {
                    sessionStorage.setItem(cleCote, k);
                    sessionStorage.setItem(cleIci, t.nom);
                    ici();
                  }
                }
              },
              T.seance.cotes[k === 'g' ? 'gauche' : 'droite']
            )
          )
        ),
      t.relatif &&
        h(
          'button.jour-prochaine',
          { 'data-nom': 'poids-du-jour', on: { click: demanderPoids } },
          h('span', corps ? X.poidsNote(corps) : X.poidsANoter),
          h('span', '✎')
        ),
      l.length > 0 &&
        h(
          'div.essais-test',
          ...l.map((v, k) =>
            h(
              'button.puce',
              {
                'aria-label': X.retirer(ecrire(v, u)),
                on: {
                  click: async () => {
                    await garderEssais(
                      id,
                      t,
                      l.filter((_, j) => j !== k),
                      c
                    );
                    ici();
                    message(X.retire, {
                      annuler: async () => {
                        await garderEssais(id, t, l, c);
                        ici();
                      }
                    });
                  }
                }
              },
              `${ecrire(v, u)} ✕`
            )
          )
        ),
      h(
        'div.gestes-jour.deux',
        chrono &&
          h(
            'button.btn.principal',
            {
              'data-nom': 'chrono-test',
              on: {
                click: () => {
                  if (!depart) {
                    preparerSon();
                    sessionStorage.setItem(cleIci, t.nom);
                    sessionStorage.setItem(cleChrono, String(Date.now()));
                    ici();
                    return;
                  }
                  const s = (Date.now() - depart) / 1000;
                  void noter(u === 'min' ? Math.round(s / 6) / 10 : Math.round(s * 10) / 10);
                }
              }
            },
            depart ? X.stop : X.demarrer
          ),
        h('button.btn', { class: chrono ? 'contour-nuit' : 'principal', 'data-nom': 'a-la-main', on: { click: main } }, X.saisir)
      ),
      noms.length > 1 &&
        h(
          'button.jour-prochaine',
          { 'data-nom': 'test-suivant', on: { click: () => choisir(noms[(i + 1) % noms.length]) } },
          h('span', `${X.suivant} : ${nomLigne(noms[(i + 1) % noms.length])}`),
          h('span', '›')
        )
    );
  };

  const carteAuto = () =>
    h(
      'section.carte-jour.carte-test',
      { 'data-nom': 'auto' },
      h('span.sur-nuit', `${i + 1} / ${noms.length}`),
      h('b.titre-jour', X.auto),
      h('span.sous-jour', X.autoAide),
      ...AUTO.map(a => {
        const [nom, aide] = X.autoLignes[a.nom];
        return h(
          'div.ligne-auto',
          h('span', h('b', nom), h('span.petit', aide)),
          h(
            'div.notes-auto',
            { role: 'radiogroup', 'aria-label': nom },
            ...[1, 2, 3, 4, 5].map(n =>
              h(
                'button',
                {
                  role: 'radio',
                  'aria-checked': String(auto[a.nom] === n),
                  'aria-label': `${nom} : ${n}`,
                  on: {
                    click: async () => {
                      sessionStorage.setItem(cleIci, CLE_AUTO);
                      await garderAuto(id, a.nom, auto[a.nom] === n ? 0 : n);
                      ici();
                    }
                  }
                },
                String(n)
              )
            )
          )
        );
      })
    );

  const choix = () =>
    panneau(X.choisir, fermer => {
      const pris = new Set(noms);
      const zone = h('div.lignes');
      const dessiner = () =>
        zone.replaceChildren(
          ...[...batterie.map(x => x.nom), CLE_AUTO].map(n =>
            h(
              'button.ligne',
              {
                role: 'checkbox',
                'aria-checked': String(pris.has(n)),
                on: {
                  click: () => {
                    if (pris.has(n)) pris.delete(n);
                    else pris.add(n);
                    dessiner();
                  }
                }
              },
              h('span.case-cochee', { class: pris.has(n) ? 'oui' : '', 'aria-hidden': 'true' }, pris.has(n) ? '✓' : ''),
              h('span.lib', nomLigne(n))
            )
          )
        );
      dessiner();
      return [
        h('span.petit', X.choisirAide),
        zone,
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                await changer(coffre.trouver(id) ?? seance, { tests: [...batterie.map(x => x.nom), CLE_AUTO].filter(n => pris.has(n)) });
                fermer();
                ici();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  const menu = () =>
    panneau(X.titre, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                choix();
              }
            }
          },
          h('span.lib', X.choisir, h('span.petit', X.choisirAide)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                b.arreterTic();
                ecrans.ecranBatterie(racine, ici);
              }
            }
          },
          h('span.lib', X.ouvrirBatterie),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                panneau(S.abandonner, f2 => [
                  h('p', { style: 'margin:0;line-height:1.45' }, S.abandonnerAide),
                  h(
                    'button.btn.danger',
                    {
                      on: {
                        click: async () => {
                          b.arreter();
                          await supprimer(avecSeance(seance, [], coffre.liste('douleur'), coffre.liste('mesure')));
                          f2();
                          nav.retour();
                        }
                      }
                    },
                    S.abandonnerOui
                  )
                ]);
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, S.abandonner)
        )
      )
    ]);

  const nbFaits = noms.filter(fait).length;
  afficher(
    racine,
    h(
      'section.ecran.seance',
      { 'data-ecran': `en-cours:${id}` },
      b.el,
      h(
        'div.contenu',
        { style: 'gap:10px' },
        !nbFaits && h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.echauffement)),
        !noms.length
          ? h('section.vide', h('b', X.aucun), h('button.btn.principal', { on: { click: choix } }, X.choisir))
          : t
            ? carteTest(t)
            : carteAuto(),
        noms.length > 0 &&
          h(
            'section.carte',
            { style: 'gap:2px' },
            h('div.ligne-titre-carte', h('b', X.batterie), h('span.petit', `${nbFaits} / ${noms.length}`)),
            h(
              'div.lignes.lignes-plates',
              ...noms.map(n => {
                const x = batterie.find(y => memeNom(y.nom, n));
                const l = ['', ...COTES].map(c => ({ c, l: essais[cleEssais(x?.nom ?? '', c)] ?? [] })).filter(y => y.l.length);
                return h(
                  'button.ligne',
                  { 'aria-current': n === courant ? 'true' : undefined, on: { click: () => choisir(n) } },
                  h('span.lettre-act.tests', { 'aria-hidden': 'true' }, nomLigne(n).slice(0, 1)),
                  h('span.lib', nomLigne(n)),
                  x &&
                    l.length > 0 &&
                    h('b', l.map(y => `${y.c ? `${y.c.toUpperCase()} ` : ''}${ecrire(meilleur(y.l, x.sens), x.uniteSaisie)}`).join(' · ')),
                  n === courant ? h('span.mot.nuit', X.enCours) : fait(n) ? h('span.mot.hausse', X.fait) : null
                );
              })
            )
          ),
        h('p.petit', { style: 'margin:0' }, X.aide)
      ),
      h(
        'div.bas.rangee',
        b.repos,
        h(
          'button.btn.douleur',
          { on: { click: () => panneauDouleur(id) } },
          picto(ICO.eclair, { taille: 18, plein: true, trait: 1.5 }),
          S.douleur
        ),
        h(
          'button.btn.principal',
          {
            'data-nom': 'fin-tests',
            on: {
              click: async () => {
                b.arreter();
                sessionStorage.removeItem(cleChrono);
                const s = coffre.trouver(id) ?? seance;
                await changer(s, finDe(s));
                nav.bilan(id);
              }
            }
          },
          X.fin
        )
      )
    )
  );
}

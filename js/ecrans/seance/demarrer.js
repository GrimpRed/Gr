// ▶ : choisir l'activité, le lieu et la séance prévue, puis commencer.

import { preparerSon } from '../../adaptateurs/son.js';
import { date, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { etapesDe, prevuesEntre, statut } from '../../noyau/plan.js';
import { ajouter, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { classeAct, initialeAct, lettreAct, titrePrevue } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { activitesProposees, affiche, nomAct } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { commencerPrevue, panneauCompetition } from '../competition/creer.js';
import { boutonsForme, cleDuJour, formeDu, noterJour } from '../corps/jourcommun.js';
import { nouvelleJourneeTests } from '../data/journeetests.js';
import { mesSites } from '../lieux/falaisecommun.js';
import { classeSalle, disciplinesDe } from '../lieux/sallecommun.js';
import { nouveauSite } from '../lieux/site.js';
import { choixAssurage } from './assurage.js';
import { panneauDouleur } from './douleur.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./seance.js').Activite} Activite */

const X = T.seance;

/**
 * ▶ Départ (S1) : la séance prévue en premier (0.2 : « Quelle séance ? », prévue ou libre), puis
 * l'activité, le lieu (le dernier utilisé pour l'activité, R20), la forme de Mon jour (demandée
 * si elle manque), le repos par défaut.
 * @param {(seance: Element) => void} fini
 * @param {Element} [prevueChoisie] une séance prévue (carte du jour, fiche) : proposée d'office
 */
export function demarrerSeance(fini, prevueChoisie) {
  const profil = coffre.liste('profil').find(p => p.carnet === monCarnet());
  /** 1.2 : le lieu d'une séance de grimpe est une salle ou un site de falaise. */
  let salles = [...coffre.liste('salle'), ...(affiche('falaise') ? mesSites() : [])];
  const discipline = String(profil ? lire(profil, 'discipline', 'bloc') : 'bloc');
  const auj = minuit(Date.now());
  const toutes = coffre.liste('seance').filter(s => s.carnet === monCarnet());
  // les séances prévues aujourd'hui, pas encore faites (et celle qu'on a touchée, d'un autre jour)
  const prevues = prevuesEntre(
    coffre.liste('prevue').filter(p => p.carnet === monCarnet()),
    auj,
    plusJours(auj, 1)
  ).filter(p => statut(p, toutes) === 'aujourdhui');
  // 1.5 : une séance prévue dans un site reste possible, falaise éteinte
  for (const p of [...prevues, ...(prevueChoisie ? [prevueChoisie] : [])]) {
    const l = coffre.trouver(String(lire(p, 'salle', '')));
    if (l?.type === 'site' && !lire(l, 'supprime', false) && !salles.includes(l)) salles = [...salles, l];
  }
  if (prevueChoisie && !prevues.some(p => p.id === prevueChoisie.id)) prevues.unshift(prevueChoisie);
  // 1.4.1 : une activité masquée n'est jamais proposée d'office
  const visibles = activitesProposees().map(a => a.cle),
    voulue = discipline === 'voie' ? 'voie' : 'bloc',
    premiere = visibles.includes(voulue) ? voulue : (visibles[0] ?? 'bloc');
  /** @type {{activite: Activite, salle: string, assurage: string, forme: number, prevue: string, douleur: string}} */
  const etat = {
    activite: premiere,
    salle: '',
    assurage: '',
    forme: formeDu(),
    prevue: prevueChoisie?.id ?? prevues[0]?.id ?? '',
    douleur: ''
  };
  const formeDepart = etat.forme;
  const mesSeances = coffre.liste('seance').filter(s => s.carnet === monCarnet());
  const salleDe = (/** @type {Activite} */ a, dehors = false) => {
    const derniere = mesSeances
      .filter(s => String(lire(s, 'activite', '')) === a && lire(s, 'salle', '') && Boolean(lire(s, 'falaise', false)) === dehors)
      .sort((x, y) => Number(lire(y, 'debut', 0)) - Number(lire(x, 'debut', 0)))[0];
    const id = derniere ? String(lire(derniere, 'salle', '')) : '';
    return salles.some(s => s.id === id) ? id : dehors ? (salles.find(s => s.type === 'site')?.id ?? '') : '';
  };
  // la dernière activité faite, sinon la discipline du profil
  const derniereAct = mesSeances.sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))[0];
  if (derniereAct && visibles.includes(String(lire(derniereAct, 'activite', ''))))
    etat.activite = /** @type {Activite} */ (String(lire(derniereAct, 'activite', etat.activite)));
  etat.salle = salleDe(etat.activite);
  /** Choisir la séance prévue (ou « libre ») : l'activité et la salle viennent du plan. @param {string} id */
  const suivre = id => {
    etat.prevue = id;
    const p = prevues.find(x => x.id === id);
    if (!p) return;
    etat.activite = /** @type {Activite} */ (String(lire(p, 'activite', etat.activite)));
    const sp = String(lire(p, 'salle', ''));
    etat.salle = salles.some(x => x.id === sp) ? sp : salleDe(etat.activite);
  };
  suivre(etat.prevue);
  const derniere = mesSeances
    .filter(s => lire(s, 'prochaineFois', ''))
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))[0];
  let fermerDepart = () => {};
  const noterForme = async () => {
    if (etat.forme && etat.forme !== formeDepart) await noterJour(cleDuJour(), { forme: etat.forme });
  };
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const changerLieu = (/** @type {string} */ id) => {
    etat.salle = id;
    etat.assurage = '';
    dessiner();
  };
  const plusSite = () =>
    nouveauSite(s => {
      salles = [...salles, s];
      changerLieu(s.id);
    });
  const dessiner = () => {
    const avecSalle = etat.activite === 'bloc' || etat.activite === 'voie';
    const sallesOk = salles.filter(s => s.type === 'site' || disciplinesDe(s).includes(/** @type {any} */ (etat.activite)));
    if (avecSalle && !sallesOk.some(s => s.id === etat.salle))
      etat.salle = (sallesOk.find(s => s.type !== 'site') ?? sallesOk[0])?.id ?? '';
    const lieu = salles.find(s => s.id === etat.salle),
      dehors = avecSalle && lieu?.type === 'site';
    const assurages = Object.entries(X.assurages).filter(([k]) => !dehors || k !== 'auto');
    if (!assurages.some(([k]) => k === etat.assurage)) etat.assurage = dehors ? 'tete' : 'moulinette';
    const libre = (/** @type {() => void} */ f) => () => {
        etat.prevue = '';
        f();
        dessiner();
      },
      estGrimpe_ = etat.activite === 'bloc' || etat.activite === 'voie';
    const acces = dehors ? String(lire(/** @type {Element} */ (lieu), 'acces', '')) : '';
    const choisie = prevues.find(x => x.id === etat.prevue);
    zone.replaceChildren(
      ...[
        // la séance prévue d'abord ; choisir autre chose dessous en fait une séance libre
        ...prevues.map(p =>
          h(
            'button.carte-prevue',
            {
              role: 'radio',
              'aria-checked': String(etat.prevue === p.id),
              'data-nom': 'depart-prevue',
              on: {
                click: () => {
                  suivre(p.id);
                  dessiner();
                }
              }
            },
            lettreAct(String(lire(p, 'activite', 'bloc'))),
            h(
              'span.lib',
              h('b', titrePrevue(p)),
              h(
                'span',
                [
                  minuit(Number(lire(p, 'jour', 0))) === auj
                    ? X.prevueAujourdhui
                    : X.prevueLe(date(Number(lire(p, 'jour', 0)), { weekday: 'long', day: 'numeric' })),
                  Number(lire(p, 'duree', 0))
                    ? T.dureeTexte(Number(lire(p, 'duree', 0)))
                    : etapesDe(p).length
                      ? T.cycle.nEtapes(etapesDe(p).length)
                      : ''
                ]
                  .filter(Boolean)
                  .join(' · ')
              )
            ),
            h('span.coche-prevue', { 'aria-hidden': 'true' }, etat.prevue === p.id ? '✓' : '')
          )
        ),
        choisie &&
          lire(choisie, 'consigne', '') &&
          h('div.rappel', { style: 'padding:10px 12px' }, h('span', String(lire(choisie, 'consigne', '')))),
        casesActivite(visibles, etat.activite, dehors, {
          choisir: a =>
            libre(() => {
              etat.activite = a;
              etat.salle = salleDe(a);
            })(),
          falaise: () =>
            libre(() => {
              if (!estGrimpe_) etat.activite = 'voie';
              etat.salle = salleDe(etat.activite, true);
              if (!etat.salle) plusSite();
            })(),
          competition: () => {
            fermerDepart();
            panneauCompetition('direct', {}, async s => {
              await noterForme();
              fini(s);
            });
          }
        }),
        dehors &&
          h(
            'div.segments',
            { role: 'group', 'aria-label': T.falaise.ou, 'data-nom': 'falaise-quoi' },
            .../** @type {const} */ (['voie', 'bloc']).map(k =>
              h(
                'button',
                {
                  'aria-pressed': String(etat.activite === k),
                  on: {
                    click: () => {
                      etat.activite = k;
                      dessiner();
                    }
                  }
                },
                k === 'voie' ? T.stats.voies : T.stats.blocs
              )
            )
          ),
        avecSalle &&
          (sallesOk.length
            ? ligneSalle(sallesOk, etat.salle, changerLieu, plusSite)
            : h(
                'div',
                { style: 'display:flex;flex-direction:column;gap:8px' },
                h('p.aide', X.sansSalle),
                affiche('falaise') && h('button.btn.ajout.moyen', { on: { click: plusSite } }, T.falaise.plusSite)
              )),
        acces &&
          h(
            'div.rappel',
            { style: 'padding:10px 12px;gap:2px' },
            h('b', T.falaise.acces),
            h('span', { style: 'white-space:pre-line' }, acces)
          ),
        etat.activite === 'voie' &&
          choixAssurage(
            etat.assurage,
            k => {
              etat.assurage = k;
              dessiner();
            },
            dehors
          ),
        // la forme de Mon jour, à noter ou à corriger d'un toucher (M10)
        h(
          'div.section-depart',
          h('h2', X.maForme),
          boutonsForme(etat.forme, n => {
            etat.forme = n;
            dessiner();
          })
        ),
        // Y20 : facultatif ; sans réponse, le bilan la demande
        h(
          'div.section-depart.douleur-depart',
          { 'data-nom': 'douleur-depart' },
          h('span.rang', h('b', X.dejaDouleur), h('span.petit', X.sinonAuBilan)),
          h(
            'div.boites',
            { role: 'group', 'aria-label': X.dejaDouleur },
            .../** @type {Array<[string, string]>} */ ([
              ['aucune', X.aucune],
              ['doigts', X.zones.doigts],
              ['coude', X.zones.coude],
              ['autre', X.zones.autre]
            ]).map(([k, lib]) =>
              h(
                'button.boite',
                {
                  'aria-pressed': String(etat.douleur === k),
                  on: {
                    click: () => {
                      etat.douleur = etat.douleur === k ? '' : k;
                      dessiner();
                    }
                  }
                },
                lib
              )
            )
          )
        )
      ].filter(x => x instanceof Node)
    );
  };
  dessiner();
  fermerDepart = panneau(X.nouvelle, fermer => [
    zone,
    derniere &&
      h(
        'div.rappel',
        { style: 'padding:10px 12px;gap:2px' },
        h('b', X.pourAujourdhui),
        h('span', String(lire(derniere, 'prochaineFois', '')))
      ),
    h(
      'div.bas.bas-panneau',
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              const avecSalle = etat.activite === 'bloc' || etat.activite === 'voie';
              await noterForme();
              preparerSon();
              const p = prevues.find(x => x.id === etat.prevue);
              if (/** @type {string} */ (etat.activite) === 'tests') {
                const s = await nouvelleJourneeTests(p);
                fermer();
                fini(s);
                return;
              }
              // 1.3
              if (p && String(lire(p, 'activite', '')) === 'competition') {
                const s = await commencerPrevue(p);
                fermer();
                fini(s);
                return;
              }
              // la séance garde sa copie des étapes : journal et plan restent séparés
              const dehors = avecSalle && salles.find(x => x.id === etat.salle)?.type === 'site';
              const s = await ajouter('seance', {
                activite: etat.activite,
                salle: avecSalle ? etat.salle : '',
                ...(dehors ? { falaise: true } : {}),
                debut: Date.now(),
                pauses: [],
                assurage: etat.activite === 'voie' ? etat.assurage : '',
                bilanFait: false,
                ...(etat.douleur === 'aucune' ? { douleurDepart: 'aucune' } : {}),
                ...(p
                  ? {
                      prevue: p.id,
                      etapes: etapesDe(p),
                      etapesFaites: [],
                      .../** @type {unknown[]} */ (lire(p, 'parties', []).length ? { parties: lire(p, 'parties', []) } : {})
                    }
                  : {})
              });
              fermer();
              fini(s);
              if (etat.douleur && etat.douleur !== 'aucune') panneauDouleur(s.id, undefined, undefined, etat.douleur);
            }
          }
        },
        picto(PICTOS.lancer, { taille: 17, plein: true, trait: 1.5 }),
        X.commencer
      )
    )
  ]);
}

/**
 * Les 8 cases du départ (Y20) : même forme partout ; « Autre » ouvre les activités de l'athlète, gris s'il n'en a pas.
 * @param {string[]} visibles
 * @param {string} choisie
 * @param {boolean} dehors
 * @param {{choisir: (a: string) => void, falaise: () => void, competition: () => void}} o
 */
function casesActivite(visibles, choisie, dehors, o) {
  const base = ['bloc', 'voie', 'maison', 'course'],
    miennes = visibles.filter(a => !base.includes(a)),
    mienne = miennes.includes(choisie) ? choisie : '';
  const case_ = (
    /** @type {string} */ nom,
    /** @type {string} */ classe,
    /** @type {Node} */ signe,
    /** @type {string} */ lib,
    /** @type {boolean} */ oui,
    /** @type {() => void} */ f,
    eteinte = false
  ) =>
    h(
      'button.case-depart',
      { class: classe, 'data-nom': `depart-${nom}`, 'aria-pressed': String(oui), disabled: eteinte, on: { click: f } },
      signe,
      h('span', lib),
      oui && h('span.coche-act', { 'aria-hidden': 'true' }, '✓')
    );
  const p = (/** @type {string} */ d) => picto(d, { taille: 20, trait: 2.2 });
  const autre = () =>
    panneau(T.activites.titre, fermer => [
      h(
        'div.lignes',
        ...miennes.map(a =>
          h(
            'button.ligne',
            {
              'aria-pressed': String(a === choisie),
              on: {
                click: () => {
                  fermer();
                  o.choisir(a);
                }
              }
            },
            lettreAct(a),
            h('span.lib', nomAct(a)),
            h('span.val', a === choisie ? '✓' : '›')
          )
        )
      )
    ]);
  return h(
    'div.cases-depart',
    { role: 'group', 'aria-label': X.activite, 'data-nom': 'activites' },
    ...base
      .filter(a => visibles.includes(a))
      .map(a =>
        case_(
          a,
          a,
          p(
            { bloc: PICTOS.bloc, voie: PICTOS.hausse, maison: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10', course: PICTOS.minuteur }[
              /** @type {'bloc'} */ (a)
            ]
          ),
          nomAct(a),
          choisie === a && !dehors,
          () => o.choisir(a)
        )
      ),
    case_('tests', 'neutre', p('M6 5h12v16H6zM9 3h6v4H9zM9 14l2 2 4-4'), X.testsCourt, choisie === 'tests', () => o.choisir('tests')),
    affiche('competition') &&
      case_(
        'competition',
        'neutre',
        p('M8 4h8v5a4 4 0 0 1-8 0zM8 6H4c0 3 2 4 4 4M16 6h4c0 3-2 4-4 4M12 13v5M8 20h8'),
        X.competCourt,
        false,
        o.competition
      ),
    affiche('falaise') && case_('falaise', 'neutre', p(ICO.falaise), T.falaise.falaise, dehors, o.falaise),
    case_(
      'autre',
      mienne ? classeAct(mienne) : 'autre',
      mienne ? h('b', { 'aria-hidden': 'true' }, initialeAct(mienne)) : p('M5 12h.01M12 12h.01M19 12h.01'),
      mienne ? nomAct(mienne) : X.autre,
      Boolean(mienne),
      autre,
      !miennes.length
    )
  );
}

/**
 * Q69 : la salle en une ligne à sa couleur ; « Changer › » ouvre les salles en petites cartes.
 * 1.2 : les sites de falaise y sont aussi, en couleur de rocher ; « + Site de falaise » en crée un sur place.
 * @param {Element[]} salles @param {string} choisie @param {(id: string) => void} choisir @param {() => void} plusSite
 */
function ligneSalle(salles, choisie, choisir, plusSite) {
  const s = salles.find(x => x.id === choisie) ?? salles[0];
  const classe = (/** @type {Element} */ x) => (x.type === 'site' ? 'site' : classeSalle(x));
  const lib = T.falaise.lieu;
  return h(
    'button.ligne-salle',
    {
      class: classe(s),
      'aria-label': `${s.type === 'site' ? T.falaise.falaise : X.salle} : ${String(lire(s, 'nom', ''))}`,
      on: {
        click: () =>
          panneau(lib, fermer => [
            h(
              'div.mini-salles.grille-salles',
              ...salles.map(x =>
                h(
                  'button.mini-salle',
                  {
                    class: classe(x),
                    'aria-pressed': String(x.id === s.id),
                    on: {
                      click: () => {
                        fermer();
                        choisir(x.id);
                      }
                    }
                  },
                  h('b', String(lire(x, 'nom', ''))),
                  x.type === 'site' && h('span.petit', T.falaise.falaise)
                )
              )
            ),
            affiche('falaise') &&
              h(
                'button.btn.ajout.moyen',
                {
                  'data-nom': 'plus-site',
                  on: {
                    click: () => {
                      fermer();
                      plusSite();
                    }
                  }
                },
                T.falaise.plusSite
              )
          ])
      }
    },
    h('b', { style: 'flex:1' }, String(lire(s, 'nom', ''))),
    h('span.petit', X.changerSalle)
  );
}

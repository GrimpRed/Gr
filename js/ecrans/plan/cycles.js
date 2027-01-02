// Plan › Cycles : la saison, le cycle en cours semaine par semaine, les suivants.

import { avancement, cyclesDeSaison, saisonDe } from '../../noyau/cap.js';
import { date, JOUR, jourMois, lundi, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { butDeSaison, contexte as contexteCap, nomSaison, titreDe } from '../cap/capcommun.js';
import { C, lettreAct, nomCycle, nomPhase, P, rondSource, sourceDe, titrePrevue } from '../commun/activite.js';
import { h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesBilans, mesCycles, mesSeances, moisSaison, prevuesDu } from '../commun/mesdonnees.js';
import { un } from '../data/analyse.js';
import { etatsFeux, texteFeu } from '../cycle/feux.js';
import { rouvrir } from '../cycle/fincycle.js';
import { ecrans } from '../registre.js';
import { etat } from './etatplan.js';
import { conseilsDesSemaines } from './conseils.js';
import { panneauConstruire } from './ajouterplan.js';
import { classeAct } from '../commun/activite.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./plan.js').Nav} Nav */

/**
 * La saison, en haut de Cycles (W17, dessiné avec Red) : une case violette par cycle, « Fini ✓ », « En cours », « À venir » ou « À créer ».
 * 1.14 (R76) : le cycle choisi y est en grand, avec tout ce qui le concerne. 1.16 (R79) : les cases d'abord, son détail dessous.
 * @param {HTMLElement} racine @param {Nav} nav @param {Element|undefined} choisi @param {HTMLElement|null} [enGrand]
 */
function carteSaison(racine, nav, choisi, enGrand = null) {
  const m = moisSaison(),
    s = saisonDe(choisi ? Math.max(Number(lire(choisi, 'debut', 0)), 0) : Date.now(), m),
    // 1.11 (RS33) : ce qui vient ; un cycle fini se montre seulement s'il est choisi
    l = cyclesDeSaison(mesCycles(), s).filter(c => PL.genreCycle(c) !== 'passe'),
    but = butDeSaison(s),
    cases = choisi && !l.includes(choisi) ? [choisi, ...l].sort((a, b) => Number(lire(a, 'debut', 0)) - Number(lire(b, 'debut', 0))) : l;
  const bilans =
    [...l, ...(choisi && !l.includes(choisi) ? [choisi] : [])].filter(c => String(lire(c, 'bilan', '')).trim()).length +
    mesBilans().filter(b => Number(lire(b, 'saison', 0)) === s.nom && String(lire(b, 'horizon', 'saison')) === 'saison').length;
  const mois = (/** @type {Element} */ c) => {
    const a = Number(lire(c, 'debut', 0)),
      b = PL.finCycle(c) - JOUR / 2,
      f = (/** @type {number} */ t) => date(t, { month: 'short' });
    return f(a) === f(b) ? f(a) : `${f(a)}-${f(b)}`;
  };
  const av = but ? avancement(but, contexteCap()) : null,
    compte = !av?.evalue
      ? ''
      : av.criteres.length === 1
        ? av.criteres[0].compte
        : `${av.criteres.filter(c => c.atteint).length} / ${av.criteres.length}`;
  return h(
    'section.carte.carte-auber.carte-saison',
    { 'data-nom': 'saison' },
    h(
      'button.tete-saison',
      { 'data-nom': 'ouvrir-saison', on: { click: () => ecrans.ficheSaison(racine, s.nom, nav.revenir) } },
      h('span.nom-saison', h('b', P.saisonDe(nomSaison(s.nom))), h('span.fleche', { 'aria-hidden': 'true' }, '›')),
      but &&
        h(
          'span.ligne-but',
          picto('M6 21V4h12l-3 4 3 4H6', { taille: 17, trait: 2.2 }),
          h('b.lib', String(lire(but, 'titre', ''))),
          compte && h('b', compte)
        ),
      av?.evalue &&
        h('span.barre-obj.epaisse', { 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(Math.min(1, av.part) * 100)}%` })),
      bilans > 0 && h('span.petit', P.nBilans(bilans))
    ),
    mesCycles().length ? frise(racine, nav, cases, choisi, mois) : h('p.petit', { style: 'margin:0' }, P.saisonVide),
    enGrand
  );
}

/**
 * Les cycles dans l'ordre du temps (1.16, R79) : ils ne changent jamais de place. Le cadre ocre est celui en cours, le vert celui qu'on
 * regarde ; une petite pointe le relie à son détail, dessous.
 * @param {HTMLElement} racine @param {Nav} nav @param {Element[]} l @param {Element|undefined} choisi
 * @param {(c: Element) => string} mois
 */
function frise(racine, nav, l, choisi, mois) {
  const i = l.findIndex(c => c.id === choisi?.id),
    derniere = Math.floor(l.length / 3); // la rangée de « + Construire », la dernière
  return h(
    'div.frise-cycles',
    h(
      'div.cases-saison',
      ...l.map(c =>
        h(
          'button.case-saison',
          {
            class: `${PL.genreCycle(c)}${lire(c, 'aConstruire', false) ? ' acreer' : ''}`,
            'aria-pressed': String(c.id === choisi?.id),
            'aria-label': `${nomCycle(c)}, ${motDuCycle(c)}, ${mois(c)}`,
            on: {
              click: () => {
                etat.cycle = c.id;
                nav.revenir();
              }
            }
          },
          h('b', nomCycle(c)),
          h('span', motDuCycle(c)),
          h('span', mois(c))
        )
      ),
      caseConstruire(racine, nav)
    ),
    i >= 0 && Math.floor(i / 3) === derniere && h('i.pointe-cycle', { 'aria-hidden': 'true', class: `p${i % 3}` })
  );
}

/** « En cours », « À venir », « À créer », « Fini ✓ ». @param {Element} c */
const motDuCycle = c => {
  const g = PL.genreCycle(c);
  return lire(c, 'aConstruire', false) ? P.aCreer : g === 'passe' ? P.finiMot : g === 'encours' ? P.enCoursMot : P.aVenirMot;
};

/** Le mot d'une séance faite, remplacé par ✓. */
const FAITE = 'faite';

/** La page Cycles (W17). @param {HTMLElement} racine @param {Nav} nav */
export function pageCycles(racine, nav) {
  const cycles = mesCycles(),
    ici = nav.revenir;
  if (!cycles.length)
    return [
      carteSaison(racine, nav, undefined),
      h(
        'section.vide',
        { 'data-nom': 'aucun-cycle' },
        picto(PICTOS.plan, { taille: 28 }),
        h('b', P.aucunCycle),
        h('span', P.aucunCycleAide),
        h('button.btn.principal', { on: { click: () => ecrans.assistant(racine, nav.revenir) } }, P.construireCycle),
        h('button.btn', { 'data-nom': 'autres-facons', on: { click: () => panneauConstruire(racine, nav.revenir) } }, P.autresFacons)
      )
    ];
  const vivants = cycles.filter(c => PL.genreCycle(c) !== 'passe');
  const c =
    cycles.find(x => x.id === etat.cycle) ??
    vivants.find(x => PL.genreCycle(x) === 'encours') ??
    vivants[0] ??
    /** @type {Element} */ (cycles.at(-1));
  const seances = mesSeances(),
    ps = prevuesDu(c),
    e = PL.etatCycle(c, ps, seances),
    genre = PL.genreCycle(c),
    src = sourceDe(c),
    vide = Boolean(lire(c, 'aConstruire', false));
  const debut = Number(lire(c, 'debut', 0)),
    fin = PL.finCycle(c),
    x = etatsFeux(c);
  const suivies = seances.filter(s => ps.some(p => p.id === lire(s, 'prevue', '')) && lire(s, 'fin', 0));
  const efforts = suivies.map(s => Number(lire(s, 'effort', 0))).filter(v => v > 0);
  const effort = efforts.length
    ? String(Math.round((efforts.reduce((a, b) => a + b, 0) / efforts.length) * 10) / 10).replace('.', ',')
    : '—';
  const saison = cyclesDeSaison(cycles, saisonDe(debut, moisSaison())),
    autres = cycles.filter(y => !saison.includes(y) && PL.genreCycle(y) !== 'passe'),
    finis = cycles.filter(y => PL.genreCycle(y) === 'passe' && y.id !== c.id),
    restent = genre === 'passe' ? PL.quiPartent(ps, seances).length : 0;
  const avenir = genre === 'avenir',
    dans = Math.max(0, Math.round((lundi(debut) - lundi(Date.now())) / (7 * JOUR))),
    sert =
      String(lire(c, 'objectif', '')) ||
      /** @type {string[]} */ (lire(c, 'objectifs', []))
        .map(id => coffre.trouver(id))
        .filter(o => o && !lire(o, 'supprime', false))
        .map(o => titreDe(/** @type {Element} */ (o)))
        .join(', ');
  const enGrand = h(
    'div.cycle-choisi',
    { 'data-nom': 'cycle', class: vide ? 'acreer' : genre },
    h('span.rang-cours', h('b.nom-cycle', nomCycle(c)), h('span.etat', avenir && !vide ? P.dansSemaines(dans) : motDuCycle(c))),
    h(
      'span.rang-cours.quand-cycle',
      h('span', genre === 'encours' && !vide ? P.semaineSur(e.semaine + 1, e.semaines) : P.nSemaines(e.semaines)),
      h('span', P.du(jourMois(debut), jourMois(fin - JOUR)))
    ),
    src.coach && h('span.quand-cycle', src.long),
    !vide &&
      h(
        'span.phases-bloc.phases-cours',
        { role: 'img', 'aria-label': e.phases.map((p, i) => `S${i + 1} ${nomPhase(p)}`).join(', ') },
        ...e.phases.map((p, i) => h('span', { class: `${p}${genre === 'encours' && i === e.semaine ? ' actuelle' : ''}` }))
      ),
    sert && h('span.sert', h('b', P.sert), ` ${sert}`),
    !vide &&
      h(
        'span.stats-bloc',
        ...(avenir
          ? [
              h('span', h('b', String(e.total)), h('span.petit', P.seancesPrevues)),
              h('span', h('b', un(e.total / Math.max(1, e.semaines))), h('span.petit', P.parSemaine)),
              h('span', h('b', String(x.feux.length)), h('span.petit', P.feuxAAllumer(x.feux.length)))
            ]
          : [
              h('span', h('b', `${e.faites} / ${e.total}`), h('span.petit', P.seances)),
              h('span', h('b', x.feux.length ? `${x.verts} / ${x.feux.length}` : '—'), h('span.petit', P.feux)),
              h('span', h('b', effort), h('span.petit', P.effortMoyen))
            ])
      ),
    vide
      ? h(
          'button.btn.principal',
          { 'data-nom': 'construire-celui-ci', on: { click: () => ecrans.assistant(racine, ici, { cycle: c, etape: 0 }) } },
          P.construireCelui
        )
      : h('button.btn', { 'data-nom': 'fiche-cycle', on: { click: () => ecrans.ficheCycle(racine, c.id, ici) } }, P.ficheEtReglages, ' ›')
  );
  // 1.16 (R77) : un conseil de semaine se lit sur sa semaine ; si aucun cycle ne la contient, il passe devant
  const conseils = conseilsDesSemaines(racine, nav),
    couvertes = new Set(
      conseils
        .map(y => y.lundi)
        .filter(l => cycles.some(y => !lire(y, 'aConstruire', false) && lundi(Number(lire(y, 'debut', 0))) <= l && l < PL.finCycle(y)))
    );
  return [
    carteSaison(racine, nav, c, enGrand),
    // 1.11 (RS43) : fini, mais encore des séances prévues : l'app le dit et propose de le rouvrir
    restent > 0 &&
      Boolean(PL.rouvrirCycle(c, [])) &&
      h(
        'section.rappel.cycle-rouvrir',
        { 'data-nom': 'cycle-a-rouvrir' },
        h('span', P.finiMaisPrevues(restent)),
        h(
          'button.btn',
          {
            on: {
              click: async () => {
                await rouvrir(c.id);
                ici();
                message(P.cycleRouvert);
              }
            }
          },
          C.rouvrir
        )
      ),
    ...conseils.filter(y => !couvertes.has(y.lundi)).map(y => y.el),
    !vide && semaineParSemaine(racine, nav, c, e, ps, seances, conseils),
    x.feux.length > 0 &&
      h(
        'section.carte',
        { 'data-nom': 'feux', style: 'gap:2px' },
        h('h2', C.etapes[5], h('span.petit', P.surN(x.verts, x.feux.length))),
        ...x.feux.map((f, i) => {
          const y = x.etats[i],
            sous = [
              f.type !== 'texte' ? y.compte : '',
              x.feux.length > 1 && x.regle ? (f.obligatoire ? T.programme.obligatoire : T.programme.facultatif) : ''
            ]
              .filter(Boolean)
              .join(' · ');
          const dedans = [
            h('span.feu', { class: y.atteint ? 'vert' : '', 'aria-hidden': 'true' }, y.atteint ? '✓' : ''),
            h('span.lib', texteFeu(f), sous && h('span.petit', sous))
          ];
          return f.type === 'texte'
            ? h(
                'button.ligne-feu',
                {
                  role: 'switch',
                  'aria-checked': String(y.atteint),
                  on: {
                    click: async () => {
                      const n = x.feux.map((g, j) => (j === i && g.type === 'texte' ? { ...g, fait: !g.fait } : g));
                      await changer(coffre.trouver(c.id) ?? c, { feux: n });
                      ici();
                    }
                  }
                },
                ...dedans
              )
            : h('div.ligne-feu', { 'aria-label': `${texteFeu(f)} : ${sous}${y.atteint ? ' ✓' : ''}`, role: 'group' }, ...dedans);
        }),
        x.regle && h('span.petit', { 'data-nom': 'regle-tenue' }, x.tenue ? `✓ ${T.programme.regleTenue}` : T.programme.reglePas)
      ),

    autres.length > 0 &&
      h(
        'section.carte',
        { 'data-nom': 'autres-cycles', style: 'gap:4px' },
        h('h2', P.autresCycles),
        h(
          'div.lignes.lignes-plates',
          ...autres
            .slice()
            .reverse()
            .map(y =>
              h(
                'button.ligne',
                {
                  on: {
                    click: () => {
                      etat.cycle = y.id;
                      ici();
                    }
                  }
                },
                rondSource(y),
                h(
                  'span.lib',
                  nomCycle(y),
                  h(
                    'span.petit',
                    `${P.du(jourMois(Number(lire(y, 'debut', 0))), date(PL.finCycle(y) - JOUR, { day: 'numeric', month: 'short', year: 'numeric' }))} · ${{ encours: P.cycleEnCours, avenir: P.cycleAVenir, passe: P.cycleFini }[PL.genreCycle(y)]}`
                  )
                ),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            )
        )
      ),
    finis.length > 0 &&
      h(
        'button.ligne-seule',
        { 'data-nom': 'cycles-finis', on: { click: () => panneauFinis(finis, ici) } },
        h('b.lib', `${P.cyclesFinis} · ${finis.length}`),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
  ];
}

/**
 * 1.11 (RS33) : les cycles finis, par saison, du plus récent au plus ancien ; toucher en montre un dans la page.
 * @param {Element[]} l
 * @param {() => void} ici
 */
function panneauFinis(l, ici) {
  const m = moisSaison(),
    saisons = [...new Set(l.map(c => saisonDe(Number(lire(c, 'debut', 0)), m).nom))].sort((a, b) => b - a);
  panneau(P.cyclesFinis, fermer =>
    saisons.flatMap(nom => [
      h('span.etiquette', P.saisonDe(nomSaison(nom))),
      h(
        'div.lignes',
        ...l
          .filter(c => saisonDe(Number(lire(c, 'debut', 0)), m).nom === nom)
          .reverse()
          .map(c =>
            h(
              'button.ligne',
              {
                on: {
                  click: () => {
                    etat.cycle = c.id;
                    fermer();
                    ici();
                  }
                }
              },
              h(
                'span.lib',
                nomCycle(c),
                h(
                  'span.petit',
                  P.du(
                    jourMois(Number(lire(c, 'debut', 0))),
                    date(PL.finCycle(c) - JOUR, { day: 'numeric', month: 'short', year: 'numeric' })
                  )
                )
              ),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
      )
    ])
  );
}

/**
 * « Semaine par semaine » (1.5.2, R29 ; 1.6, W17) : une ligne par semaine, sa phase en couleur, faites sur prévues ; la semaine touchée
 * s'ouvre avec ses séances, une seule à la fois, celle en cours ouverte au départ. La ligne touchée ne bouge pas (Q326).
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {Element} c
 * @param {ReturnType<typeof PL.etatCycle>} e
 * @param {Element[]} ps
 * @param {Element[]} seances
 * @param {ReturnType<typeof conseilsDesSemaines>} conseils
 */
function semaineParSemaine(racine, nav, c, e, ps, seances, conseils) {
  const debut = Number(lire(c, 'debut', 0)),
    l0 = lundi(Date.now());
  if (etat.semaineDe !== c.id) {
    etat.semaineDe = c.id;
    etat.semaine = Array.from({ length: e.semaines }, (_, k) => plusJours(debut, 7 * k)).indexOf(l0);
    etat.passees = false;
  }
  // 1.11 (RS33) : pendant le cycle, les semaines passées tiennent sur une ligne
  const iCette = Array.from({ length: e.semaines }, (_, k) => plusJours(debut, 7 * k)).indexOf(l0),
    pliables = iCette > 1 ? iCette : 0;
  const deLaSemaine = (/** @type {number} */ k) =>
    ps
      .filter(
        p =>
          Number(lire(p, 'semaine', -1)) === k ||
          (lire(p, 'semaine', -1) === -1 && lundi(Number(lire(p, 'jour', 0))) === plusJours(debut, 7 * k))
      )
      .sort((a, b) => Number(lire(a, 'jour', 0)) - Number(lire(b, 'jour', 0)));
  const faites = (/** @type {Element[]} */ l) => l.filter(p => PL.statut(p, seances) === 'faite').length;
  const zone = h('div.semaines-sps');
  const mot = (/** @type {Element} */ p) => {
    const st = PL.statut(p, seances);
    return st === 'faite' ? FAITE : st === 'sautee' ? P.sautee : st === 'passee' ? P.passee : '';
  };
  const depliees = () => etat.passees || (etat.semaine >= 0 && etat.semaine < pliables);
  const chevron = (/** @type {boolean} */ o) =>
    picto(PICTOS.chevron, { taille: 18, trait: 2.6, classe: `chevron-sps${o ? ' retourne' : ''}` });
  const lignePassees = () => {
    const l = Array.from({ length: pliables }, (_, k) => deLaSemaine(k)).flat(),
      o = depliees();
    return h(
      'button.ligne-sps',
      {
        'data-nom': 'semaines-passees',
        'aria-expanded': String(o),
        on: {
          click: () => {
            etat.passees = !o;
            if (o && etat.semaine < pliables) etat.semaine = -1;
            dessiner();
          }
        }
      },
      h('span.lib', h('b', P.semainesFaites(pliables)), ` ${P.semainesPassees}`),
      h('b.compte', l.length ? `${faites(l)} / ${l.length}` : ''),
      chevron(o)
    );
  };
  const dessiner = () =>
    zone.replaceChildren(
      ...(pliables ? [lignePassees()] : []),
      ...Array.from({ length: e.semaines }, (_, k) => {
        if (k < pliables && !depliees()) return null;
        const l = plusJours(debut, 7 * k),
          ph = e.phases[k] ?? '',
          ouverte = etat.semaine === k;
        const pl = deLaSemaine(k),
          f = faites(pl);
        return h(
          'div.semaine-sps',
          { class: ouverte ? 'ouverte' : '' },
          h(
            'button.ligne-sps',
            {
              class: l === l0 ? 'actuelle' : '',
              'data-semaine': k,
              'aria-expanded': String(ouverte),
              'aria-label': P.semaineAria(k + 1, nomPhase(ph), f, pl.length) + (l === l0 ? `, ${P.enCours}` : ''),
              on: {
                click: () => {
                  const y = () => zone.querySelector(`[data-semaine="${k}"]`)?.getBoundingClientRect().top ?? 0;
                  const avant = y();
                  etat.semaine = ouverte ? -1 : k;
                  dessiner();
                  window.scrollBy(0, y() - avant);
                  /** @type {HTMLElement|null} */ (zone.querySelector(`[data-semaine="${k}"]`))?.focus({ preventScroll: true });
                }
              }
            },
            h('span.num-phase', { class: ph }, `S${k + 1}`),
            // 1.14 : la semaine en cours a le cadre ocre d'aujourd'hui, comme dans les calendriers
            h('span.lib', nomPhase(ph)),
            pl.length > 0 &&
              h(
                'span.points-jour.points-sps',
                { 'aria-hidden': 'true' },
                ...pl.slice(0, 8).map(p => {
                  const st = PL.statut(p, seances),
                    point = st === 'faite' ? 'fait' : ['sautee', 'passee'].includes(st) ? 'saute' : 'prevu';
                  return h('span', { class: `${classeAct(String(lire(p, 'activite', 'bloc')))} ${point}` });
                })
              ),
            h('b.compte', pl.length ? `${f} / ${pl.length}` : ''),
            chevron(ouverte)
          ),
          ouverte &&
            h(
              'div.seances-sps',
              { class: ph },
              pl.length
                ? pl.map(p =>
                    h(
                      'button.seance-sps',
                      { on: { click: () => ecrans.fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance) } },
                      // 1.5.3 : la pastille dit l'activité, le titre dit la séance (la même forme partout)
                      lettreAct(String(lire(p, 'activite', 'bloc'))),
                      h('span.lib', h('b', date(Number(lire(p, 'jour', 0)), { weekday: 'short', day: 'numeric' })), ` · ${titrePrevue(p)}`),
                      mot(p) === FAITE ? h('span.signe-fait', { role: 'img', 'aria-label': P.faiteMot }, '✓') : h('span.petit', mot(p)),
                      h('span.fleche', { 'aria-hidden': 'true' }, '›')
                    )
                  )
                : h('span.petit', P.rienCetteSemaine)
            ),
          ...conseils.filter(y => y.lundi === l).map(y => y.el)
        );
      }).filter(x => x !== null)
    );
  dessiner();
  return h(
    'section.carte.semaine-par-semaine.deuxieme',
    h('h2', P.semainesDe(nomCycle(c))),
    zone,
    h('div.legende-points', ...Object.entries(P.legendePoints).map(([k, t]) => h('span', h('i', { class: k }), t)))
  );
}

/** Construire, là où viendra le cycle suivant (1.12). @param {HTMLElement} racine @param {Nav} nav */
const caseConstruire = (racine, nav) =>
  h(
    'button.case-saison.case-plus',
    { 'data-nom': 'construire', on: { click: () => panneauConstruire(racine, nav.revenir) } },
    h('b', { 'aria-hidden': 'true' }, '+'),
    h('span', P.construire)
  );

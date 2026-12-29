// Plan › Cycles : la saison, le cycle en cours semaine par semaine, les suivants.

import { avancement, cyclesDeSaison, saisonDe } from '../../noyau/cap.js';
import { date, JOUR, jourMois, lundi, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { butDeSaison, contexte as contexteCap, nomSaison } from '../cap/capcommun.js';
import { C, lettreAct, nomCycle, nomPhase, P, rondSource, sourceDe, titrePrevue } from '../commun/activite.js';
import { h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesBilans, mesCycles, mesSeances, moisSaison, prevuesDu } from '../commun/mesdonnees.js';
import { etatsFeux, texteFeu } from '../cycle/feux.js';
import { rouvrir } from '../cycle/fincycle.js';
import { ecrans } from '../registre.js';
import { etat } from './etatplan.js';
import { panneauConstruire } from './ajouterplan.js';
import { classeAct } from '../commun/activite.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./plan.js').Nav} Nav */

/**
 * La saison, en haut de Cycles (W17, dessiné avec Red) : une case violette par cycle, « Fini ✓ », « En cours », « À venir » ou « À créer ».
 * @param {HTMLElement} racine @param {Nav} nav @param {Element|undefined} choisi
 */
function carteSaison(racine, nav, choisi) {
  const m = moisSaison(),
    s = saisonDe(choisi ? Math.max(Number(lire(choisi, 'debut', 0)), 0) : Date.now(), m),
    // 1.11 (RS33) : ce qui vient ; un cycle fini n'a sa case que s'il est choisi
    l = cyclesDeSaison(mesCycles(), s).filter(c => PL.genreCycle(c) !== 'passe' || c.id === choisi?.id),
    but = butDeSaison(s);
  const bilans =
    l.filter(c => String(lire(c, 'bilan', '')).trim()).length +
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
    l.length
      ? h(
          'div.cases-saison',
          ...l.map(c => {
            const g = PL.genreCycle(c),
              vide = Boolean(lire(c, 'aConstruire', false)),
              k = vide ? 'acreer' : g,
              mot = vide ? P.aCreer : g === 'passe' ? P.finiMot : g === 'encours' ? P.enCoursMot : P.aVenirMot;
            return h(
              'button.case-cycle',
              {
                class: k,
                'aria-pressed': String(c.id === choisi?.id),
                'aria-label': `${nomCycle(c)}, ${mot}, ${mois(c)}`,
                on: {
                  click: () => {
                    etat.cycle = c.id;
                    nav.revenir();
                  }
                }
              },
              ...(k === 'encours' ? dansLeCycle(c, mois(c)) : [h('span.etat', mot), h('b', nomCycle(c)), h('span.mois', mois(c))])
            );
          }),
          caseConstruire(racine, nav)
        )
      : mesCycles().length
        ? h('div.cases-saison', caseConstruire(racine, nav))
        : h('p.petit', { style: 'margin:0' }, P.saisonVide)
  );
}

/**
 * Le cycle en cours, sur toute la largeur (1.13, R63) : son nom, la semaine où j'en suis, ses phases.
 * @param {Element} c @param {string} quand
 */
function dansLeCycle(c, quand) {
  const e = PL.etatCycle(c, prevuesDu(c), mesSeances());
  return [
    h('span.rang-cours', h('b', nomCycle(c)), h('span.etat', P.enCoursMot)),
    h('span.rang-cours', h('span.mois', P.semaineSur(e.semaine + 1, e.semaines)), h('span.mois', quand)),
    h(
      'span.phases-bloc.phases-cours',
      { 'aria-hidden': 'true' },
      ...e.phases.map((p, i) => h('span', { class: `${p}${i === e.semaine ? ' actuelle' : ''}` }))
    )
  ];
}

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
  const mot = vide ? P.aCreer : genre === 'encours' ? P.cycleEnCours : genre === 'avenir' ? P.cycleAVenir : P.cycleFini;
  return [
    carteSaison(racine, nav, c),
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
    h(
      'section.carte.carte-cycle',
      { 'data-nom': 'cycle' },
      h('span.sur-nuit', [mot, src.coach ? src.long : '', P.du(jourMois(debut), jourMois(fin - JOUR))].filter(Boolean).join(' · ')),
      // 1.13 (R63) : en cours, le nom et la semaine sont déjà en grand juste au-dessus
      (genre !== 'encours' || vide) && h('b.titre-jour', nomCycle(c)),
      (genre !== 'encours' || vide) && h('span.sous-jour', P.nSemaines(e.semaines)),
      lire(c, 'objectif', '') && h('span.sert', h('b', P.sert), ` ${String(lire(c, 'objectif', ''))}`),
      !vide &&
        h(
          'span.stats-bloc',
          h('span', h('b', `${e.faites} / ${e.total}`), h('span.petit', P.seances)),
          h('span', h('b', x.feux.length ? `${x.verts} / ${x.feux.length}` : '—'), h('span.petit', P.feux)),
          h('span', h('b', effort), h('span.petit', P.effortMoyen))
        ),
      vide
        ? h(
            'button.btn.principal',
            { 'data-nom': 'construire-celui-ci', on: { click: () => ecrans.assistant(racine, ici, { cycle: c, etape: 0 }) } },
            P.construireCelui
          )
        : h('button.btn', { 'data-nom': 'fiche-cycle', on: { click: () => ecrans.ficheCycle(racine, c.id, ici) } }, P.ficheEtReglages, ' ›')
    ),
    !vide && semaineParSemaine(racine, nav, c, e, ps, seances),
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
 */
function semaineParSemaine(racine, nav, c, e, ps, seances) {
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
              'aria-label': P.semaineAria(k + 1, nomPhase(ph), f, pl.length),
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
            h('span.lib', [nomPhase(ph), l === l0 ? P.enCours : ''].filter(Boolean).join(' · ')),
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
            )
        );
      }).filter(x => x !== null)
    );
  dessiner();
  // les semaines qui se suivent dans la même phase se touchent
  /** @type {Array<{phase: string, de: number, n: number}>} */
  const groupes = [];
  e.phases.forEach((phase, de) => {
    const g = groupes.at(-1);
    if (g?.phase === phase) g.n++;
    else groupes.push({ phase, de, n: 1 });
  });
  return h(
    'section.carte.semaine-par-semaine',
    h('div.ligne-titre-carte', h('b', P.semaines), iCette >= 0 && h('span.petit', P.surN(iCette + 1, e.semaines))),
    h(
      'div.bande-phases',
      { role: 'img', 'aria-label': e.phases.map((x, i) => `S${i + 1} ${nomPhase(x)}`).join(', ') },
      ...groupes.map(g =>
        h(
          'span.groupe-phase',
          { style: `flex:${g.n}` },
          h(
            'span.phases-bloc',
            ...Array.from({ length: g.n }, (_, k) => h('span', { class: `${g.phase}${g.de + k === iCette ? ' actuelle' : ''}` }))
          )
        )
      )
    ),
    zone,
    h('div.legende-points', ...Object.entries(P.legendePoints).map(([k, t]) => h('span', h('i', { class: k }), t)))
  );
}

/** Construire, là où viendra le cycle suivant (1.12). @param {HTMLElement} racine @param {Nav} nav */
const caseConstruire = (racine, nav) =>
  h(
    'button.case-cycle.case-plus',
    { 'data-nom': 'construire', on: { click: () => panneauConstruire(racine, nav.revenir) } },
    h('b.signe-plus', { 'aria-hidden': 'true' }, '+'),
    h('b', P.construire)
  );

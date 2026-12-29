// « Construire mon programme » (Gᴿ 1.6, N31, Q468, toile page 32, W8 à W10) : sept points, du plus loin au plus près, dans l'ordre
// qu'on veut. L'app lit le carnet, propose un thème et trois niveaux d'objectif ; l'athlète choisit. Le cycle lui-même se
// construit dans l'assistant (points 6 et 7). Les réponses restent dans son profil ; rien n'entre dans le plan avant le point 7.

import * as K from '../../noyau/cap.js';
import { date, JOUR, jourMois, minuit, plusJours, prochainLundi, semainesEntre } from '../../noyau/dates.js';
import { INCLINAISONS } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { FREINS, freinsVus, THEMES, troisNiveaux } from '../../noyau/programme.js';
import * as N from '../../noyau/stats.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { contexte, nomGroupe } from '../cap/capcommun.js';
import { nomCycle, P } from '../commun/activite.js';
import { champDate } from '../commun/champdate.js';
import { afficher, h, message } from '../commun/dom.js';
import { listeChoix } from '../commun/listechoix.js';
import {
  activitesProposees,
  bornesCap,
  dureesCap,
  groupeDe,
  mesCycles,
  mesExercices,
  mesObjectifs,
  mesSeances,
  monProfil
} from '../commun/mesdonnees.js';
import { analyse, un } from '../data/analyse.js';
import { aideSur } from '../outils/aide.js';
import { ecrans } from '../registre.js';
import { mesNiveaux } from './gabarits.js';
import { choisirTheme } from './theme.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/programme.js').Frein} Frein */

/**
 * Ce que l'athlète a répondu.
 * @typedef {{lu: boolean, freins: string[], autre: string, theme: string|null, discipline: 'bloc'|'voie'}} Reponses
 */

const X = T.programme;

const SEMAINES_LUES = 12;

/** @returns {Reponses} */
function reponses() {
  const p = monProfil(),
    r = /** @type {Partial<Reponses>} */ (p ? lire(p, 'programme', {}) : {}),
    n = mesNiveaux();
  return {
    lu: Boolean(r.lu),
    freins: Array.isArray(r.freins) ? r.freins : [],
    autre: String(r.autre ?? ''),
    theme: r.theme ?? null,
    discipline: r.discipline === 'voie' || r.discipline === 'bloc' ? r.discipline : n.voie && !n.bloc ? 'voie' : 'bloc'
  };
}

/** @param {Partial<Reponses>} v */
async function garder(v) {
  const p = monProfil(),
    programme = { ...reponses(), ...v };
  if (p) await changer(p, { programme });
  else await ajouter('profil', { programme });
}

/** Les objectifs vivants d'un groupe, le plus proche d'abord. @param {K.Horizon[]} g */
function objectifsDe(g) {
  const x = contexte();
  return mesObjectifs()
    .filter(o => ['encours', 'avenir', 'nonevalue', 'aconfirmer'].includes(K.etatObjectif(o, x)) && g.includes(groupeDe(o)))
    .sort((a, b) => (Number(lire(a, 'echeance', 0)) || 9e15) - (Number(lire(b, 'echeance', 0)) || 9e15));
}

const titreDe = (/** @type {Element} */ o) => String(lire(o, 'titre', ''));

/** Ce que dit le carnet : par discipline, la cote tenue, la suivante, l'inclinaison faible ; les causes ; le rythme. */
function carnet() {
  const x = analyse(),
    t = Date.now(),
    de = plusJours(t, -7 * SEMAINES_LUES),
    causes = N.causes(N.entre(x.notes, de, t));
  const l = /** @type {const} */ (['bloc', 'voie'])
    .map(d => {
      const c = x.chrono(d, 'salle'),
        e = N.etatNiveau(c, de, t, N.plateauDe(monProfil())),
        i = N.inclinaisons(N.entre(N.essaisDe(x.notes, d, 'salle'), de, t), N.connuA(c, t));
      return { d, cote: e.cote, vers: e.vers, incl: i };
    })
    .filter(y => y.cote || x.notes.some(n => n.d === y.d));
  const seances = mesSeances().filter(s => lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= plusJours(t, -56)).length / 8;
  const vus = freinsVus({
    faible: l.map(y => y.incl.faible).find(Boolean) ?? '',
    causes: causes.lignes.map(([k, n]) => /** @type {[string, number]} */ ([k, n])),
    causesAssez: causes.assez
  });
  return { l, causes, seances, vus };
}

/** Les lignes lues dans le carnet. @param {ReturnType<typeof carnet>} c */
function lignesCarnet(c) {
  const ligne = (/** @type {string} */ t, /** @type {string} */ s) => h('div.ligne-lue', h('b', t), s && h('span.petit', s)),
    nomI = (/** @type {string} */ k) => INCLINAISONS[/** @type {'dalle'} */ (k)]?.nom ?? k;
  const out = [];
  for (const y of c.l) {
    out.push(ligne(`${X[y.d]} : ${y.cote || X.pasNiveau}`, y.vers ? X.suivante(y.vers.cote, y.vers.n, y.vers.sur) : ''));
    const bas = y.incl.lignes.find(z => z.k === y.incl.faible),
      haut = y.incl.lignes.filter(z => z.part !== null).sort((a, b) => Number(b.part) - Number(a.part))[0];
    if (bas && haut)
      out.push(
        ligne(
          X.incl(nomI(bas.k), Math.round(Number(bas.part) * 100)),
          X.inclContre(Math.round(Number(haut.part) * 100), nomI(haut.k).toLowerCase())
        )
      );
  }
  if (c.causes.assez)
    out.push(
      ligne(
        X.causes,
        c.causes.lignes
          .slice(0, 2)
          .map(([k, n]) => X.causeN(T.bilan.causes[/** @type {'bras'} */ (String(k))]?.toLowerCase() ?? k, Number(n)))
          .join(' · ')
      )
    );
  if (c.seances) out.push(ligne(`${X.seances} : ${un(c.seances)}`, X.nSemaines(8)));
  return out;
}

/** Le thème : choisi, sinon le premier frein. @param {Reponses} r @returns {string} */
const themeDe = r => r.theme ?? r.freins.find(f => f in THEMES) ?? '';

/** Où on en est : chaque point, fait ou pas. */
function points() {
  const r = reponses(),
    vision = objectifsDe(['vision'])[0],
    annees = objectifsDe(['annees'])[0],
    saison = objectifsDe(['saison', 'cycle'])[0],
    n = mesNiveaux(),
    th = themeDe(r);
  const brouillon = Object.values(coffre.lesBrouillons())[0],
    vient = mesCycles().find(c => PL.genreCycle(c) === 'avenir' && !lire(c, 'aConstruire', false));
  const nom = (/** @type {number} */ i) => (i === 1 ? nomGroupe('annees') : X.etapes[i][0]);
  return [
    { fait: !!vision, sous: vision && titreDe(vision) },
    { fait: !!annees, sous: annees && titreDe(annees) },
    {
      fait: r.lu,
      sous: r.lu
        ? [n.bloc && `${X.bloc.toLowerCase()} ${n.bloc}`, n.voie && `${X.voie.toLowerCase()} ${n.voie}`].filter(Boolean).join(', ')
        : ''
    },
    {
      fait: r.freins.length > 0,
      sous: [
        r.freins.map(f => (f === 'autre' ? r.autre || X.autre : X.freins[/** @type {'devers'} */ (f)])).join(', '),
        th && X.themes[/** @type {'devers'} */ (th)]
      ]
        .filter(Boolean)
        .join(' · ')
    },
    { fait: !!saison, sous: saison && titreDe(saison) },
    { fait: Boolean(brouillon || vient), sous: brouillon ? String(brouillon.b.nom || T.cycle.sansNom) : vient ? nomCycle(vient) : '' },
    { fait: Boolean(vient && !brouillon), sous: vient && !brouillon ? nomCycle(vient) : '' }
  ].map((x, i) => ({ ...x, nom: nom(i), sous: x.sous || X.etapes[i][1] }));
}

/** Le chemin (W8). @param {HTMLElement} racine @param {() => void} retour */
export function ecranProgramme(racine, retour) {
  const ici = () => ecranProgramme(racine, retour);
  // il lit douze semaines : au début de l'année, la précédente se déchiffre (Q246)
  const avant = new Date(plusJours(Date.now(), -7 * SEMAINES_LUES)).getFullYear();
  if (!coffre.anneeOuverte(avant))
    coffre
      .ouvrirAnnee(avant)
      .then(() => {
        if (document.querySelector('[data-ecran="programme"]')) ici();
      })
      .catch(() => {});
  const l = points(),
    suivant = l.findIndex(x => !x.fait),
    k = suivant < 0 ? 5 : suivant;
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'programme', 'data-nom-chemin': X.court },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', X.titre)),
      h(
        'div.contenu',
        h('p.aide', X.intro),
        h(
          'section.carte.chemin-programme',
          { 'data-nom': 'points' },
          ...l.map((x, i) =>
            h(
              'button.point-programme',
              {
                class: x.fait ? 'fait' : i === k ? 'actif' : '',
                'data-point': i + 1,
                'aria-label': `${i + 1}. ${x.nom}${x.fait ? ' ✓' : ''} : ${x.sous}`,
                on: { click: () => ouvrir(racine, i, ici) }
              },
              h('span.rond-point', { 'aria-hidden': 'true' }, x.fait ? '✓' : String(i + 1)),
              h('span.lib', h('b', x.nom), h('span.petit', x.sous)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
        ),
        h('section.carte', { style: 'gap:4px' }, h('b', X.direct), h('span.petit', X.directAide)),
        h('button.btn-texte', { 'data-nom': 'aide-programme', on: { click: () => aideSur(racine, X.titre, ici) } }, `${X.aide} ›`)
      ),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, X.plusTard),
        h('button.btn.principal', { 'data-nom': 'continuer', on: { click: () => ouvrir(racine, k, ici) } }, X.continuer)
      )
    )
  );
}

/** Ouvrir un point. @param {HTMLElement} racine @param {number} i @param {() => void} ici */
function ouvrir(racine, i, ici) {
  const suite = () => (i < 6 ? ouvrir(racine, i + 1, ici) : ici());
  if (i === 0 || i === 1) {
    const o = objectifsDe([i ? 'annees' : 'vision'])[0],
      d = dureesCap();
    if (o) ecrans.ficheObjectif(racine, o.id, ici);
    else
      ecrans.editeurObjectif(racine, ici, undefined, i ? { echeance: plusJours(Date.now(), Math.round((365.25 * (d.de + d.a)) / 2)) } : {});
  } else if (i === 2) ecranCarnet(racine, ici, suite);
  else if (i === 3) ecranFreins(racine, ici, suite);
  else if (i === 4) ecranSaison(racine, ici, suite);
  else construire(racine, ici, i === 6);
}

/**
 * Le cadre d'un point : son titre, « 4 sur 7 », Passer et Suivant.
 * @param {HTMLElement} racine
 * @param {number} i
 * @param {() => void} retour
 * @param {() => void} passer
 * @param {() => void|Promise<void>} suivant
 * @param {Array<HTMLElement|false|null>} corps
 */
function cadre(racine, i, retour, passer, suivant, corps) {
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `programme-${i + 1}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('span.chemin', `${T.cap.titre} › ${X.court} · ${X.etapeSur(i + 1)}`), h('h1', X.etapes[i][0]))
      ),
      h('div.contenu', ...corps),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: passer } }, X.passer),
        h('button.btn.principal', { 'data-nom': 'suivant', on: { click: () => suivant() } }, X.suivant)
      )
    )
  );
}

const carteCarnet = () => {
  const l = lignesCarnet(carnet());
  return h(
    'section.carte',
    { style: 'gap:2px', 'data-nom': 'carnet-lu' },
    h('h2', X.carnet, h('span.petit', X.nSemaines(SEMAINES_LUES))),
    ...(l.length ? l : [h('p.aide', X.peu)])
  );
};

/**
 * Où j'en suis.
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {() => void} suite
 */
function ecranCarnet(racine, retour, suite) {
  cadre(
    racine,
    2,
    retour,
    suite,
    async () => {
      await garder({ lu: true });
      suite();
    },
    [carteCarnet()]
  );
}

/**
 * Ce qui me freine, et le thème (W9).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {() => void} suite
 */
function ecranFreins(racine, retour, suite) {
  const c = carnet(),
    r = reponses(),
    ici = () => ecranFreins(racine, retour, suite),
    vus = !r.freins.length && c.vus.length > 0,
    freins = r.freins.length ? r.freins : c.vus;
  const th = r.theme ?? themeDe({ ...r, freins }),
    t = th ? THEMES[/** @type {Frein} */ (th)] : null,
    noms = new Set(mesExercices().map(f => f.nom));
  const n = t ? [...new Set([...t.bloc, ...t.voie, ...t.renfo, ...t.souple])].filter(x => noms.has(x)).length : 0;
  cadre(
    racine,
    3,
    retour,
    suite,
    async () => {
      if (freins.length) await garder({ freins, theme: th });
      suite();
    },
    [
      carteCarnet(),
      h('h2.titre-section', X.bloque),
      h('p.aide', `${X.bloqueAide}${vus ? ` ${X.bloqueVu}` : ''}`),
      listeChoix({
        titre: X.bloque,
        aria: X.bloque,
        vide: X.aucun,
        nom: 'freins',
        max: 2,
        choix: [...FREINS.map(k => ({ k, t: X.freins[k] })), { k: 'autre', t: X.autre }],
        choisis: freins,
        autre: { cle: 'autre', texte: r.autre, aide: X.autreAide },
        fini: async (l, autre) => {
          await garder({ freins: l, autre, theme: null });
          ici();
        }
      }),
      freins.includes('doigts') && h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.doigtsAide)),
      freins.includes('peur') && h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.peurAide)),
      h(
        'section.carte.carte-theme',
        { 'data-nom': 'theme', style: 'gap:6px' },
        h('span.petit', X.theme),
        h('b.nom-theme', th ? X.themes[/** @type {'devers'} */ (th)] : X.sansTheme),
        t && h('span', X.fil(t.fil, n)),
        h(
          'button.btn',
          {
            'data-nom': 'changer-theme',
            on: {
              click: () =>
                choisirTheme(th, async v => {
                  await garder({ freins, theme: v });
                  ici();
                })
            }
          },
          X.changerTheme
        )
      )
    ]
  );
}

/** Ce qui est choisi dans « Ma saison », tant qu'on n'a pas quitté l'app. */
const saison = { echeance: 0, niveau: '' };

/**
 * Ma saison : un objectif parmi trois niveaux, puis les cycles jusqu'à lui (W10).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {() => void} suite
 */
function ecranSaison(racine, retour, suite) {
  const ici = () => ecranSaison(racine, retour, suite),
    r = reponses(),
    deja = objectifsDe(['saison', 'cycle'])
      .filter(o => Number(lire(o, 'echeance', 0)))
      .at(-1),
    auj = minuit(Date.now());
  if (!saison.echeance || saison.echeance <= auj) saison.echeance = plusJours(bornesCap().saison, -1);
  const fin = deja ? Number(lire(deja, 'echeance', 0)) : saison.echeance,
    semaines = Math.max(0, semainesEntre(auj, fin)),
    n = mesNiveaux()[r.discipline],
    disciplines = /** @type {const} */ (['bloc', 'voie']).filter(d => activitesProposees().some(a => a.cle === d));
  const niveaux = troisNiveaux(r.discipline, n, semaines, themeDe(r) === 'devers');
  const criteres = (/** @type {typeof niveaux[number]} */ v) =>
    /** @type {K.Critere[]} */ ([
      { type: 'cote', discipline: r.discipline, cote: v.cote, n: v.n, semaines: 0 },
      ...(v.devers ? [{ type: 'cote', discipline: r.discipline, cote: v.cote, n: 1, inclinaison: 'devers', semaines: 0 }] : [])
    ]);
  const choix = (/** @type {string} */ k, /** @type {string} */ t, /** @type {string} */ s, /** @type {() => void} */ f) =>
    h(
      'button.choix-niveau',
      { role: 'radio', 'aria-checked': String(saison.niveau === k), 'data-niveau': k, on: { click: f } },
      h('span.lib', h('b', t), h('span', s)),
      h('span', { 'aria-hidden': 'true' }, saison.niveau === k ? '✓' : '')
    );
  const jusque = mesCycles().filter(c => PL.genreCycle(c) !== 'passe' && Number(lire(c, 'debut', 0)) < fin);
  const cycles = h(
    'section.carte',
    { style: 'gap:4px', 'data-nom': 'cycles-jusque-la' },
    h('h2', X.cycles, jusque.length ? h('span.petit', String(jusque.length)) : null),
    jusque.length
      ? h(
          'div.lignes.lignes-plates',
          ...jusque.map(c =>
            h(
              'button.ligne',
              { on: { click: () => ecrans.ficheCycle(racine, c.id, ici) } },
              h(
                'span.lib',
                nomCycle(c),
                h(
                  'span.petit',
                  [
                    P.du(jourMois(Number(lire(c, 'debut', 0))), jourMois(PL.finCycle(c) - JOUR)),
                    lire(c, 'aConstruire', false) ? P.aCreer.toLowerCase() : ''
                  ]
                    .filter(Boolean)
                    .join(' · ')
                )
              ),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
        )
      : h('span.petit', X.cyclesAide),
    h(
      'button.btn',
      { 'data-nom': 'poser-cycles', disabled: !deja, on: { click: () => ecrans.construireSaison(racine, ici, deja?.id) } },
      X.poser
    ),
    !deja && h('span.petit', X.dAbordObjectif)
  );
  const suivant = async () => {
    const v = niveaux.find(x => x.cle === saison.niveau);
    if (deja || !v) {
      suite();
      return;
    }
    const cible = objectifsDe(['annees'])[0],
      o = await ajouter('objectif', {
        titre: X.but(v.n, v.cote, r.discipline, v.devers),
        sorte: 'resultat',
        criteres: criteres(v),
        echeance: saison.echeance,
        horizon: '',
        debut: auj,
        sert: cible ? [cible.id] : [],
        note: ''
      });
    saison.niveau = '';
    ici();
    message(X.objectifCree, {
      annuler: async () => {
        await supprimer([coffre.trouver(o.id) ?? o]);
        ici();
      }
    });
  };
  const quand = champDate({
    valeur: saison.echeance,
    aria: X.quand,
    nom: 'fin-saison',
    repos: () => plusJours(bornesCap().saison, -1),
    change: t => {
      if (t > auj) saison.echeance = t;
    },
    fini: ici
  });
  cadre(
    racine,
    4,
    retour,
    suite,
    suivant,
    deja
      ? [
          h(
            'section.carte',
            { style: 'gap:6px', 'data-nom': 'deja' },
            h('h2', X.dejaObjectif),
            h(
              'div.lignes.lignes-plates',
              h(
                'button.ligne',
                { on: { click: () => ecrans.ficheObjectif(racine, deja.id, ici) } },
                h('span.lib', titreDe(deja), h('span.petit', date(fin, { day: 'numeric', month: 'long', year: 'numeric' }))),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            ),
            h('span.petit', X.reste(n ?? '', semaines))
          ),
          cycles
        ]
      : [
          h('h2.titre-section', X.jusquOu(date(fin, { day: 'numeric', month: 'long' }))),
          h('p.aide', X.reste(n ?? '', semaines)),
          disciplines.length > 1 &&
            h(
              'div.segments',
              { role: 'group', 'aria-label': X.discipline },
              ...disciplines.map(d =>
                h(
                  'button',
                  {
                    'aria-pressed': String(r.discipline === d),
                    on: {
                      click: async () => {
                        await garder({ discipline: d });
                        ici();
                      }
                    }
                  },
                  X[d]
                )
              )
            ),
          h('label.champ', X.quand, quand),
          h(
            'div.choix-niveaux',
            { role: 'radiogroup', 'aria-label': X.etapes[4][0] },
            ...niveaux.map(v =>
              choix(v.cle, X.niveaux[v.cle], X.but(v.n, v.cote, r.discipline, v.devers), () => {
                saison.niveau = saison.niveau === v.cle ? '' : v.cle;
                ici();
              })
            ),
            choix('moi', X.niveaux.moi, X.moiAide, () => ecrans.editeurObjectif(racine, ici, undefined, { echeance: saison.echeance }))
          ),
          h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.reperes)),
          cycles
        ]
  );
}

/**
 * Mon cycle, puis Relire et créer : l'assistant, déjà rempli (thème, fil rouge, objectif, date) ; un brouillon commencé se reprend.
 * @param {HTMLElement} racine @param {() => void} retour @param {boolean} [relire]
 */
function construire(racine, retour, relire = false) {
  const [id, commence] = Object.entries(coffre.lesBrouillons()).sort((a, b) => b[1].date - a[1].date)[0] ?? [];
  if (commence) {
    const c = id ? coffre.trouver(id) : undefined;
    ecrans.assistant(racine, retour, { ...(c ? { cycle: c } : {}), reprendre: true, ...(relire ? { reprendreA: 6 } : {}) });
    return;
  }
  const r = reponses(),
    th = themeDe(r),
    vide = mesCycles().find(c => lire(c, 'aConstruire', false) && PL.genreCycle(c) !== 'passe');
  const buts = objectifsDe(['cycle', 'saison']).slice(0, 1);
  ecrans.assistant(racine, retour, {
    ...(vide ? { cycle: vide } : {}),
    etape: 1,
    preparer: b => {
      if (!vide)
        b.debut = Math.max(
          prochainLundi(),
          ...mesCycles()
            .filter(c => PL.genreCycle(c) !== 'passe')
            .map(PL.finCycle)
        );
      if (th) {
        b.theme = th;
        if (!b.filRouge.trim()) b.filRouge = THEMES[/** @type {Frein} */ (th)].fil;
        if (!b.nom.trim()) b.nom = X.themes[/** @type {'devers'} */ (th)];
      }
      for (const o of buts) if (!b.objectifs.includes(o.id)) b.objectifs.push(o.id);
    }
  });
}

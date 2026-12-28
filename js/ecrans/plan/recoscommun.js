// Les recommandations en mots, et ce que l'athlète en a fait. Les règles sont dans noyau/recos.js.

import { etatObjectif } from '../../noyau/cap.js';
import { date, JOUR, minuit, plusJours } from '../../noyau/dates.js';
import { INCLINAISONS } from '../../noyau/echelles.js';
import { rangGrimpeur } from '../../noyau/entrainement.js';
import { lire } from '../../noyau/modele.js';
import * as R from '../../noyau/recos.js';
import { pauseEnCours } from '../../noyau/reprise.js';
import * as N from '../../noyau/stats.js';
import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { contexte } from '../cap/capcommun.js';
import { sourceDe } from '../commun/activite.js';
import {
  affiche,
  mesCycles,
  mesDouleurs,
  mesExercices,
  mesJours,
  mesMesures,
  mesObjectifs,
  mesPrevues,
  mesRecos,
  mesSeances,
  mesTests,
  monProfil,
  signaux
} from '../commun/mesdonnees.js';
import { phraseSignal } from '../corps/signal.js';
import { mesNiveaux } from '../cycle/gabarits.js';
import { analyse } from '../data/analyse.js';
import { limitesDuMoment } from './conseils.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/recos.js').Reco} Reco */

const X = T.recos;

const SEMAINE = 7 * JOUR;

/** Ce que les règles regardent. @returns {import('../../noyau/recos.js').Donnees} */
export function donnees() {
  const x = analyse(),
    t = Date.now(),
    de = plusJours(t, -91),
    ctx = contexte();
  const niveaux = /** @type {const} */ (['bloc', 'voie']).map(d => {
    const c = x.chrono(d, 'salle'),
      e = N.etatNiveau(c, de, t, N.plateauDe(monProfil()));
    return {
      d,
      plateau: e.mot === 'plateau' && e.vers ? { cote: e.cote, vise: e.vers.cote, semaines: Math.floor((t - e.depuis) / SEMAINE) } : null,
      faible: N.inclinaisons(N.entre(N.essaisDe(x.notes, d, 'salle'), de, t), N.connuA(c, t)).faible
    };
  });
  return {
    nomIncl: k => T.recos.incl[/** @type {'dalle'} */ (k)],
    rang: rangGrimpeur(mesNiveaux()),
    dures: limitesDuMoment().dures,
    signaux: signaux(),
    prevues: mesPrevues(),
    seances: mesSeances(),
    cycles: mesCycles(),
    faits: x.faits,
    objectifs: mesObjectifs(),
    niveaux,
    mesures: mesMesures(),
    tests: mesTests(),
    fiches: mesExercices(),
    atteint: o => ['atteint', 'aconfirmer'].includes(etatObjectif(o, ctx))
  };
}

/** Le point du lundi, s'il attend une réponse. */
export const lundiDuMoment = () =>
  affiche('lundi')
    ? R.pointDuLundi({
        prevues: mesPrevues(),
        seances: mesSeances(),
        jours: mesJours(),
        douleurs: mesDouleurs(),
        cycles: mesCycles(),
        signaux: signaux(),
        journal: mesRecos()
      })
    : null;

/**
 * Les propositions à montrer, et celles qui attendent. La proposition du lundi compte comme une des deux, et remplace
 * « alléger la séance » : on ne demande pas deux fois la même chose (Q432.3).
 */
export function propositions() {
  if (!affiche('recos')) return { l: /** @type {Reco[]} */ ([]), reste: 0 };
  // 1.6 : pendant la pause, c'est la carte de Plan qui parle
  const lundi = Boolean(lundiDuMoment()?.alleger),
    enPause = pauseEnCours(mesSeances()) !== null,
    tout = R.recommandations(donnees(), mesRecos()).filter(r => (!lundi || r.code !== 'alleger') && !(enPause && r.code === 'reprise'));
  const max = R.MAX - (lundi ? 1 : 0);
  return { l: tout.slice(0, max), reste: Math.max(0, tout.length - max) };
}

export const jourDe = (/** @type {Element} */ p) => Number(lire(p, 'jour', 0));

export const nomJour = (/** @type {number} */ t) => date(t, { weekday: 'long' });

export const long = (/** @type {number} */ t) => date(t, { weekday: 'long', day: 'numeric', month: 'long' });

/** La première lettre en majuscule. */
/**
 * Ce que dit une proposition : le constat, la proposition, et une phrase dessous.
 * @param {Reco} r
 * @returns {{fait: string, titre: string, sous: string}}
 */
export function phrases(r) {
  const p = r.prevues?.[0],
    src = p ? sourceDe(p) : null,
    parlez = src?.coach ? X.parlezEn(src.nom) : '';
  const cs = r.cycle ? sourceDe(r.cycle) : null,
    parlezC = cs?.coach ? X.parlezEnCycle(cs.nom) : '';
  const quand = r.cycle ? X.filRougeQuand(date(Number(lire(r.cycle, 'debut', 0)), { day: 'numeric', month: 'long' })) : X.filRougeNouveau;
  const d = r.discipline ? X.disciplines[r.discipline] : '';
  if (r.code === 'alleger' && r.signal && p) {
    const l = signaux(),
      hausse = l.find(s => s.code === 'hausse');
    const fait = phraseSignal(r.signal, false);
    return {
      fait: r.signal.sujet === 'etat' && hausse ? X.et(fait, `${X.charge(hausse.pct ?? 0)}.`) : fait,
      titre: jourDe(p) === minuit(Date.now()) ? X.allegerAujourdhui : X.alleger(nomJour(jourDe(p))),
      sous: parlez || X.allegerSous
    };
  }
  if (r.code === 'reprise')
    return { fait: X.repriseFait(r.jours ?? 0), titre: X.reprise(r.prevues?.length ?? 1), sous: parlez || X.repriseSous };
  if (r.code === 'collees' && p)
    return { fait: X.colleesFait, titre: X.collees(nomJour(jourDe(p)), nomJour(r.vers ?? 0)), sous: parlez || X.colleesSous };
  if (r.code === 'temps')
    return { fait: X.tempsFait(r.jours ?? 0, r.sur ?? 0), titre: X.temps(r.n ?? 1, r.de ?? 1), sous: parlezC || X.tempsSous };
  if (r.code === 'retard' && r.objectif)
    return { fait: X.retardFait(String(lire(r.objectif, 'titre', '')), r.jours ?? 0), titre: X.retard, sous: X.retardSous };
  if (r.code === 'filrouge')
    return {
      fait: r.incl
        ? X.faibleFait(d, INCLINAISONS[/** @type {'dalle'} */ (r.incl)]?.nom ?? r.incl)
        : X.plateauFait(d, r.cote ?? '', r.semaines ?? 0, r.vise ?? ''),
      titre: X.filRouge(filRougeDe(r)),
      sous: [quand, parlezC].filter(Boolean).join(' ')
    };
  if (r.code === 'negligee' && r.objectif)
    return {
      fait: X.negligeeFait(String(lire(r.objectif, 'titre', '')), r.discipline ?? 'bloc', r.n ?? 0),
      titre: X.negligee(d.toLowerCase()),
      sous: [quand, parlezC].filter(Boolean).join(' ')
    };
  const f = mesExercices().find(y => y.id === r.fiche);
  return {
    fait: X.testFait(r.test ?? ''),
    titre: X.test(f?.nom ?? ''),
    sous: p ? [X.testSous(nomJour(jourDe(p))), parlez].filter(Boolean).join(' ') : X.testNouvelle
  };
}

/** @param {Reco} r */
export const filRougeDe = r => (r.incl ? (INCLINAISONS[/** @type {'dalle'} */ (r.incl)]?.nom ?? r.incl) : (r.vise ?? ''));

/**
 * Ce qu'on a répondu, dans le journal.
 * @param {{code: string, cle: string, gravite: number}} r
 * @param {{fait: string, titre: string}} t
 * @param {'appliquee'|'repoussee'|'vue'} choix
 */
export const noter = (r, t, choix) =>
  ajouter('reco', {
    date: Date.now(),
    code: r.code,
    cle: r.cle,
    titre: t.titre,
    raison: t.fait,
    choix,
    gravite: r.gravite,
    rouverte: false
  });

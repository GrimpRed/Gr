// Stats (Gᴿ 1.4, Q401 à Q405, D13, seuils de MESURES.md M1 à M6). Aucun DOM ; l'écran écrit les phrases.
// Tout se calcule à partir de ce qui est déjà noté. Des conventions de l'app, à revoir avec l'usage.

import { reussisQuiGlissent, tauxQuiGlisse } from './glisse.js';
import { compte, coteCommune, duree, enPourcent, tauxTenu } from './calculs.js';
import { mediane } from './capacites.js';
import { JOUR, lundi, minuit, plusJours } from './dates.js';
import { COMMUNE, rang } from './echelles.js';
import { bilanLigne, cleVoie } from './falaise.js';
import { estSupprime, lire } from './modele.js';
import { angleDe, inclinaisonDe } from './pan.js';
import { ALLEGE } from './plan.js';
import { dansBornes, debutFenetre, finDeVie, partFaite, REGLE } from './regleniveau.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {import('./calculs.js').Lieu} Lieu */
/** @typedef {import('./regleniveau.js').Regle} Regle */
/** @typedef {import('./regleniveau.js').EnPlace} EnPlace */
/** @typedef {ReturnType<typeof chronologie>} Chrono */
/** @typedef {'hausse'|'baisse'|'retrouve'|'plateau'|'stable'|'ancien'|'gris'} MotNiveau */
/** @typedef {'4s'|'3m'|'1a'|'tout'} Raccourci */

/**
 * Un essai, prêt à compter. `r` : rang dans l'échelle commune (-1 : cote inconnue) ; `compte` : faux pour une
 * moulinette en falaise (Q354) ; `comp` : une réussite de compétition, qui compte pour le niveau seulement.
 * @typedef {{t: number, d: Discipline, falaise: boolean, r: number, bloc: string, ok: boolean, compte: boolean, comp: boolean,
 * cause: string, incl: string, seance: string, salle: string, premier: boolean, gros?: string}} Note   gros : compté « En gros » (1.5.1), l'identifiant
 * du passage
 */

const SEMAINE = 7 * JOUR;

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

const num = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0)) || 0;

// ---- Plateau ----
export const PLATEAU_BORNES = /** @type {const} */ ([2, 52]);

/** « Plateau » (Q416) : le même niveau pendant ce nombre de semaines ; 8 au départ, réglable dans « Ma règle ». */
export const PLATEAU = 8;

/** @param {Element|undefined} profil */
export const plateauDe = profil => {
  const n = profil ? lire(profil, 'plateauSemaines', PLATEAU) : PLATEAU;
  return dansBornes(n, PLATEAU_BORNES) ? Number(n) : PLATEAU;
};

// ---- Les essais ----
/**
 * Les passages en notes, du plus ancien au plus récent.
 * @param {Element[]} passages
 * @param {(id: string) => Element|undefined} trouver
 * @returns {Note[]}
 */
export function noter(passages, trouver) {
  /** @type {Set<string>} */
  const vus = new Set();
  return vivants(passages)
    .filter(p => num(p, 'heure'))
    .sort((a, b) => num(a, 'heure') - num(b, 'heure') || a.id.localeCompare(b.id))
    .map(p => {
      const id = String(lire(p, 'bloc', '')),
        b = id ? trouver(id) : undefined;
      const c = coteCommune(p, trouver);
      const d = /** @type {Discipline} */ (
        c?.discipline ?? (String(b ? lire(b, 'discipline', 'bloc') : lire(p, 'discipline', 'bloc')) === 'voie' ? 'voie' : 'bloc')
      );
      const falaise = b ? b.type === 'ligne' : Boolean(lire(p, 'falaise', false));
      const cle = cleVoie(p),
        premier = !!id && !vus.has(cle); // « nouveau » sans bloc : on ne sait pas si c'est au premier essai
      if (cle) vus.add(cle);
      return {
        t: num(p, 'heure'),
        d,
        falaise,
        r: c ? rang(c.discipline, c.eq) : -1,
        bloc: cle,
        ok: lire(p, 'resultat') === 'ok',
        compte: compte(p, { discipline: d, falaise }),
        comp: Boolean(lire(p, 'competition', false)),
        cause: String(lire(p, 'cause', '')),
        incl: angleDe(p) !== null ? inclinaisonDe(Number(angleDe(p))) : b ? String(lire(b, 'inclinaison', '')) : '',
        seance: String(lire(p, 'seance', '')),
        salle: String(b ? lire(b, 'salle', '') : lire(p, 'salle', '')),
        premier,
        ...(lire(p, 'enGros', false) ? { gros: p.id } : {})
      };
    });
}

/**
 * Les essais d'une discipline et d'un lieu, sans les compétitions.
 * @param {Note[]} notes
 * @param {Discipline} d
 * @param {Lieu} lieu
 */
export const essaisDe = (notes, d, lieu) => notes.filter(x => !x.comp && x.d === d && x.falaise === (lieu === 'falaise'));

/**
 * @template {{t: number}} T
 * @param {T[]} l
 * @param {number} de
 * @param {number} a
 * @returns {T[]} fin exclue
 */
export const entre = (l, de, a) => l.filter(x => x.t >= de && x.t < a);

/**
 * Le plus dur réussi (1.9, PR1) : la cote la plus dure, réussie une fois suffit ; « En gros » et une compétition comptent. En
 * falaise, une voie compte en tête seulement (Q354). La première fois à cette cote. null si rien n'est réussi.
 * @param {Note[]} notes @param {Discipline} d @param {Lieu} lieu @param {number} [a] jusqu'à cet instant
 * @returns {{r: number, cote: string, t: number, bloc: string, seance: string}|null}
 */
export function plusDur(notes, d, lieu, a = Infinity) {
  let m = null;
  for (const x of notes)
    if (x.ok && x.compte && x.r >= 0 && x.d === d && x.falaise === (lieu === 'falaise') && x.t <= a && (!m || x.r > m.r)) m = x;
  return m ? { r: m.r, cote: COMMUNE[d][m.r], t: m.t, bloc: m.comp ? '' : m.bloc.split(/[#@]/)[0], seance: m.seance } : null;
}

// ---- Le niveau dans le temps (M5) ----
/** Premier rang dont l'heure est ≥ t. @param {Note[]} l @param {number} t */
function borne(l, t) {
  let a = 0,
    b = l.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (l[m].t < t) a = m + 1;
    else b = m;
  }
  return a;
}

/**
 * Les blocs différents réussis dans la fenêtre qui finit en t, chacun à son meilleur rang, du plus dur au plus facile.
 * @param {Note[]} l
 * @param {Regle} g
 * @param {number} t
 * @returns {Array<{bloc: string, salle: string, r: number}>}
 */
function fenetre(l, g, t) {
  /** @type {Map<string, {bloc: string, salle: string, r: number}>} */
  const m = new Map();
  for (let i = borne(l, debutFenetre(g, t)); i < l.length && l[i].t <= t; i++)
    if ((m.get(l[i].bloc)?.r ?? -1) < l[i].r) m.set(l[i].bloc, { bloc: l[i].bloc, salle: l[i].salle, r: l[i].r });
  return [...m.values()].sort((a, b) => b.r - a.r);
}

/**
 * Essais et réussites à une cote, dans la fenêtre qui finit en t, sur les blocs déjà réussis seulement (1.16, R81) : un projet pas
 * encore réussi ne fait pas baisser la réussite.
 * @param {Note[]} essais
 * @param {Regle} g
 * @param {number} t
 * @param {number} r
 */
function tauxA(essais, g, t, r) {
  const e = { ok: 0, essais: 0 },
    de = borne(essais, debutFenetre(g, t)),
    faits = new Set();
  for (let i = de; i < essais.length && essais[i].t <= t; i++) if (essais[i].ok && essais[i].bloc) faits.add(essais[i].bloc);
  for (let i = de; i < essais.length && essais[i].t <= t; i++)
    if (essais[i].r === r && faits.has(essais[i].bloc)) {
      e.essais++;
      if (essais[i].ok) e.ok++;
    }
  return e;
}

/**
 * Ce qui a été gagné, dans le temps : la part des blocs en place sert à gagner une cote ; ensuite il suffit d'assez de réussites
 * récentes pour la garder (1.16, Q556).
 * @param {Note[]} l les réussites
 * @param {Regle} g
 * @param {EnPlace[]} murs
 * @returns {Array<{t: number, r: number}>}
 */
function gagnes(l, g, murs) {
  const ts = [...new Set(l.flatMap(x => [x.t, finDeVie(g, x.t)]))].filter(t => t < Infinity).sort((a, b) => a - b);
  /** @type {Array<{t: number, r: number}>} */
  const out = [];
  const glisse = reussisQuiGlissent(l, g);
  let acquis = -1;
  for (const t of ts) {
    glisse.aller(t);
    const base = glisse.rang();
    acquis = Math.min(acquis, base);
    const f = base > acquis ? glisse.liste() : [];
    for (let r = base; r > acquis; r--)
      if (partFaite(murs, f, r, t, g.part ?? 0).ok) {
        acquis = r;
        break;
      }
    if (acquis !== (out.at(-1)?.r ?? -1)) out.push({ t, r: acquis });
  }
  return out;
}

/**
 * Le niveau (rang) à un instant, -1 si la règle n'est pas remplie.
 * @param {{reussites: Note[], essais: Note[], regle: Regle, gagnes: Array<{t: number, r: number}>|null}} c
 * @param {number} t
 */
function rangA(c, t) {
  const r = c.gagnes ? (c.gagnes.filter(x => x.t <= t).at(-1)?.r ?? -1) : (fenetre(c.reussites, c.regle, t)[c.regle.n - 1]?.r ?? -1);
  return avecTaux(r, c.regle, x => tauxA(c.essais, c.regle, t, x));
}

/** Le premier rang, en descendant, où la réussite demandée est là. @param {number} r @param {Regle} g @param {(r: number) => {ok: number, essais: number}} a */
function avecTaux(r, g, a) {
  if (g.taux)
    for (; r >= 0; r--) {
      const e = a(r);
      if (e.essais && tauxTenu(e, g.taux)) break;
    }
  return r;
}

/**
 * Le niveau d'une discipline et d'un lieu, dans le temps : les réussites qui comptent et chaque changement.
 * @param {Note[]} notes @param {Discipline} d @param {Lieu} lieu @param {Regle} regle
 * @param {EnPlace[]} [murs] les blocs des salles et leur temps sur le mur ; sans eux, la part ne demande rien
 */
export function chronologie(notes, d, lieu, regle, murs = []) {
  const l = notes.filter(x => x.ok && x.compte && x.bloc && x.r >= 0 && x.d === d && x.falaise === (lieu === 'falaise'));
  const essais = regle.taux ? notes.filter(x => !x.comp && x.compte && x.r >= 0 && x.d === d && x.falaise === (lieu === 'falaise')) : [];
  const ici = regle.part && lieu === 'salle' ? murs.filter(m => m.d === d) : [];
  const c = { reussites: l, essais, regle, murs: ici, gagnes: ici.length ? gagnes(l, regle, ici) : null };
  // le niveau ne change que quand une réussite (avec un taux : un essai) entre ou sort de la fenêtre ; une fois par jour suffit
  /** @type {Map<number, number>} */
  const jours = new Map();
  for (const x of regle.taux ? [...l, ...essais] : l)
    for (const t of [x.t, finDeVie(regle, x.t)]) {
      if (t === Infinity) continue;
      const j = Math.floor(t / JOUR);
      jours.set(j, Math.max(jours.get(j) ?? 0, t));
    }
  /** @type {Array<{t: number, r: number}>} */
  const pas = [];
  const faits = reussisQuiGlissent(l, regle),
    taux = tauxQuiGlisse(essais, regle);
  let k = -1;
  for (const t of [...jours.values()].sort((a, b) => a - b)) {
    if (c.gagnes) while (k + 1 < c.gagnes.length && c.gagnes[k + 1].t <= t) k++;
    else faits.aller(t);
    taux.aller(t);
    const r = avecTaux(c.gagnes ? (c.gagnes[k]?.r ?? -1) : faits.rang(), regle, taux.a);
    if (r !== (pas.at(-1)?.r ?? -1)) pas.push({ t, r });
  }
  return { d, lieu, ...c, pas };
}

/** Le niveau tenu à un instant, -1 si la règle n'est pas remplie à ce moment-là. */
export const rangTenu = rangA;

/**
 * La cote tenue à un instant, à partir des passages ; null si la règle n'est pas remplie.
 * @param {Discipline} d @param {Element[]} passages @param {(id: string) => Element|undefined} trouver @param {number} [t]
 * @param {Lieu} [lieu] @param {Regle} [regle] @param {EnPlace[]} [murs]
 */
export function niveauConsolide(d, passages, trouver, t = Date.now(), lieu = 'salle', regle = REGLE, murs = []) {
  return COMMUNE[d][rangA(chronologie(noter(passages, trouver), d, lieu, regle, murs), t)] ?? null;
}

/** Le dernier niveau connu à un instant, -1 si aucun. @param {Chrono} c @param {number} t */
export function connuA(c, t) {
  const r = rangA(c, t);
  if (r >= 0) return r;
  for (let i = c.pas.length - 1; i >= 0; i--) if (c.pas[i].t <= t && c.pas[i].r >= 0) return c.pas[i].r;
  return -1;
}

/**
 * Crans gagnés entre deux instants : du dernier niveau connu au début (sinon le premier connu) à celui de la fin.
 * null si le niveau n'est jamais connu. @param {Chrono} c @param {number} de @param {number} a
 */
export function crans(c, de, a) {
  const avant = connuA(c, de),
    fin = connuA(c, a);
  const premier = avant >= 0 ? avant : (c.pas.find(p => p.t > de && p.t <= a && p.r >= 0)?.r ?? -1);
  return fin < 0 || premier < 0 ? null : fin - premier;
}

/**
 * Combien de temps le niveau était plus bas (ou inconnu) juste avant `depuis`.
 * @param {Chrono} c
 * @param {number} r
 * @param {number} depuis
 */
function creux(c, r, depuis) {
  let debut = depuis;
  for (let i = c.pas.length - 1; i >= 0; i--) {
    if (c.pas[i].t >= depuis) continue;
    if (c.pas[i].r >= r) break;
    debut = c.pas[i].t;
  }
  return depuis - debut;
}

/**
 * Le niveau à la fin d'une période, ce qu'il a fait pendant, et le cran suivant.
 * @param {Chrono} c @param {number} de @param {number} fin @param {number} [plateau] semaines
 */
export function etatNiveau(c, de, fin, plateau = PLATEAU) {
  const cotes = COMMUNE[c.d],
    r = rangA(c, fin),
    connu = connuA(c, fin);
  const dernieres = c.reussites.filter(x => x.t <= fin);
  const rs = fenetre(c.reussites, c.regle, fin);
  const vise = connu >= 0 ? connu + 1 : -1;
  const vers =
    vise >= 0 && vise < cotes.length
      ? {
          cote: cotes[vise],
          n: Math.min(rs.filter(x => x.r >= vise).length, c.regle.n),
          sur: c.regle.n,
          taux: c.regle.taux,
          pct: c.regle.taux ? enPourcent(tauxA(c.essais, c.regle, fin, vise)) : null,
          part: c.murs.length ? partFaite(c.murs, rs, vise, fin, c.regle.part ?? 0) : null
        }
      : null;
  // depuis quand le niveau tient (à cette cote ou plus haut), sans interruption
  let depuis = 0;
  if (r >= 0)
    for (let i = c.pas.length - 1; i >= 0; i--) {
      if (c.pas[i].t > fin) continue;
      if (c.pas[i].r < r) break;
      depuis = c.pas[i].t;
    }
  const gain = crans(c, de, fin) ?? 0;
  const dedans = c.pas.filter(p => p.t > de && p.t <= fin);
  /** @type {MotNiveau} */
  let mot = 'stable';
  if (connu < 0) mot = 'gris';
  else if (r < 0) mot = 'ancien';
  else if (gain > 0) mot = 'hausse';
  else if (gain < 0) mot = 'baisse';
  else if (depuis > de && creux(c, r, depuis) >= 14 * JOUR && c.pas.some(p => p.t < depuis && p.r >= r)) mot = 'retrouve';
  else if (fin - depuis >= plateau * SEMAINE && (!vers || vers.n === 0)) mot = 'plateau';
  // la courbe garde le dernier niveau connu pendant une pause (K5)
  /** @type {Array<{t: number, r: number}>} */
  const courbe = [];
  const debut = connuA(c, de);
  if (debut >= 0) courbe.push({ t: de, r: debut });
  for (const p of dedans) if (p.r >= 0 && p.r !== courbe.at(-1)?.r) courbe.push(p);
  if (courbe.length) courbe.push({ t: fin, r: connu });
  return {
    cote: connu >= 0 ? cotes[connu] : '',
    rang: connu,
    mot,
    depuis,
    gain,
    vers,
    courbe,
    derniere: dernieres.at(-1)?.t ?? 0,
    manque: connu < 0 ? { n: rs.length, sur: c.regle.n } : null
  };
}

// ---- Périodes ----
/**
 * Une période toute faite : des semaines entières, celle en cours comprise.
 * @param {Raccourci} k
 * @param {number} premier première séance
 * @param {number} [maintenant]
 */
export function periodeDe(k, premier, maintenant = Date.now()) {
  const l = lundi(maintenant);
  return { de: k === 'tout' ? lundi(premier || maintenant) : plusJours(l, -7 * { '4s': 3, '3m': 12, '1a': 51 }[k]), a: maintenant };
}

/**
 * Une séance finie, prête à compter.
 * @typedef {{t: number, act: string, temps: number, charge: number, estimee: boolean, hors?: boolean, effort: number, prevue: string, etapes: number, faites: number, id: string}} Fait
 */

/**
 * @param {Element[]} seances
 * @param {(s: Element) => {v: number, estimee: boolean, hors?: boolean}} charge
 * @returns {Fait[]} de la plus ancienne à la plus récente
 */
export function faits(seances, charge) {
  return vivants(seances)
    .filter(s => num(s, 'fin') && num(s, 'debut'))
    .map(s => {
      const c = charge(s);
      return {
        t: num(s, 'debut'),
        act: String(lire(s, 'activite', '')),
        temps: duree(s),
        charge: c.v,
        estimee: c.estimee,
        hors: Boolean(c.hors),
        effort: num(s, 'effort'),
        prevue: String(lire(s, 'prevue', '')),
        id: s.id,
        etapes: /** @type {string[]} */ (lire(s, 'etapes', [])).length,
        faites: /** @type {number[]} */ (lire(s, 'etapesFaites', [])).length
      };
    })
    .sort((a, b) => a.t - b.t);
}

/** Nombre de semaines entre deux instants, une au moins. @param {number} de @param {number} a */
const semaines = (de, a) => Math.max(1, (a - de) / SEMAINE);

/**
 * Séances, temps et charge par semaine, et réussite. Le temps d'avant la première séance notée ne compte pas.
 * @param {Fait[]} l toutes les séances @param {Note[]} essais ceux de la discipline regardée @param {number} de @param {number} a
 */
export function chiffres(l, essais, de, a) {
  const debut = l.length ? Math.max(de, minuit(l[0].t)) : de;
  const x = entre(l, de, a),
    n = semaines(debut, a),
    e = entre(essais, de, a).filter(y => y.compte),
    comptees = x.filter(y => !y.hors);
  return {
    seances: x.length,
    parSemaine: x.length / n,
    temps: x.reduce((s, y) => s + y.temps, 0) / n,
    charge: x.reduce((s, y) => s + y.charge, 0) / n,
    estimees: comptees.length ? comptees.filter(y => y.estimee).length / comptees.length : 0,
    essais: e.length,
    reussite: e.length ? e.filter(y => y.ok).length / e.length : 0
  };
}

/**
 * La période de même durée juste avant, si le carnet la couvre presque (il peut lui manquer un dixième, ou une
 * semaine) ; sinon null : rien à comparer.
 * @param {Fait[]} l @param {number} de @param {number} a
 */
export function avant(l, de, a) {
  const x = { de: de - (a - de), a: de };
  return l.length && l[0].t < x.de + Math.max(SEMAINE, (a - de) / 10) && a > de ? x : null;
}

/**
 * Le mot d'un écart relatif : 30 % ou plus se dit (M1).
 * @param {number} v
 * @param {number} ref
 * @returns {'hausse'|'baisse'|'stable'}
 */
export const ecart = (v, ref) => (ref && v / ref >= 1.3 ? 'hausse' : ref && v / ref <= 0.7 ? 'baisse' : 'stable');

/**
 * Les barres de « Mes semaines » : par semaine jusqu'à 53, puis par mois, puis par année.
 * @param {Fait[]} l
 * @param {number} de
 * @param {number} a
 * @returns {{pas: 'semaine'|'mois'|'annee', barres: Array<{de: number, a: number, n: number, temps: Record<string, number>, charge:
 * Record<string, number>}>}}
 */
export function barres(l, de, a) {
  const d0 = l.length ? Math.max(de, lundi(l[0].t)) : de;
  const n = (a - lundi(d0)) / SEMAINE;
  const pas = n <= 53 ? 'semaine' : n <= 60 * 4.35 ? 'mois' : 'annee';
  const premier = (/** @type {number} */ t) => {
    const d = new Date(t);
    return pas === 'semaine'
      ? lundi(t)
      : pas === 'mois'
        ? new Date(d.getFullYear(), d.getMonth(), 1).getTime()
        : new Date(d.getFullYear(), 0, 1).getTime();
  };
  const suivant = (/** @type {number} */ t) => {
    const d = new Date(t);
    return pas === 'semaine'
      ? plusJours(t, 7)
      : pas === 'mois'
        ? new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()
        : new Date(d.getFullYear() + 1, 0, 1).getTime();
  };
  const out = [];
  const x = entre(l, de, a);
  let i = 0;
  for (let t = premier(d0); t < a; t = suivant(t)) {
    const b = {
      de: t,
      a: suivant(t),
      n: 0,
      temps: /** @type {Record<string, number>} */ ({}),
      charge: /** @type {Record<string, number>} */ ({})
    };
    for (; i < x.length && x[i].t < b.a; i++) {
      b.n++;
      b.temps[x[i].act] = (b.temps[x[i].act] ?? 0) + x[i].temps;
      b.charge[x[i].act] = (b.charge[x[i].act] ?? 0) + x[i].charge;
    }
    out.push(b);
  }
  return { pas, barres: out };
}

const GRIMPE = ['bloc', 'voie', 'competition'];

/**
 * La régularité (M3) : semaines avec une séance, plus longue pause (jours sans rien entre deux séances, ou jusqu'à la
 * fin), séances dures (effort 7 ou plus) deux jours de suite, semaines de 5 jours de grimpe ou plus.
 * 1.9 (PR4) : `lim` dit à partir de quand c'est plus que d'habitude (jours durs de suite, jours de grimpe par semaine).
 * @param {Fait[]} l @param {number} de @param {number} a @param {{dures: number, jours: number}} [lim]
 */
export function regularite(l, de, a, lim = { dures: 1, jours: 4 }) {
  const debut = l.length ? Math.max(de, minuit(l[0].t)) : de,
    x = entre(l, debut, a);
  let total = 0,
    avec = 0,
    chargees = 0,
    derniereAlerte = 0;
  for (let t = lundi(debut); t < a; t = plusJours(t, 7)) {
    const s = x.filter(y => y.t >= t && y.t < plusJours(t, 7));
    total++;
    if (s.length) avec++;
    if (new Set(s.filter(y => GRIMPE.includes(y.act)).map(y => minuit(y.t))).size > lim.jours) {
      chargees++;
      derniereAlerte = Math.max(derniereAlerte, s[s.length - 1].t);
    }
  }
  const jours = [...new Set(x.map(y => minuit(y.t)))];
  const bornes = [...jours, minuit(a)];
  let pause = { jours: 0, debut: 0 };
  for (let i = 1; i < bornes.length; i++) {
    const n = Math.round((bornes[i] - bornes[i - 1]) / JOUR) - 1;
    if (n > pause.jours) pause = { jours: n, debut: plusJours(bornes[i - 1], 1) };
  }
  const dures = [...new Set(x.filter(y => y.effort >= 7).map(y => minuit(y.t)))];
  let collees = 0;
  for (let i = 1, n = 1; i < dures.length; i++) {
    n = plusJours(dures[i - 1], 1) === dures[i] ? n + 1 : 1;
    if (n > lim.dures) {
      collees++;
      derniereAlerte = Math.max(derniereAlerte, dures[i]);
    }
  }
  return { total, avec, pause, collees, chargees, recente: derniereAlerte > a - 14 * JOUR };
}

/**
 * Le plan suivi (M4) : séances prévues faites, sautées (avec leur raison), pas faites, et celles en plus. Une séance
 * d'aujourd'hui pas encore faite n'est pas due.
 * @param {Element[]} prevues @param {Fait[]} l @param {number} de @param {number} a @param {number} [maintenant]
 */
export function respect(prevues, l, de, a, maintenant = Date.now()) {
  const faites = new Set(l.map(x => x.prevue).filter(Boolean));
  const ps = vivants(prevues)
    .filter(p => !(lire(p, 'sautee', false) && String(lire(p, 'raisonSaut', '')) === ALLEGE))
    .map(p => ({
      id: p.id,
      jour: num(p, 'jour'),
      faite: faites.has(p.id),
      sautee: Boolean(lire(p, 'sautee', false)),
      raison: String(lire(p, 'raisonSaut', ''))
    }))
    .filter(p => p.jour >= minuit(de) && p.jour < a && (p.faite || p.sautee || p.jour < minuit(maintenant)));
  const ok = ps.filter(p => p.faite),
    sautees = ps.filter(p => !p.faite && p.sautee);
  /** @type {Record<string, number>} */
  const raisons = {};
  for (const s of sautees) raisons[s.raison] = (raisons[s.raison] ?? 0) + 1;
  const deux = ps.filter(p => p.jour >= a - 14 * JOUR);
  const x = entre(l, de, a),
    avecEtapes = x.filter(y => y.etapes);
  /** @type {'gris'|'surveiller'|'suivi'|'partiel'} */
  const mot =
    ps.length < 3
      ? 'gris'
      : deux.length >= 3 && deux.filter(p => p.faite).length / deux.length < 2 / 3
        ? 'surveiller'
        : ok.length / ps.length >= 2 / 3
          ? 'suivi'
          : 'partiel';
  return {
    total: ps.length,
    faites: ok.length,
    sautees: sautees.length,
    raisons: Object.entries(raisons).sort((p, q) => q[1] - p[1]),
    pasFaites: ps.length - ok.length - sautees.length,
    enPlus: x.filter(y => !y.prevue).length,
    mot,
    etapes: avecEtapes.length
      ? avecEtapes.reduce((n, y) => n + Math.min(y.faites, y.etapes), 0) / avecEtapes.reduce((n, y) => n + y.etapes, 0)
      : null
  };
}

// ---- La grimpe : pyramide, intensité, inclinaisons, causes ----
/**
 * Blocs ou voies différents, essayés et réussis, par cote, de la plus dure à la plus facile.
 * @param {Note[]} l
 * @param {Discipline} d
 */
export function pyramide(l, d) {
  /** @type {Map<number, {essayes: Set<string>, reussis: Set<string>}>} */
  const m = new Map();
  for (const x of l) {
    const b = x.bloc || x.gros;
    if (!b || x.r < 0) continue;
    const c = m.get(x.r) ?? { essayes: new Set(), reussis: new Set() };
    m.set(x.r, c);
    c.essayes.add(b);
    if (x.ok && x.compte) c.reussis.add(b);
  }
  return {
    lignes: [...m].sort((a, b) => b[0] - a[0]).map(([r, c]) => ({ cote: COMMUNE[d][r], essayes: c.essayes.size, reussis: c.reussis.size })),
    sansBloc: l.filter(x => !(x.bloc || x.gros) || x.r < 0).length
  };
}

/** Deux essais à plus de 20 min, ou notés à la chaîne en moins de 20 s, ne disent rien du repos. */
const TROU = [20_000, 20 * 60_000];

/**
 * L'intensité (M2) : essais par séance, part à son niveau ou plus dur, temps médian entre deux essais (sans les pauses).
 * @param {Note[]} l @param {number} niveau rang, -1 si inconnu @param {(id: string) => Array<{debut: number, fin?: number}>} pauses
 */
export function intensite(l, niveau, pauses = () => []) {
  /** @type {Map<string, Note[]>} */
  const par = new Map();
  for (const x of l) {
    const k = x.seance || `j${minuit(x.t)}`;
    const s = par.get(k);
    if (s) s.push(x);
    else par.set(k, [x]);
  }
  /** @type {number[]} */
  const trous = [];
  for (const [k, tous] of par) {
    const p = pauses(k),
      s = tous.filter(x => !x.gros); // « En gros » n'a pas d'heure par essai
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1].t,
        b = s[i].t;
      const e = b - a - p.reduce((n, q) => n + Math.max(0, Math.min(b, q.fin ?? b) - Math.max(a, q.debut)), 0);
      if (e >= TROU[0] && e <= TROU[1]) trous.push(e);
    }
  }
  const cotes = l.filter(x => x.r >= 0);
  return {
    seances: par.size,
    essais: l.length,
    parSeance: par.size ? l.length / par.size : 0,
    dure: niveau >= 0 && cotes.length ? cotes.filter(x => x.r >= niveau).length / cotes.length : null,
    entre: trous.length >= 10 ? mediane(trous) : null,
    assez: par.size >= 3 && l.length >= 20
  };
}

/**
 * Le mot de l'intensité : la part dure d'abord, puis le nombre d'essais ; « nettement » = 25 % (P7).
 * @param {ReturnType<typeof intensite>} x
 * @param {ReturnType<typeof intensite>|null} ref
 */
export function motIntensite(x, ref) {
  if (!x.assez || !ref || !ref.assez) return 'gris';
  const q = (/** @type {number} */ a, /** @type {number} */ b) => (b ? a / b : a ? 9 : 1);
  if (x.dure !== null && ref.dure !== null) {
    const k = q(x.dure, ref.dure);
    if (k >= 1.25) return 'intense';
    if (k <= 0.75) return 'calme';
  }
  const k = q(x.parSeance, ref.parSeance);
  return k >= 1.25 ? 'plusEssais' : k <= 0.75 ? 'moinsEssais' : 'habitude';
}

export const ESSAIS_INCL = 10;

export const BLOCS_INCL = 3;

export const ECART_FAIBLE = 0.2;

/**
 * Réussite par inclinaison, aux cotes autour de son niveau (-1 à +1). On ne conclut qu'avec 10 essais sur 3 blocs
 * différents ; point faible = 20 points de moins que la meilleure (M6).
 * @param {Note[]} l @param {number} niveau
 */
export function inclinaisons(l, niveau) {
  const x = niveau < 0 ? [] : l.filter(y => y.r >= niveau - 1 && y.r <= niveau + 1);
  const lignes = ['dalle', 'vertical', 'devers', 'toit']
    .map(k => {
      const y = x.filter(z => z.incl === k);
      const assez = y.length >= ESSAIS_INCL && new Set(y.map(z => z.bloc)).size >= BLOCS_INCL;
      return { k, essais: y.length, part: assez ? y.filter(z => z.ok && z.compte).length / y.length : null };
    })
    .filter(y => y.essais);
  const sures = lignes.filter(y => y.part !== null).sort((a, b) => Number(b.part) - Number(a.part));
  const bas = sures.at(-1);
  const faible = sures.length >= 2 && bas && Number(sures[0].part) - Number(bas.part) >= ECART_FAIBLE - 1e-9 ? bas.k : '';
  // « à vue » un cran sous son niveau : un indice de lecture
  const v = niveau < 1 ? [] : l.filter(y => y.premier && y.r === niveau - 1);
  return { lignes, faible, assez: sures.length >= 2, premier: v.length >= 5 ? { ok: v.filter(y => y.ok).length, sur: v.length } : null };
}

/** Causes d'échec notées, de la plus fréquente à la moins fréquente. @param {Note[]} l */
export function causes(l) {
  const e = l.filter(x => !x.ok);
  /** @type {Record<string, number>} */
  const m = {};
  for (const x of e) if (x.cause) m[x.cause] = (m[x.cause] ?? 0) + 1;
  const n = Object.values(m).reduce((a, b) => a + b, 0);
  return { lignes: Object.entries(m).sort((a, b) => b[1] - a[1]), notees: n, echecs: e.length, assez: n >= 5 };
}

/**
 * En falaise : comment les voies (ou blocs) réussies pendant la période l'ont été.
 * @param {Element[]} passages @param {(id: string) => Element|undefined} trouver @param {Discipline} d @param {number} de @param {number} a
 */
export function commentReussi(passages, trouver, d, de, a) {
  /** @type {Map<string, Element[]>} */
  const par = new Map();
  for (const p of vivants(passages)) {
    const id = String(lire(p, 'bloc', ''));
    if (trouver(id)?.type !== 'ligne') continue;
    const l = par.get(id);
    if (l) l.push(p);
    else par.set(id, [p]);
  }
  const out = { 'a-vue': 0, flash: 0, premier: 0, travail: 0, moulinette: 0 };
  for (const [id, ps] of par) {
    const l = /** @type {Element} */ (trouver(id));
    if (String(lire(l, 'discipline', 'voie')) !== d) continue;
    const b = bilanLigne(l, ps);
    if (b.style && b.quand >= de && b.quand < a) out[b.style]++;
  }
  return out;
}

/**
 * Une cote : faits et enPlace, sur les murs ; differents, cote et plus dur ; reussite et tous, en %.
 * @typedef {{r: number, cote: string, faits: number, enPlace: number, differents: number, tenu: boolean,
 * reussite: number|null, tous: number|null, essais: number}} Palier
 */

/**
 * 1.16 (R81) : cote par cote, autour du niveau tenu : les blocs en place réussis, la réussite sur les blocs déjà réussis, et sur tous
 * les essais. La salle est celle où l'athlète a le plus réussi pendant la fenêtre.
 * @param {Chrono} c @param {Note[]} notes @param {EnPlace[]} murs @param {number} [t]
 * @returns {{salle: string, lignes: Palier[]}}
 */
export function parCote(c, notes, murs, t = Date.now()) {
  const g = c.regle,
    de = debutFenetre(g, t),
    f = fenetre(c.reussites, g, t),
    compteSalles = new Map();
  for (const x of f) if (x.salle) compteSalles.set(x.salle, (compteSalles.get(x.salle) ?? 0) + 1);
  const salle = [...compteSalles].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  const la = murs.filter(m => m.d === c.d && m.salle === salle && m.de <= t && m.a > t),
    essais = essaisDe(notes, c.d, c.lieu).filter(x => x.t >= de && x.t <= t && x.r >= 0),
    tenu = rangA(c, t);
  const haut = Math.max(-1, ...essais.map(x => x.r)),
    bas = Math.max(0, (tenu >= 0 ? tenu : haut) - 2);
  const lignes = [];
  for (let r = Math.min(haut, bas + 4); r >= bas; r--) {
    const ici = la.filter(m => m.r === r),
      ok = new Set(f.filter(x => x.r === r).map(x => x.bloc.split(/[#@]/)[0])),
      tous = essais.filter(x => x.r === r);
    if (!ici.length && !tous.length) continue;
    lignes.push({
      r,
      cote: COMMUNE[c.d][r],
      faits: ici.filter(m => ok.has(m.id)).length,
      enPlace: ici.length,
      differents: f.filter(x => x.r >= r).length,
      tenu: r <= tenu,
      reussite: enPourcent(tauxA(essais, g, t, r)),
      tous: enPourcent({ ok: tous.filter(x => x.ok).length, essais: tous.length }),
      essais: tous.length
    });
  }
  return { salle, lignes };
}

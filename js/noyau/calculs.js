// Calculs sur le journal, sans DOM : durée et résumé d'une séance, semaine,
// niveau consolidé. Règle par défaut du niveau consolidé (8/12/2026) : la plus haute
// cote réussie sur au moins 3 blocs différents en 4 semaines, cotes plus dures comprises.
// 1.4 (Q402) : l'athlète règle les deux nombres, par discipline (« Ma règle »).

import { ARRET_COMPETITION_MS, derniereNote, dureeTours, estCompetition } from './competition.js';
import { JOUR } from './dates.js';
import { COMMUNE, coteTopo, equivalence, rang } from './echelles.js';
import { cleVoie, longueursDe, numeroDe } from './falaise.js';
import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {'salle'|'falaise'} Lieu */
/** @typedef {{ok: number, essais: number}} Taux */

export const SEMAINES_CONSOLIDE = 4;

export const BLOCS_CONSOLIDE = 3;

export const ARRET_AUTO_MS = 3 * 3_600_000;

/** Q355 (1.2) : une journée de falaise a de longues pauses. */
export const ARRET_FALAISE_MS = 6 * 3_600_000;

/**
 * Durée effective d'une séance (sans les pauses), en ms ; pour une compétition, la somme de ses tours (Q377).
 * 1.7.1 (AC2) : une pause ne dépasse jamais la séance. Une séance terminée pendant une pause, sans « Reprendre », s'arrête là.
 * @param {Element} seance
 * @param {number} [maintenant]
 */
export function duree(seance, maintenant = Date.now()) {
  if (estCompetition(seance)) return dureeTours(seance, maintenant);
  const debut = Number(lire(seance, 'debut', 0));
  const fin = Number(lire(seance, 'fin', 0)) || maintenant;
  /** @type {Array<{debut: number, fin?: number}>} */
  const pauses = lire(seance, 'pauses', []);
  const enPause = pauses.reduce((t, p) => t + Math.max(0, Math.min(p.fin || fin, fin) - Math.max(p.debut, debut)), 0);
  return Math.max(0, fin - debut - enPause);
}

/** @param {number} ms ex. 1:12 */
export function hm(ms) {
  const m = Math.floor(ms / 60_000);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** @param {number} ms ex. 0:42 (minutes:secondes) ou 1:05:12 */
export function chrono(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}

/**
 * Cote commune d'un passage (via l'échelle de sa salle ; en falaise, la cote du topo, Q357).
 * @param {Element} passage
 * @param {(id: string) => Element|undefined} trouver
 * @returns {{discipline: Discipline, eq: string, falaise?: boolean}|null}
 */
export function coteCommune(passage, trouver) {
  if (lire(passage, 'competition', false)) {
    // 1.3 (Q376) : la cote notée est déjà dans l'échelle commune
    const dc = /** @type {Discipline} */ (lire(passage, 'discipline', 'bloc'));
    const eq = coteTopo(dc, String(lire(passage, 'cote', '')));
    return eq ? { discipline: dc, eq } : null;
  }
  const bloc = trouver(String(lire(passage, 'bloc', '')));
  // 1.5.1 : compté « En gros » en falaise, la cote est celle du topo
  if (!bloc && lire(passage, 'falaise', false) && lire(passage, 'cote', '')) {
    const df = /** @type {Discipline} */ (lire(passage, 'discipline', 'voie')),
      eq = coteTopo(df, String(lire(passage, 'cote', '')));
    return eq ? { discipline: df, eq, falaise: true } : null;
  }
  if (bloc?.type === 'ligne') {
    const dl = /** @type {Discipline} */ (lire(bloc, 'discipline', 'voie'));
    // 1.5 (Q429) : dans une grande voie, la cote est celle de la longueur
    const n = numeroDe(passage),
      eq = coteTopo(dl, n ? String(longueursDe(bloc)[n - 1]?.cote ?? '') : String(lire(bloc, 'niveau', '')));
    return eq ? { discipline: dl, eq, falaise: true } : null;
  }
  const idSalle = String(bloc ? lire(bloc, 'salle', '') : lire(passage, 'salle', ''));
  const salle = trouver(idSalle);
  /** @type {Discipline} */
  const d = /** @type {Discipline} */ (bloc ? lire(bloc, 'discipline', 'bloc') : lire(passage, 'discipline', 'bloc'));
  const niveau = String(bloc ? lire(bloc, 'niveau', '') : lire(passage, 'cote', ''));
  if (!salle) return null;
  // 1.14 (B50) : une cote commune que l'échelle de la salle n'a pas (un 6A, parfois) se lit telle quelle
  const eq =
    equivalence(lire(salle, 'echelles', /** @type {Record<string, any>} */ ({}))[d] ?? [], niveau) ??
    (/[a-c+]/i.test(niveau) && rang(d, niveau) >= 0 ? niveau : '');
  return eq ? { discipline: d, eq } : null;
}

/**
 * Q354 (1.2) : une voie de falaise réussie en moulinette est notée à part ; elle ne compte ni dans le
 * niveau, ni dans un critère, ni comme meilleure cote. Ne concerne ni la salle, ni le bloc.
 * @param {Element} passage @param {{discipline: Discipline, falaise?: boolean}} cote
 */
export function compte(passage, cote) {
  return !cote.falaise || cote.discipline === 'bloc' || String(lire(passage, 'assurage', '')) === 'tete';
}

/**
 * Résumé d'une séance.
 * @param {Element} seance
 * @param {Element[]} passages  passages de cette séance
 * @param {(id: string) => Element|undefined} trouver
 */
export function resume(seance, passages, trouver) {
  const ps = passages.filter(p => !estSupprime(p));
  const ok = ps.filter(p => lire(p, 'resultat') === 'ok');
  let meilleure = /** @type {{eq: string, discipline: Discipline}|null} */ (null);
  for (const p of ok) {
    const c = coteCommune(p, trouver);
    if (c && compte(p, c) && (!meilleure || rang(c.discipline, c.eq) > rang(meilleure.discipline, meilleure.eq)))
      meilleure = { discipline: c.discipline, eq: c.eq };
  }
  return {
    duree: duree(seance),
    passages: ps.length,
    ok: ok.length,
    sec: ps.filter(p => lire(p, 'resultat') === 'sec').length,
    echec: ps.filter(p => lire(p, 'resultat') === 'echec').length,
    meilleure
  };
}

/**
 * Niveau consolidé pour une discipline à une date.
 * @param {Discipline} d
 * @param {Element[]} passages  tous les passages du carnet
 * @param {(id: string) => Element|undefined} trouver
 * @param {number} [maintenant]
 * @param {Lieu} [lieu] Q352 (1.2) : la salle et la falaise ont chacune leur niveau, avec la même règle
 * @param {{n: number, semaines: number, taux?: number}} [regle] la règle de l'athlète (Q402) ; 1.5.1 : taux = réussite minimum à cette
 * cote, en % (0 = sans)
 * @returns {string|null} cote commune, ou null si pas assez de passages
 */
export function niveauConsolide(
  d,
  passages,
  trouver,
  maintenant = Date.now(),
  lieu = 'salle',
  regle = { n: BLOCS_CONSOLIDE, semaines: SEMAINES_CONSOLIDE, taux: 0 }
) {
  const depuis = maintenant - regle.semaines * 7 * JOUR;
  /** @type {Map<string, number>} bloc → meilleur rang réussi */
  const parBloc = new Map();
  for (const p of passages) {
    if (estSupprime(p) || lire(p, 'resultat') !== 'ok') continue;
    const t = Number(lire(p, 'heure', 0));
    if (t < depuis || t > maintenant) continue;
    const idBloc = cleVoie(p);
    if (!idBloc) continue; // une cote sans bloc ne prouve pas « n blocs différents »
    const c = coteCommune(p, trouver);
    if (!c || c.discipline !== d || Boolean(c.falaise) !== (lieu === 'falaise') || !compte(p, c)) continue;
    const r = rang(d, c.eq);
    parBloc.set(idBloc, Math.max(parBloc.get(idBloc) ?? -1, r));
  }
  const rangs = [...parBloc.values()].sort((a, b) => b - a);
  if (rangs.length < regle.n) return null;
  if (!regle.taux) return COMMUNE[d][rangs[regle.n - 1]] ?? null;
  // la première cote, en descendant, qui a des essais et tient le taux
  const essais = essaisParRang(passages, trouver, { discipline: d, lieu, de: depuis, a: maintenant });
  for (let r = rangs[regle.n - 1]; r >= 0; r--)
    if (essais.get(r)?.essais && tauxTenu(essais.get(r), regle.taux)) return COMMUNE[d][r] ?? null;
  return null;
}

/**
 * 1.5.1 (Red, 25/12) : les essais et les réussites à chaque cote, sur une période. Un « sec » est un essai, pas une
 * réussite ; une cote notée sans bloc, ou « En gros », compte ici. Les réussites de compétition ne comptent pas : leurs
 * essais ratés ne sont pas dans la liste.
 * @param {Element[]} passages
 * @param {(id: string) => Element|undefined} trouver
 * @param {{discipline: Discipline, lieu: Lieu, de: number, a: number, garder?: (p: Element) => boolean}} x
 * @returns {Map<number, Taux>}
 */
export function essaisParRang(passages, trouver, x) {
  /** @type {Map<number, Taux>} */
  const m = new Map();
  for (const p of passages) {
    const t = Number(lire(p, 'heure', 0));
    if (estSupprime(p) || t < x.de || t > x.a || lire(p, 'competition', false) || (x.garder && !x.garder(p))) continue;
    const c = coteCommune(p, trouver);
    if (!c || c.discipline !== x.discipline || Boolean(c.falaise) !== (x.lieu === 'falaise') || !compte(p, c)) continue;
    const r = rang(x.discipline, c.eq),
      e = m.get(r) ?? { ok: 0, essais: 0 };
    e.essais++;
    if (lire(p, 'resultat') === 'ok') e.ok++;
    m.set(r, e);
  }
  return m;
}

/**
 * Le taux demandé est-il tenu ? Sans aucun essai à cette cote, il n'y a rien à reprocher.
 * @param {Taux|undefined} e
 * @param {number} taux en %
 */
export const tauxTenu = (e, taux) => !taux || !e?.essais || Math.round((e.ok / e.essais) * 100) >= taux;

/** @param {Taux|undefined} e @returns {number|null} en % */
export const enPourcent = e => (e?.essais ? Math.round((e.ok / e.essais) * 100) : null);

/** Un taux lu dans une donnée : de 0 (sans) à 100. @param {unknown} v */
export const lireTaux = v => {
  const n = Math.round(Number(v));
  return n > 0 && n <= 100 ? n : 0;
};

/**
 * Séance à arrêter d'office : plus de 3 h après le dernier passage (décision du 8/12/2026), 6 h en falaise (Q355), 8 h en compétition.
 * Renvoie l'heure de ce passage, ou null. 1.5.1 (AU1) : sans aucun passage, l'app ne sait pas quand la séance a fini ;
 * elle ne l'arrête plus, elle demande (`aDemander`).
 * @param {Element} seance
 * @param {Element[]} passages
 * @param {number} [maintenant]
 */
export function finAutomatique(seance, passages, maintenant = Date.now()) {
  if (lire(seance, 'fin', 0)) return null;
  if (estCompetition(seance)) {
    const d = derniereNote(seance);
    return maintenant - d > ARRET_COMPETITION_MS ? d : null;
  }
  const dernier = passages.filter(p => !estSupprime(p)).reduce((m, p) => Math.max(m, Number(lire(p, 'heure', 0))), 0);
  // 1.7.1 (AC6) : après « Reprendre la séance », on repart de ce moment-là
  return dernier && maintenant - Math.max(dernier, Number(lire(seance, 'encoreLa', 0))) > delaiArret(seance) ? dernier : null;
}

/** Le temps sans rien noter après lequel l'app arrête la séance. @param {Element} seance */
const delaiArret = seance =>
  estCompetition(seance) ? ARRET_COMPETITION_MS : lire(seance, 'falaise', false) ? ARRET_FALAISE_MS : ARRET_AUTO_MS;

/**
 * 1.7.1 (AC6) : « on a fini trop tôt » (Q72) se dit dans les heures qui suivent : deux fois le temps de l'arrêt d'office
 * (6 h ; 12 h en falaise ; 16 h en compétition), pas pour une séance ajoutée après coup.
 * @param {Element} seance @param {number} [maintenant]
 */
export function peutReprendre(seance, maintenant = Date.now()) {
  const fin = Number(lire(seance, 'fin', 0));
  return fin > 0 && !lire(seance, 'ajoutee', false) && maintenant - fin < 2 * delaiArret(seance);
}

/**
 * 1.5.1 (AU1, Q442) : une séance ouverte où aucun passage n'est noté, depuis plus de 3 h (6 h en falaise). « Oui, je
 * continue » repousse la question d'autant.
 * @param {Element} seance @param {Element[]} passages @param {number} [maintenant]
 */
export function aDemander(seance, passages, maintenant = Date.now()) {
  if (lire(seance, 'fin', 0) || estCompetition(seance) || passages.some(p => !estSupprime(p))) return false;
  const repere = Math.max(Number(lire(seance, 'debut', 0)), Number(lire(seance, 'encoreLa', 0)));
  return maintenant - repere > delaiArret(seance);
}

/**
 * Les pauses d'une séance qui finit à `fin` : aucune ne dépasse la fin.
 * @param {Element} seance
 * @param {number} fin
 * @returns {Array<{debut: number, fin: number}>}
 */
export function pausesJusqua(seance, fin) {
  const l = /** @type {Array<{debut: number, fin?: number}>} */ (lire(seance, 'pauses', []));
  return l.filter(p => p.debut < fin).map(p => ({ debut: p.debut, fin: Math.min(p.fin || fin, fin) }));
}

/**
 * 1.7.1 (AC2) : ce qui s'écrit quand une séance finit : l'heure, et la pause encore ouverte fermée à cette heure.
 * @param {Element} seance
 * @param {number} [fin]
 */
export const finDe = (seance, fin = Date.now()) => ({ fin, pauses: pausesJusqua(seance, fin) });

/**
 * 1.14 (B50) : la cote d'un passage sans bloc précis, quand sa séance change de lieu. Sans lieu avant, elle était dans l'échelle
 * commune ; sinon elle reste comme elle est écrite si la nouvelle salle la connaît.
 * @param {string} cote
 * @param {Array<{n: string, eq: string}>|null} avant l'échelle d'avant, null sans lieu
 * @param {Array<{n: string, eq: string}>} apres
 */
export function coteAilleurs(cote, avant, apres) {
  if (avant && apres.some(x => x.n === cote)) return cote;
  const eq = avant ? (equivalence(avant, cote) ?? cote) : cote;
  return apres.find(x => x.eq === eq)?.n ?? eq;
}

/**
 * 1.14 (B48) : dans Grimpe, un passage noté après coup garde l'heure où on l'a écrit, parfois un autre jour. Il revient dans sa séance,
 * avec les mêmes écarts entre deux passages. Ce qui est du même jour ne bouge pas.
 * @param {number} debut
 * @param {number} fin
 * @param {number[]} heures
 * @returns {number[]}
 */
export function heuresDansSeance(debut, fin, heures) {
  const jour = (/** @type {number} */ t) => new Date(t).toDateString(),
    dehors = (/** @type {number} */ t) => (t < debut || t > fin) && jour(t) !== jour(debut),
    t0 = Math.min(...heures.filter(dehors)),
    dedans = heures.filter(t => !dehors(t)),
    // après ce qui a été noté pendant la séance, pour garder l'ordre
    base = dedans.length ? Math.max(debut, ...dedans) + 1000 : debut;
  return heures.map(t => (dehors(t) ? Math.min(Math.max(debut, fin), base + (t - t0)) : t));
}

/** Le plus long qu'une séance corrigée à la main peut durer. */
export const SEANCE_MAX_MS = 16 * 3_600_000;

/**
 * 1.7.1 (AC14) : corriger les heures d'une séance. Tout ce qui est daté dedans suit : la séance entière décalée garde ses
 * écarts ; sinon, seul ce qui déborde rentre dans les nouvelles heures, sans changer l'ordre.
 * @param {Element} seance @param {number} debut @param {number} fin
 * @returns {{pauses: Array<{debut: number, fin: number}>, placer: (l: number[]) => number[]}}
 */
export function deplacerSeance(seance, debut, fin) {
  const d0 = Number(lire(seance, 'debut', 0)),
    f0 = Number(lire(seance, 'fin', 0)) || fin,
    decale = debut - d0 === fin - f0 ? debut - d0 : 0;
  const placer = (/** @type {number[]} */ l) => {
    const t = l.map(x => x + decale),
      tard = t.filter(x => x > fin).length;
    let avant = 0,
      apres = 0;
    return t.map(x => (x < debut ? Math.min(fin, debut + avant++) : x > fin ? Math.max(debut, fin - (tard - ++apres)) : x));
  };
  const pauses = pausesJusqua(seance, f0)
    .map(p => ({ debut: Math.max(debut, p.debut + decale), fin: Math.min(fin, p.fin + decale) }))
    .filter(p => p.debut < p.fin);
  return { pauses, placer };
}

/**
 * Q154 (0.6.8) : comment un bloc a été réussi la première fois, calculé à partir des passages
 * (« à vue » se coche ; flash = ✓ au premier essai ; sinon après n essais).
 * @param {import('./modele.js').Element[]} passages les passages d'un bloc, d'un carnet
 * @returns {{style: 'a-vue'|'flash'|'travail', essais: number, heure: number}|null}
 */
export function premiereReussite(passages) {
  const ps = [...passages]
    .filter(p => !lireChamp(p, 'supprime'))
    .sort((a, b) => Number(lireChamp(a, 'heure')) - Number(lireChamp(b, 'heure')));
  const i = ps.findIndex(p => lireChamp(p, 'resultat') === 'ok');
  if (i < 0) return null;
  const p = ps[i];
  const style = i === 0 ? (lireChamp(p, 'aVue') ? 'a-vue' : 'flash') : 'travail';
  return { style, essais: i + 1, heure: Number(lireChamp(p, 'heure')) || 0 };
}

/** @param {import('./modele.js').Element} e @param {string} c */
function lireChamp(e, c) {
  return /** @type {any} */ (e.champs)[c]?.v;
}

/**
 * M9 (20/12) : douleurs actuelles. Une douleur reste actuelle jusqu'à « encore mal ? non »
 * (marquée passée), ou 14 jours sans nouvelle mention ; une suite (« encore mal ? oui »)
 * remplace la douleur qu'elle suit. Une seule par zone et côté : la plus récente.
 * @param {Element[]} douleurs
 * @param {number} [maintenant]
 */
export function douleursActuelles(douleurs, maintenant = Date.now()) {
  const vivantes = douleurs.filter(d => !estSupprime(d));
  const suivies = new Set(vivantes.map(d => String(lire(d, 'suiviDe', ''))).filter(Boolean));
  /** @type {Map<string, Element>} */
  const parZone = new Map();
  for (const d of vivantes.sort((a, b) => Number(lire(b, 'heure', 0)) - Number(lire(a, 'heure', 0)))) {
    const cle = `${lire(d, 'zone', '')}|${lire(d, 'cote', '')}`;
    if (parZone.has(cle)) continue;
    parZone.set(cle, d);
  }
  return [...parZone.values()]
    .filter(
      d =>
        !suivies.has(d.id) &&
        !lire(d, 'passee', false) &&
        Number(lire(d, 'heure', 0)) > maintenant - 14 * JOUR &&
        Number(lire(d, 'heure', 0)) <= maintenant
    )
    .sort((a, b) => Number(lire(b, 'intensite', 0)) - Number(lire(a, 'intensite', 0)));
}

/**
 * Douleurs à redemander (« encore mal ? », le lendemain) : actuelles, notées avant aujourd'hui.
 * @param {Element[]} douleurs
 * @param {number} [maintenant]
 */
export function douleursARedemander(douleurs, maintenant = Date.now()) {
  const minuit = new Date(maintenant);
  minuit.setHours(0, 0, 0, 0);
  return douleursActuelles(douleurs, maintenant).filter(d => Number(lire(d, 'heure', 0)) < minuit.getTime());
}

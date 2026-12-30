// Reprise des données de Grimpe 9.01 (Gᴿ 0.3, D6, D7 nouveau). Traduction reprise de l'ancienne
// GrimpRed 0.7.0 (Q134 = A, Q135), adaptée au nouveau modèle et à l'athlète seul (Q231).
// Lit un fichier « grimpe-export » et le traduit en éléments Gᴿ. Fonctions pures : l'écran
// s'occupe d'enregistrer (coffre.importer, fusion champ par champ).
//
// Règles :
// - les identifiants sont tirés de ceux de Grimpe : reprendre deux fois le même fichier ne crée
//   aucun doublon, et un fichier plus récent met à jour ce qui a changé (fusion champ par champ) ;
// - chaque champ porte l'heure de l'export : ce que tu as changé dans Gᴿ après la reprise gagne ;
// - athlète seul : seul ton carnet est repris (le carnet marqué « moi », sinon celui ouvert dans
//   Grimpe) ; les carnets d'autres grimpeurs d'une sauvegarde de coach sont comptés, pas repris ;
// - le grand objectif devient un objectif de résultat ; ses jalons, des objectifs qui le servent ;
// - les blocs construits deviennent des cycles (dates, phases, jours, feux verts) ; seules les séances
//   prévues à venir deviennent des séances prévues, gardées dans le cycle comme séances de leur semaine ;
// - les mesures deviennent des mesures (une par test et par date) ;
// - les passages sans date sont rattachés à leur bloc, sans séance, et ignorés des calculs (Q168 = C) ;
// - 1.1 : exercices suivis (état, jours faits), favoris et fiches à soi → fiches de la bibliothèque.

import { FICHES } from './bibliotheque.js';
import { joursEntre, semainesEntre } from './dates.js';
import { heuresDansSeance } from './calculs.js';
import { COMMUNE, COULEURS, niveauxDuModele } from './echelles.js';
import { normal } from './fiches.js';
import { creer } from './modele.js';
import { cleException } from './plan.js';

/** @typedef {import('./modele.js').Element} Element */
/** @typedef {import('./modele.js').TypeElement} TypeElement */
/** @typedef {import('./echelles.js').Discipline} Discipline */
/** @typedef {import('./echelles.js').Niveau} Niveau */

export const FORMAT_GRIMPE = 'grimpe-export';

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

/**
 * Le texte est-il un export de Grimpe ? Renvoie l'objet, ou null.
 * @param {string} texte
 * @returns {any}
 */
export function lireGrimpe(texte) {
  if (!texte.includes(`"${FORMAT_GRIMPE}"`)) return null;
  try {
    const o = JSON.parse(texte);
    return o && o.format === FORMAT_GRIMPE && o.doc && typeof o.doc === 'object' ? o : null;
  } catch {
    return null;
  }
}

/**
 * Les carnets du fichier : le carnet ouvert dans Grimpe, puis les autres (sauvegarde d'un coach).
 * @param {any} obj
 * @returns {Array<{cle: string, prenom: string, moi: boolean, doc: any, programme: any[]|null}>}
 */
export function carnetsGrimpe(obj) {
  const a = obj.annuaire && Array.isArray(obj.carnets) ? obj.annuaire : null;
  const actif = a ? String(obj.carnetActif || a.actif || '') : '';
  const infos = (/** @type {string} */ id) => (a ? (a.carnets || []).find((/** @type {any} */ c) => c.id === id) : null) || {};
  const cleDe = (/** @type {any} */ doc, /** @type {string} */ id) => String(doc?.profil?.id || id || 'c1');
  const coach = Boolean(a && a.role === 'coach');
  const premier = infos(actif);
  const out = [
    {
      cle: cleDe(obj.doc, actif),
      prenom: String(obj.doc?.profil?.prenom || premier.prenom || ''),
      moi: !coach || Boolean(premier.moi),
      doc: obj.doc,
      programme: Array.isArray(obj.programme) ? obj.programme : null
    }
  ];
  if (a)
    for (const c of obj.carnets) {
      if (!c || !c.doc || c.id === actif) continue;
      const i = infos(c.id);
      out.push({
        cle: cleDe(c.doc, c.id),
        prenom: String(c.doc?.profil?.prenom || i.prenom || ''),
        moi: Boolean(i.moi),
        doc: c.doc,
        programme: null
      });
    }
  return out;
}

/** Le fichier vient-il d'un coach (rôle coach dans l'annuaire) ? @param {any} obj */
export const estFichierCoach = obj => Boolean(obj.annuaire && obj.annuaire.role === 'coach');

// --- Vocabulaires ---
/** @param {string} iso @returns {number} minuit local */
export function deIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : 0;
}

/** @param {number} t */
const minuit = t => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** @param {number} t @param {number} n */
const plusJours = (t, n) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
};

/** @param {number} t */
const lundiDe = t => {
  const d = new Date(t);
  return plusJours(minuit(t), -((d.getDay() + 6) % 7));
};

/**
 * Cotation de Grimpe → échelle commune de GrimpRed (« 5b+ » → « 5b », « 2 » → « 3 », au-delà de la liste → le plus haut).
 * @param {Discipline} d @param {string} cot
 */
export function coteCommune(d, cot) {
  const c = String(cot || '').trim();
  if (!c) return '';
  const l = COMMUNE[d];
  const x = d === 'bloc' ? c.toUpperCase().replace(/^(\d)([A-C])/, '$1$2') : c.toLowerCase();
  if (l.includes(x)) return x;
  const sans = x.replace(/\+$/, '');
  if (l.includes(sans)) return sans;
  const chiffre = parseInt(x, 10);
  if (Number.isFinite(chiffre)) {
    if (chiffre < 3) return l[0];
    const meme = l.filter(v => parseInt(v, 10) === chiffre);
    if (meme.length) return meme[meme.length - 1];
    if (chiffre > parseInt(l[l.length - 1], 10)) return l[l.length - 1];
  }
  return '';
}

/** @type {Record<string, Discipline>} */
const DISC = { Bloc: 'bloc', Voie: 'voie' };

/** @param {string} a @returns {'bloc'|'voie'|'maison'|'course'|''} */
export function activiteDe(a) {
  if (a === 'Bloc') return 'bloc';
  if (a === 'Voie' || a === 'Escalade extérieur') return 'voie';
  if (a === 'Course') return 'course';
  if (a === 'Maison' || a === 'Repos actif' || a === 'Autre sport' || a === 'Autre') return 'maison';
  return '';
}

/** @param {string} p */
export function inclinaisonDe(p) {
  if (p === 'Dalle') return 'dalle';
  if (p === 'Toit') return 'toit';
  if (['Léger dévers', 'Dévers', 'Surplomb', 'Fort dévers'].includes(p)) return 'devers';
  return 'vertical';
}

/** @type {Record<string, [string, string]>} couleur de Grimpe → [couleur GrimpRed, nuance] */
const TEINTES = {
  'Rouge': ['rouge', ''],
  'Corail': ['rouge', 'claire'],
  'Framboise': ['rouge', 'foncee'],
  'Bordeaux': ['rouge', 'foncee'],
  'Rose': ['rose', ''],
  'Rose pâle': ['rose', 'claire'],
  'Fuchsia': ['rose', 'foncee'],
  'Orange': ['orange', ''],
  'Abricot': ['orange', 'claire'],
  'Saumon': ['orange', 'claire'],
  'Orange foncé': ['orange', 'foncee'],
  'Jaune': ['jaune', ''],
  'Jaune pâle': ['jaune', 'claire'],
  'Jaune fluo': ['jaune', ''],
  'Moutarde': ['jaune', 'foncee'],
  'Vert': ['vert', ''],
  'Vert clair': ['vert', 'claire'],
  'Vert pomme': ['vert', 'claire'],
  'Vert foncé': ['vert', 'foncee'],
  'Kaki': ['vert', 'foncee'],
  'Turquoise': ['bleu', 'claire'],
  'Menthe': ['vert', 'claire'],
  'Pétrole': ['bleu', 'foncee'],
  'Bleu': ['bleu', ''],
  'Bleu clair': ['bleu', 'claire'],
  'Bleu ciel': ['bleu', 'claire'],
  'Bleu roi': ['bleu', ''],
  'Bleu foncé': ['bleu', 'foncee'],
  'Violet': ['violet', ''],
  'Mauve': ['violet', 'claire'],
  'Lilas': ['violet', 'claire'],
  'Prune': ['violet', 'foncee'],
  'Marron': ['orange', 'foncee'],
  'Caramel': ['orange', 'foncee'],
  'Chocolat': ['orange', 'foncee'],
  'Beige': ['blanc', 'foncee'],
  'Gris': ['blanc', 'foncee'],
  'Gris clair': ['blanc', 'foncee'],
  'Anthracite': ['noir', 'claire'],
  'Noir': ['noir', ''],
  'Blanc': ['blanc', ''],
  'Crème': ['blanc', '']
};

/** @param {string} hex */
const rgb = hex => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  const n = m ? parseInt(m[1], 16) : 0;
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/**
 * Couleur de prise de Grimpe (nom de la palette, ou couleur propre à la salle) → [couleur, nuance].
 * @param {string} nom @param {any} salle
 * @returns {[string, string]}
 */
export function teinteDe(nom, salle) {
  if (TEINTES[nom]) return TEINTES[nom];
  const perso = (salle?.couleurs || []).find((/** @type {any} */ c) => c.nom === nom);
  if (!perso) return ['blanc', ''];
  const [r, g, b] = rgb(perso.hex);
  let mieux = 'blanc',
    d0 = Infinity;
  for (const [k, c] of Object.entries(COULEURS)) {
    const [r2, g2, b2] = rgb(c.fond);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < d0) {
      d0 = d;
      mieux = k;
    }
  }
  return [mieux, ''];
}

/** @type {Record<string, string>} */
const ZONES = {
  'Doigts': 'doigts',
  'Poignet': 'poignet',
  'Coude': 'coude',
  'Coudes': 'coude',
  'Épaule': 'epaule',
  'Épaules': 'epaule',
  'Dos': 'dos',
  'Genou': 'genou'
};

/** @type {Record<string, string>} */
const CAUSES = {
  'Lecture': 'technique',
  'Pieds': 'technique',
  'Placement ou gainage': 'technique',
  'Force': 'bras',
  'Endurance': 'bras',
  'Peur': 'tete'
};

/** @type {Record<string, string>} rôle d'un jour dans un bloc de Grimpe → activité */
export const ROLES = { voie: 'voie', dure: 'bloc', volume: 'bloc', bloc: 'bloc', course: 'course', prevention: 'maison', maison: 'maison' };

const PHASES = new Set(['respiration', 'base', 'construction', 'realisation', 'decharge']);

/**
 * L'échelle d'une salle de Grimpe pour une discipline.
 * @param {any} salle @param {Discipline} d
 * @returns {Niveau[]}
 */
export function echelleDe(salle, d) {
  const c = salle?.cotation?.[d === 'bloc' ? 'Bloc' : 'Voie'];
  const liste = Array.isArray(c?.liste) ? c.liste : [];
  if (c && (c.mode === 'liste' || c.mode === 'couleurs') && liste.length) {
    /** @type {Niveau[]} */
    const out = [];
    for (const x of liste) {
      const n = String(x.salle ?? x.nom ?? x.couleur ?? '').trim();
      if (n && !out.some(y => y.n === n)) out.push({ n, eq: coteCommune(d, String(x.app || '')) || '' });
    }
    if (out.length) return out;
  }
  return niveauxDuModele(d === 'bloc' ? 'fontainebleau' : 'francaise', d);
}

/**
 * Le contenu d'une séance de Grimpe → titre, consigne, étapes, plan B.
 * @param {string} contenu @param {string} defaut
 */
export function lireContenu(contenu, defaut) {
  let titre = '',
    dansB = false;
  /** @type {string[]} */ const consignes = [];
  /** @type {string[]} */ const etapes = [];
  /** @type {string[]} */ const planB = [];
  const propre = (/** @type {string} */ l) =>
    l
      .replace(/\{[^}]*\}/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  for (const brut of String(contenu || '').split('\n')) {
    const l = brut.trim();
    if (!l) continue;
    if (l.startsWith('## ')) {
      if (/remplacement|plan b|sans partenaire|pas de partenaire/i.test(l)) {
        dansB = true;
        continue;
      }
      if (!titre) titre = propre(l.slice(3));
      dansB = false;
      continue;
    }
    const texte = propre(l.replace(/^[>!]\s*/, ''));
    if (!texte) continue;
    if (dansB) {
      planB.push(texte);
      continue;
    }
    if (l.startsWith('!')) {
      if (consignes.length < 2) consignes.push(texte);
      continue;
    }
    etapes.push(texte);
  }
  return { titre: titre || defaut, consigne: consignes.join(' '), etapes, planB: planB.join('\n') };
}

/** Mesures de Grimpe → tests de Gᴿ (nom et unité). */
export const TESTS_GRIMPE = /** @type {const} */ ({
  planche: ['Planche', 's'],
  course: ['Course continue', 'min'],
  tractions: ['Tractions', ''],
  genou: ['Genou contre le mur', 'cm'],
  squat: ['Squat profond', 's']
});

/**
 * Le carnet de l'athlète dans le fichier (Q231 : athlète seul) : celui marqué « moi », sinon celui
 * ouvert dans Grimpe. Les autres sont seulement comptés.
 * @param {any} obj
 */
export function carnetAthlete(obj) {
  const l = carnetsGrimpe(obj);
  const moi = l.find(c => c.moi) ?? l[0];
  return { carnet: moi, autres: l.filter(c => c !== moi).length };
}

/**
 * @typedef {{seances: number, passages: number, salles: number, blocs: number, douleurs: number, mesures: number, prevues: number, cycles: number,
 * objectifs: number, sansDate: number, autres: number, exercices: number, prenom: string, premiere: number, derniere: number, sautees:
 * number, formes: number}} ResumeGrimpe
 */

/** Raisons d'une séance sautée dans Grimpe → puces de Gᴿ (Q297). @type {Record<string, string>} */
export const RAISONS = {
  '': '',
  Fatigue: 'Fatigue',
  Douleur: 'Douleur',
  'Pas le temps': 'Temps',
  Temps: 'Temps',
  'Pas de partenaire': 'Pas de partenaire',
  Partenaire: 'Pas de partenaire',
  Autre: 'Autre'
};

/** Heure locale → AAAA-MM-JJ (clé de Mon jour). @param {number} t */
function isoLocal(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Titre d'un grand objectif sans texte (1.0.1, F4) : « Bloc 6B », « Voie 6a ». @param {any} g */
export function titreObjectif(g) {
  const cb = g?.bloc?.cot || (typeof g?.bloc === 'string' ? g.bloc : '');
  const cv = g?.voie?.cot || (typeof g?.voie === 'string' ? g.voie : '');
  return [cb ? `Bloc ${coteCommune('bloc', cb) || cb}` : '', cv ? `Voie ${coteCommune('voie', cv) || cv}` : '']
    .filter(Boolean)
    .join(' et ');
}

/** L'objectif écrit d'un bloc construit (1.0.1, F2). @param {any} b */
export function objectifBloc(b) {
  const o = b?.plan?.objectif;
  const d = o && DISC[o.disc];
  const obj = d && o.cot ? `${d === 'voie' ? 'Voie' : 'Bloc'} ${coteCommune(d, o.cot) || o.cot}` : '';
  const sec = (b?.plan?.secondaires || [])
    .filter((/** @type {any} */ x) => x && x.niveau)
    .map((/** @type {any} */ x) => `${x.type === 'devers' ? 'dévers' : String(x.type || '')} en ${x.niveau}`);
  return [obj, ...sec].filter(Boolean).join(' · ');
}

/** Le fil rouge d'un bloc construit : le titre de son feu « fil », sinon son nom (1.0.1, F2). @param {any} b */
export function filRougeBloc(b) {
  const f = (b?.feux || []).find((/** @type {any} */ x) => x && x.role === 'fil');
  return String(f?.titre || b?.plan?.fil || '');
}

/**
 * Les feux verts d'un bloc construit (1.0.1, F3) : « n différents à une cote » sans inclinaison → feu de cote ;
 * avec une inclinaison (Gᴿ ne la calcule pas dans un feu) ou un critère à cocher → feu écrit, coché comme dans
 * Grimpe ; essais, taux et garde-fou douleur ne sont pas repris (règle des blocs différents de Gᴿ).
 * @param {any} b
 * @returns {Array<{type: 'cote', discipline: Discipline, cote: string, blocs: number}|{type: 'texte', texte: string, fait: boolean}>}
 */
export function feuxDe(b) {
  /** @type {Array<any>} */
  const out = [];
  for (const f of b?.feux || []) {
    if (!f) continue;
    (f.criteres || []).forEach((/** @type {any} */ x, /** @type {number} */ i) => {
      if (!x) return;
      if (x.type === 'differents' && DISC[x.disc]) {
        const d = DISC[x.disc];
        const cote = coteCommune(d, x.cot);
        if (!cote) return;
        const n = Number(x.min) || 1;
        if (x.profil)
          out.push({
            type: 'texte',
            texte:
              `${f.titre || ''} : ${n} ${d === 'voie' ? 'voies' : 'blocs'} ${cote} différents en ${String(x.profil).toLowerCase() === 'devers' ? 'dévers' : x.profil}`.replace(
                /^ : /,
                ''
              ),
            fait: Boolean(b.coches?.[`${f.id}-${i}`])
          });
        else out.push({ type: 'cote', discipline: d, cote, blocs: n });
      } else if (x.type === 'coche' && (x.label || f.titre)) {
        out.push({ type: 'texte', texte: String(x.label || f.titre), fait: Boolean(b.coches?.[`${f.id}-${i}`]) });
      }
    });
  }
  return out;
}

/**
 * Traduit un fichier de Grimpe.
 * @param {any} obj  l'objet lu par lireGrimpe
 * @param {{auteur: string, carnet: string, maintenant?: number}} o  carnet : celui du téléphone (tout y va)
 * @returns {{elements: Element[], resume: ResumeGrimpe}}
 */
export function convertirGrimpe(obj, o) {
  const t = Date.parse(String(obj.exporteLe || '')) || o.maintenant || Date.now();
  /** @type {Map<string, Element>} */
  const els = new Map();
  const { carnet: c, autres } = carnetAthlete(obj);
  /** @type {ResumeGrimpe} */
  const resume = {
    seances: 0,
    passages: 0,
    salles: 0,
    blocs: 0,
    douleurs: 0,
    mesures: 0,
    prevues: 0,
    cycles: 0,
    objectifs: 0,
    sansDate: 0,
    autres,
    exercices: 0,
    prenom: c.prenom,
    premiere: 0,
    derniere: 0,
    sautees: 0,
    formes: 0
  };
  const carnet = o.carnet;
  /** @param {TypeElement} type @param {string} id @param {Record<string, unknown>} v */
  const mettre = (type, id, v) => {
    if (!els.has(id)) els.set(id, creer(type, v, { carnet, auteur: o.auteur, maintenant: t, id }));
    return id;
  };
  const doc = c.doc;

  // --- Salles (les siennes : une salle recopiée n'est créée qu'une fois) ---
  /** @type {Map<string, any>} */
  const salles = new Map();
  for (const s of doc.salles || []) if (s && s.id && !salles.has(s.id)) salles.set(s.id, s);
  const idSalle = (/** @type {string} */ s) => (salles.has(s) ? `G-salle-${s}` : '');
  /** @type {Map<string, string>} */
  const idBloc = new Map();
  for (const s of salles.values()) {
    const voies = (s.voies || []).filter((/** @type {any} */ v) => v && v.id);
    /** @type {Set<Discipline>} */
    const ds = new Set();
    if (/bloc/i.test(s.type || '')) ds.add('bloc');
    if (/voie/i.test(s.type || '')) ds.add('voie');
    for (const v of voies) if (DISC[v.disc]) ds.add(DISC[v.disc]);
    if (!ds.size) ds.add('bloc');
    /** @type {Record<string, Niveau[]>} */
    const echelles = {};
    for (const d of ds) echelles[d] = echelleDe(s, d);
    const sid = mettre('salle', `G-salle-${s.id}`, { nom: String(s.nom || 'Salle'), disciplines: [...ds], echelles });
    resume.salles++;
    const secteurs = (s.secteurs || []).filter((/** @type {any} */ x) => x && x.id);
    secteurs.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
      const discs = new Set(
        voies
          .filter((/** @type {any} */ v) => v.secteurId === x.id)
          .map((/** @type {any} */ v) => DISC[v.disc])
          .filter(Boolean)
      );
      const d = discs.size === 1 ? [...discs][0] : [...ds][0];
      mettre('secteur', `G-secteur-${s.id}-${x.id}`, {
        salle: sid,
        discipline: d,
        repere: `S${i + 1}`,
        nom: String(x.nom || ''),
        ordre: i
      });
    });
    for (const v of voies) {
      const d = DISC[v.disc] || [...ds][0];
      const ech = echelles[d] ?? echelleDe(s, d);
      const app = coteCommune(d, v.cot);
      let niveau = String(v.cotSalle || '').trim();
      if (!ech.some(x => x.n === niveau)) niveau = ech.find(x => x.eq === app)?.n ?? niveau ?? '';
      const [couleur, nuance] = teinteDe(String(v.couleur || ''), s);
      const id = mettre('bloc', `G-bloc-${s.id}-${v.id}`, {
        salle: sid,
        discipline: d,
        couleur,
        nuance,
        niveau,
        inclinaison: inclinaisonDe(String(v.profil || '')),
        secteur: v.secteurId && secteurs.some((/** @type {any} */ x) => x.id === v.secteurId) ? `G-secteur-${s.id}-${v.secteurId}` : '',
        nom: String(v.nom || ''),
        couloir: d === 'voie' ? String(v.couloir || '') : '',
        monte: deIso(v.ouverte) || t,
        archive: Boolean(v.demontee) || v.statut === 'demontee'
      });
      idBloc.set(`${s.id}/${v.id}`, id);
      resume.blocs++;
      if (v.etoile) mettre('projet', `G-projet-${id}`, { bloc: id, actif: false, etoile: true });
    }
  }

  /** @type {Map<string, any>} */
  const prog = new Map((c.programme || []).map(s => [s.id, s]));
  /** @param {any} tt @param {Discipline} d @param {string} salle */
  const passage = (tt, d, salle) => {
    const sg = String(tt.salle || salle || '');
    /** @type {Record<string, unknown>} */
    const v = { resultat: tt.res === 'ok' ? 'ok' : tt.res === 'sec' ? 'sec' : 'echec', discipline: d, salle: idSalle(sg) };
    const b = tt.voieId ? idBloc.get(`${sg}/${tt.voieId}`) : undefined;
    if (b) v.bloc = b;
    else v.cote = String(tt.cotSalle || '').trim() && idSalle(sg) ? String(tt.cotSalle).trim() : coteCommune(d, tt.cot);
    if (tt.aisance && ['facile', 'correct', 'arrache'].includes(tt.aisance)) v.ressenti = tt.aisance;
    if (tt.style === 'À vue') v.aVue = true;
    if (tt.cause && CAUSES[tt.cause]) v.cause = CAUSES[tt.cause];
    return v;
  };
  const dater = (/** @type {number} */ x) => {
    if (!x) return;
    resume.premiere = resume.premiere ? Math.min(resume.premiere, x) : x;
    resume.derniere = Math.max(resume.derniere, x);
  };

  /** @type {Map<string, number>} jour (AAAA-MM-JJ) → forme */
  const formes = new Map();
  // --- Séances faites et leurs passages ---
  for (const [sid, sa] of Object.entries(doc.seances || {})) {
    if (!sa || typeof sa !== 'object' || sa.statut === 'sautee') continue;
    const ts = Array.isArray(sa.tentatives) ? sa.tentatives : [];
    const p = prog.get(sid) || sa.prevue || {};
    const date = deIso(sa.dateReelle || p.date || '');
    const fini = Number(sa.fin) > 0;
    if (!fini && !ts.length) continue;
    const debut = Number(sa.debut) || (date ? date + 18 * 3_600_000 : 0) || Number(ts[0]?.t) || 0;
    if (!debut) {
      resume.sansDate++;
      continue;
    }
    const finS =
      Number(sa.fin) || Math.max(debut + (Number(sa.duree) || 60) * 60_000, ...ts.map((/** @type {any} */ x) => Number(x.t) + 300_000));
    let act = activiteDe(String(p.activite || ''));
    if (!act && ts.length) act = DISC[ts[0].disc] || 'bloc';
    if (!act) act = 'maison';
    const salle = String(sa.salle || ts.find((/** @type {any} */ x) => x.salle)?.salle || '');
    // 1.0.1 (Q322) : une séance faite du programme reste reliée à sa séance prévue, reprise dans son cycle
    const pp = prog.get(sid);
    const relie = Boolean(pp && activiteDe(String(pp.activite || '')) && deIso(String(pp.date || '')) && !pp.bonus)
      ? `G-prevue-${sid}`
      : '';
    /** @type {Record<string, unknown>} */
    const v = {
      activite: act,
      salle: act === 'bloc' || act === 'voie' ? idSalle(salle) : '',
      debut,
      fin: finS,
      pauses: Number(sa.pauseTotale) > 0 ? [{ debut: finS - Number(sa.pauseTotale), fin: finS }] : [],
      bilanFait: true,
      prevue: relie,
      etapesFaites: [],
      importe: 'grimpe'
    };
    if (Number(sa.effort) > 0) v.effort = Math.min(10, Number(sa.effort));
    if (sa.notes) v.appris = String(sa.notes);
    const idS = mettre('seance', `G-seance-${sid}`, v);
    resume.seances++;
    dater(debut);
    // 1.0.1 (Q323) : l'énergie notée dans la récupération (1 à 5) devient la forme de Mon jour, une par jour
    // (la plus basse si plusieurs séances) ; doigts, coudes, épaules et motivation restent dans Grimpe.
    const energie = Math.round(Number(sa.recup?.energie));
    if (energie >= 1 && energie <= 5) {
      const cle = isoLocal(debut);
      const deja = formes.get(cle);
      if (!deja || energie < deja) formes.set(cle, energie);
    }
    const heures = heuresDansSeance(
      debut,
      finS,
      ts.map((/** @type {any} */ x, /** @type {number} */ i) => Number(x.t) || debut + i * 60_000)
    );
    ts.forEach((/** @type {any} */ tt, /** @type {number} */ i) => {
      const d = DISC[tt.disc] || (act === 'voie' ? 'voie' : 'bloc');
      mettre('passage', `G-passage-${sid}-${i}`, { seance: idS, heure: heures[i], ...passage(tt, d, salle) });
      resume.passages++;
    });
    const dl = sa.douleur || {};
    /** @param {string} quoi @param {string} zone @param {number} n @param {number} heure */
    const douleur = (quoi, zone, n, heure) => {
      if (!(n > 0)) return;
      mettre('douleur', `G-douleur-${sid}-${quoi}`, {
        seance: idS,
        zone: ZONES[zone] || 'autre',
        cote: '',
        intensite: Math.min(10, n),
        heure
      });
      resume.douleurs++;
    };
    douleur('avant', String(dl.zoneAvant || ''), Number(dl.avant), debut);
    (Array.isArray(dl.pendant) ? dl.pendant : []).forEach((/** @type {any} */ x, /** @type {number} */ i) =>
      douleur(`pendant-${i}`, String(x.zone || ''), Number(x.niveau), Math.round((debut + finS) / 2))
    );
    douleur('apres', String(dl.zone || ''), Number(dl.apres), finS);
  }

  for (const [cle, forme] of formes) {
    mettre('jour', `G-jour-${cle}`, { date: cle, forme });
    resume.formes++;
  }

  // --- Passages anciens (sans séance dans Grimpe) : une séance passée par jour et par discipline ;
  //     sans date (Q168 = C) : rattachés à leur bloc, sans séance, heure 0 (ignorés des calculs) ---
  /** @type {Map<string, any[]>} */
  const parJour = new Map();
  for (const pa of doc.passagesAnciens || []) {
    if (!pa) continue;
    const iso = pa.date || (Number(pa.t) > 0 ? new Date(Number(pa.t)).toISOString().slice(0, 10) : '');
    if (pa.dateInconnue || !iso) {
      const d = DISC[pa.disc] || 'bloc';
      const v = passage(pa, d, String(pa.salle || ''));
      if (v.bloc) {
        mettre('passage', `G-ancien-${pa.id}`, { seance: '', heure: 0, dateInconnue: true, ...v });
        resume.passages++;
      }
      resume.sansDate++;
      continue;
    }
    const l = parJour.get(iso) ?? [];
    l.push(pa);
    parJour.set(iso, l);
  }
  for (const [iso, l] of parJour) {
    const d0 = deIso(iso) + 18 * 3_600_000;
    /** @type {Map<Discipline, any[]>} */
    const parDisc = new Map();
    for (const pa of l) {
      const d = DISC[pa.disc] || 'bloc';
      parDisc.set(d, [...(parDisc.get(d) ?? []), pa]);
    }
    for (const [d, ps] of parDisc) {
      const salle = String(ps.find((/** @type {any} */ x) => x.salle)?.salle || '');
      const idS = mettre('seance', `G-anciens-${iso}-${d}`, {
        activite: d,
        salle: idSalle(salle),
        debut: d0,
        fin: d0 + 3_600_000,
        pauses: [],
        bilanFait: true,
        prevue: '',
        ajoutee: true,
        etapesFaites: [],
        importe: 'grimpe'
      });
      resume.seances++;
      dater(d0);
      const heures = heuresDansSeance(
        d0,
        d0 + 3_600_000,
        ps.map((/** @type {any} */ x) => Number(x.t) || d0)
      );
      for (const [i, pa] of ps.entries()) {
        mettre('passage', `G-ancien-${pa.id}`, { seance: idS, heure: heures[i], ...passage(pa, d, salle) });
        resume.passages++;
      }
    }
  }

  // --- Mesures (semaine n → lundi de la semaine n depuis le début des mesures) : une par test ---
  const d0m = lundiDe(deIso(doc.debutMesures || doc.reglages?.dateDebut || '') || t);
  for (const [w, m] of Object.entries(doc.mesures || {})) {
    if (!m || typeof m !== 'object') continue;
    const date = plusJours(d0m, (Math.max(1, Number(w)) - 1) * 7);
    for (const [cle, [test, unite]] of Object.entries(TESTS_GRIMPE)) {
      if (m[cle] === '' || m[cle] == null || !Number.isFinite(Number(m[cle]))) continue;
      mettre('mesure', `G-mesure-${w}-${cle}`, { date, test, valeur: Number(m[cle]), unite });
      resume.mesures++;
    }
  }

  // --- 1.1 · Exercices : suivi, favoris et fiches à soi → fiches (une version changée d'une fiche de l'app garde sa base) ---
  const deLapp = new Map(FICHES.map(f => [normal(f.nom), f.id]));
  /** @type {Map<string, Record<string, unknown>>} */
  const exos = new Map();
  const favoris = new Set((Array.isArray(doc.favoris) ? doc.favoris : []).map(String));
  const txt = (/** @type {unknown} */ v) => (Array.isArray(v) ? v.join('\n') : String(v ?? '')).slice(0, 2000);
  for (const x of Array.isArray(doc.exos) ? doc.exos : []) {
    if (!x || !x.nom) continue;
    exos.set(String(x.nom), {
      nom: String(x.nom).slice(0, 80),
      ...Object.fromEntries(
        Object.entries({
          comment: x.comment ?? x.how,
          but: x.but,
          dose: x.dose,
          reussi: x.reussite ?? x.reussi,
          minutes: x.duree,
          securite: x.securite,
          erreurs: x.erreurs,
          facile: x.facile,
          difficile: x.difficile
        })
          .filter(([, v]) => v)
          .map(([k, v]) => [k, k === 'minutes' ? Number(v) || 10 : txt(v)])
      )
    });
  }
  for (const nom of [...Object.keys(doc.exosSuivi || {}), ...favoris]) {
    const s = (doc.exosSuivi || {})[nom] || {};
    exos.set(nom, {
      ...(exos.get(nom) ?? (deLapp.has(normal(nom)) ? {} : { nom })),
      etat: ['essaye', 'reussi', 'maitrise'].includes(s.etat) ? s.etat : '',
      dates: (Array.isArray(s.dates) ? s.dates : []).map(String).filter((/** @type {string} */ d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
      favori: favoris.has(nom)
    });
  }
  for (const [nom, v] of exos)
    mettre('fiche', `G-fiche-${normal(nom).replace(/[^a-z0-9]+/g, '-')}`, { base: deLapp.get(normal(nom)) ?? '', ...v });
  resume.exercices = exos.size;

  // --- Grand objectif → objectif de résultat ; jalons → objectifs qui le servent ---
  // 1.0.1 (F1) : sans date de début réglée, la semaine 1 est celle du début du journal (ou du programme)
  const dateDebut =
    deIso(
      doc.reglages?.dateDebut ||
        doc.programmeBase?.dateDebut ||
        doc.profil?.debut ||
        doc.debutJournal ||
        (/^\d{4}-\d{2}-\d{2}$/.test(String(doc.programmeId || '')) ? doc.programmeId : '') ||
        ''
    ) || 0;
  const lundi0 = dateDebut ? lundiDe(dateDebut) : 0;
  const g = doc.grandObjectif;
  let idO = '';
  /** @type {Map<number, string>} jalon n → objectif */
  const jalons = new Map();
  if (g && (g.bloc || g.voie)) {
    /** @param {any} b @param {any} v */
    const criteres = (b, v) => {
      /** @type {Array<Record<string, unknown>>} */
      const l = [];
      if (b?.cot) {
        l.push({ type: 'cote', discipline: 'bloc', cote: coteCommune('bloc', b.cot), n: Number(b.nb) || 5 });
        if (Number(b.devers))
          l.push({ type: 'cote', discipline: 'bloc', cote: coteCommune('bloc', b.cot), n: Number(b.devers), inclinaison: 'devers' });
      } else if (typeof b === 'string' && b) l.push({ type: 'cote', discipline: 'bloc', cote: coteCommune('bloc', b), n: 5 });
      const cv = v?.cot || (typeof v === 'string' ? v : '');
      if (cv) l.push({ type: 'cote', discipline: 'voie', cote: coteCommune('voie', cv), n: 3 });
      return l.filter(x => x.cote);
    };
    const base = { sorte: 'resultat', horizon: '', atteintLe: 0, abandonne: false, auto: 0, acquis: false, note: '' };
    idO = mettre('objectif', 'G-objectif', {
      ...base,
      titre: String(g.texte || titreObjectif(g) || 'Grand objectif'),
      echeance: deIso(g.date) || plusJours(t, 365),
      criteres: criteres(g.bloc, g.voie),
      debut: dateDebut || t,
      sert: []
    });
    resume.objectifs++;
    Object.entries(g.jalons || {})
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .forEach(([n, j]) => {
        const cr = criteres(j?.bloc, j?.voie);
        if (!cr.length) return;
        const k = Number(n);
        const id = mettre('objectif', `G-jalon-${n}`, {
          ...base,
          titre: `Jalon ${k}`,
          echeance: lundi0 ? plusJours(lundi0, k * 56 - 1) : 0,
          criteres: cr,
          debut: lundi0 ? plusJours(lundi0, (k - 1) * 56) : dateDebut || t,
          sert: [idO]
        });
        jalons.set(k, id);
        resume.objectifs++;
      });
  }

  // --- Programme : blocs construits → cycles ; séances prévues à venir → séances prévues ---
  const dateDe = (/** @type {any} */ s) =>
    deIso(s.date) || (lundi0 && s.semaine ? plusJours(lundi0, (Number(s.semaine) - 1) * 7 + Math.max(0, JOURS.indexOf(s.jour))) : 0);
  const blocs = (doc.blocs || []).filter((/** @type {any} */ b) => b && Number(b.debut) > 0 && Number(b.nb) > 0);
  /** @type {any[]} */
  // 1.0.1 (Q322) : les séances prévues passées sont reprises aussi (faites reliées, sautées avec leur raison,
  // les autres « pas faites ») ; le cycle garde ainsi son prévu contre fait.
  let aVenir = c.programme
    ? [...c.programme]
    : [...(doc.programmeBase?.seances || []), ...blocs.flatMap((/** @type {any} */ b) => b.seances || [])];
  aVenir = aVenir.map(s => ({ ...s, quand: dateDe(s) })).filter(s => s.quand > 0 && activiteDe(String(s.activite || '')) && !s.bonus);
  /**
   * @type {Array<{id: string, debut: number, fin: number, phases: string[], jours: Record<string, string[]>, exceptions: Record<string,
   * unknown>, valeurs: Record<string, unknown>}>}
   */
  const cycles = [];
  for (const b of blocs) {
    if (!lundi0) break;
    const debut = plusJours(lundi0, (Number(b.debut) - 1) * 7);
    const sem = (b.plan?.semaines || []).map((/** @type {any} */ x) => (PHASES.has(x?.type) ? x.type : 'construction'));
    const phases = Array.from({ length: Number(b.nb) }, (_, i) => sem[i] ?? 'construction');
    /** @type {Record<string, string[]>} */
    const jours = {};
    JOURS.forEach((j, i) => {
      const a = ROLES[String(b.plan?.jours?.[j] || '')];
      jours[String(i)] = a ? [a] : [];
    });
    const feux = feuxDe(b);
    // le jalon du même numéro que le bloc (Grimpe : un jalon par bloc de 8 semaines), sinon le grand objectif
    const k = Math.floor((Number(b.debut) - 1) / 8) + 1;
    const objectifs = jalons.has(k) ? [/** @type {string} */ (jalons.get(k))] : idO ? [idO] : [];
    const id = `G-cycle-${b.id}`;
    cycles.push({
      id,
      debut,
      fin: plusJours(debut, Number(b.nb) * 7),
      phases,
      jours,
      exceptions: {},
      valeurs: {
        nom: String(b.titre || b.plan?.titre || b.nom || 'Bloc'),
        source: 'moi',
        coach: '',
        texteCoach: '',
        depart: 'zero',
        debut,
        semaines: Number(b.nb),
        phases,
        jours,
        objectif: objectifBloc(b),
        objectifs,
        filRouge: filRougeBloc(b),
        seances: {},
        feux,
        termine: 0,
        aConstruire: false,
        bilan: '',
        importe: 'grimpe'
      }
    });
    resume.cycles++;
  }
  for (const s of aVenir) {
    const cy = cycles.find(x => s.quand >= x.debut && s.quand < x.fin);
    const act = activiteDe(String(s.activite));
    const lu = lireContenu(
      String(s.contenu || ''),
      String(s.phase || '')
        .split('·')
        .pop()
        ?.trim() || act
    );
    const gab = { titre: lu.titre, consigne: lu.consigne, etapes: lu.etapes, planB: lu.planB, duree: 0 };
    /** @type {Record<string, unknown>} */
    const v = { cycle: cy?.id ?? '', source: 'moi', coach: '', jour: s.quand, activite: act, salle: '', ...gab };
    const sg = doc.seances?.[s.id];
    if (sg && sg.statut === 'sautee' && !(Number(sg.fin) > 0)) {
      v.sautee = true;
      v.raisonSaut = RAISONS[String(sg.raison || '')] ?? '';
      resume.sautees++;
    }
    if (cy) {
      // la séance garde son contenu dans le cycle (une séance de sa semaine) : modifier le cycle ne l'efface pas
      const w = semainesEntre(cy.debut, s.quand);
      const j = joursEntre(plusJours(cy.debut, 7 * w), s.quand);
      const cle = cleException(w, j, act);
      if (cy.exceptions[cle]) continue; // deux séances de la même activité le même jour : la première
      cy.exceptions[cle] = gab;
      if (!cy.jours[String(j)].includes(act)) cy.jours[String(j)] = [...cy.jours[String(j)], act].slice(0, 4);
      Object.assign(v, { semaine: w, cle });
    }
    mettre('prevue', `G-prevue-${s.id || `${s.semaine}-${s.jour}-${s.activite}`}`, v);
    resume.prevues++;
  }
  for (const cy of cycles) mettre('cycle', cy.id, { ...cy.valeurs, jours: cy.jours, exceptions: cy.exceptions });
  return { elements: [...els.values()], resume };
}

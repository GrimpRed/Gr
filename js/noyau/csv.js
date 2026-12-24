// Export en clair (Q17, Q246) : un tableau CSV par sorte de données, au format d'Excel
// en Belgique (point-virgule, virgule décimale, UTF-8 avec BOM), et le JSON complet
// documenté (donnees.json + LISEZMOI.txt), réunis dans un zip.
// Pas chiffré : l'écran le dit (santé comprise).

import { exportJson, LISEZMOI } from './exportJson.js';
import { lire, estSupprime } from './modele.js';
import { equivalence, COULEURS, INCLINAISONS } from './echelles.js';
import { duree } from './calculs.js';
import { zipper } from './zip.js';
import { batterie } from './capacites.js';
import { mesFiches } from './fiches.js';
import { T } from '../textes.js';

/** @typedef {import('./modele.js').Element} Element */

/**
 * Une cellule : guillemets si besoin, et jamais de formule (une cellule qui
 * commence par = + - @ serait exécutée par Excel).
 * @param {unknown} v
 */
export function cellule(v) {
  if (v === undefined || v === null) return '';
  let s = typeof v === 'number' ? String(v).replace('.', ',') : typeof v === 'boolean' ? (v ? 'oui' : 'non') : String(v);
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** @param {string[]} entetes @param {unknown[][]} lignes */
export function tableau(entetes, lignes) {
  return { texte: '\uFEFF' + [entetes, ...lignes].map(l => l.map(cellule).join(';')).join('\r\n') + '\r\n', n: lignes.length };
}

const deux = (/** @type {number} */ n) => String(n).padStart(2, '0');
/** @param {number} t */
const date = (t) => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`; };
/** @param {number} t */
const heure = (t) => { if (!t) return ''; const d = new Date(t); return `${deux(d.getHours())}:${deux(d.getMinutes())}`; };
/** @param {Record<string, string>} dico @param {unknown} k */
const lib = (dico, k) => dico[String(k)] ?? String(k ?? '');

/**
 * Les tableaux CSV, par nom de fichier.
 * @param {Element[]} tous
 * @param {string} carnet
 * @returns {Record<string, {texte: string, n: number}>}
 */
export function tableaux(tous, carnet) {
  const vivants = tous.filter(e => !estSupprime(e));
  const par = new Map(vivants.map(e => [e.id, e]));
  /** @param {string} t */
  const miens = (t) => vivants.filter(e => e.type === t && e.carnet === carnet);
  /** @param {string} t */
  const communs = (t) => vivants.filter(e => e.type === t);
  const nomSalle = (/** @type {unknown} */ id) => { const s = par.get(String(id ?? '')); return s ? String(lire(s, 'nom', '')) : ''; };
  const nomSecteur = (/** @type {unknown} */ id) => { const s = par.get(String(id ?? '')); return s ? String(lire(s, 'nom', '')) : ''; };
  /** @param {Element} b */
  const eqBloc = (b) => {
    const s = par.get(String(lire(b, 'salle', '')));
    return s ? equivalence(lire(s, 'echelles', /** @type {Record<string, any>} */ ({}))[String(lire(b, 'discipline', 'bloc'))] ?? [], String(lire(b, 'niveau', ''))) ?? '' : '';
  };
  const ordre = (/** @type {Element[]} */ l, /** @type {string} */ k) => l.sort((a, b) => Number(lire(a, k, 0)) - Number(lire(b, k, 0)));
  const passages = ordre(miens('passage'), 'heure');
  const S = T.seance, B = T.bilan;

  const seances = ordre(miens('seance'), 'debut').map(s => {
    const ps = passages.filter(p => lire(p, 'seance') === s.id);
    const debut = Number(lire(s, 'debut', 0)), fin = Number(lire(s, 'fin', 0));
    return [s.id, date(debut), heure(debut), heure(fin), fin ? Math.round(duree(s) / 60_000) : '',
      lib(S.activites, lire(s, 'activite', '')), nomSalle(lire(s, 'salle', '')), lire(s, 'assurage', '') ? lib(S.assurages, lire(s, 'assurage', '')) : '',
      ps.length, ps.filter(p => lire(p, 'resultat') === 'ok').length,
      lire(s, 'effort', '') || '',
      lire(s, 'distance', '') ? Number(String(lire(s, 'distance', '')).replace(',', '.')) || String(lire(s, 'distance', '')) : '',
      lire(s, 'appris', ''), lire(s, 'prochaineFois', ''), Boolean(lire(s, 'bilanFait', false)),
      String(lire(s, 'prevue', '')), (/** @type {string[]} */ (lire(s, 'etapes', []))).length ? `${(/** @type {number[]} */ (lire(s, 'etapesFaites', []))).length}/${(/** @type {string[]} */ (lire(s, 'etapes', []))).length}` : ''];
  });

  const lignesPassages = passages.map(p => {
    const b = par.get(String(lire(p, 'bloc', '')));
    const t = Number(lire(p, 'heure', 0));
    const r = String(lire(p, 'resultat', ''));
    return [p.id, String(lire(p, 'seance', '')), date(t), heure(t), lib(S.activites, b ? lire(b, 'discipline', 'bloc') : lire(p, 'discipline', 'bloc')),
      nomSalle(b ? lire(b, 'salle', '') : lire(p, 'salle', '')), b ? b.id : '',
      b ? lib(Object.fromEntries(Object.entries(COULEURS).map(([k, c]) => [k, c.nom])), lire(b, 'couleur', '')) : '',
      b ? String(lire(b, 'niveau', '')) : String(lire(p, 'cote', '')), b ? eqBloc(b) : '',
      b ? lib(Object.fromEntries(Object.entries(INCLINAISONS).map(([k, c]) => [k, c.nom])), lire(b, 'inclinaison', '')) : '',
      r === 'ok' ? 'réussi' : r === 'sec' ? 'sec' : r === 'echec' ? 'échoué' : r,
      lire(p, 'ressenti', '') ? lib(S.ressentis, lire(p, 'ressenti', '')) : '', lire(p, 'cause', '') ? lib(B.causes, lire(p, 'cause', '')) : '',
      lire(p, 'assurage', '') ? lib(S.assurages, lire(p, 'assurage', '')) : ''];
  });

  const douleurs = ordre(miens('douleur'), 'heure').map(d => {
    const t = Number(lire(d, 'heure', 0));
    return [d.id, date(t), heure(t), lib(S.zones, lire(d, 'zone', '')), lib(S.cotes, lire(d, 'cote', '')), Number(lire(d, 'intensite', 0)),
      Boolean(lire(d, 'passee', false)), String(lire(d, 'seance', '')), String(lire(d, 'suiviDe', ''))];
  });

  // Mon jour (D3 et D4 modifiées du 20/12) : nuit, heures, forme en 5 niveaux
  const jours = miens('jour').sort((a, b) => String(lire(a, 'date', '')).localeCompare(String(lire(b, 'date', '')))).map(j =>
    [j.id, String(lire(j, 'date', '')), lire(j, 'nuit', '') || '', lire(j, 'heures', '') || '', lire(j, 'forme', '') || '', lire(j, 'forme', '') ? lib(T.jour.formes, lire(j, 'forme', '')) : '',
      lire(j, 'fc', '') || '', lire(j, 'poids', '') || '', lire(j, 'motivation', '') || '', lire(j, 'stress', '') || '', lire(j, 'regles', false) ? 'oui' : '']);

  const salles = communs('salle').map(s => [s.id, String(lire(s, 'nom', '')),
    (/** @type {string[]} */ (lire(s, 'disciplines', ['bloc']))).map(d => lib(S.activites, d)).join(', '),
    communs('secteur').filter(x => lire(x, 'salle') === s.id).map(x => String(lire(x, 'nom', ''))).join(', ')]);

  const blocs = ordre(communs('bloc'), 'monte').map(b => [b.id, nomSalle(lire(b, 'salle', '')), lib(S.activites, lire(b, 'discipline', 'bloc')),
    lib(Object.fromEntries(Object.entries(COULEURS).map(([k, c]) => [k, c.nom])), lire(b, 'couleur', '')), String(lire(b, 'niveau', '')), eqBloc(b),
    lib(Object.fromEntries(Object.entries(INCLINAISONS).map(([k, c]) => [k, c.nom])), lire(b, 'inclinaison', '')),
    nomSecteur(lire(b, 'secteur', '')), String(lire(b, 'couloir', '')), String(lire(b, 'nom', '')), date(Number(lire(b, 'monte', 0))), Boolean(lire(b, 'archive', false))]);

  // 0.2 · le plan : cycles et séances prévues (avec leur source)
  const nomCoach = (/** @type {unknown} */ id) => { const c = par.get(String(id ?? '')); return c ? String(lire(c, 'nom', '')) : ''; };
  const source = (/** @type {Element} */ x) => String(lire(x, 'source', 'moi')) === 'coach' ? `coach ${nomCoach(lire(x, 'coach', ''))}`.trim() : 'moi';
  const PH = T.cycle.phases;
  const cycles = ordre(miens('cycle'), 'debut').map(c => [c.id, String(lire(c, 'nom', '')), source(c), date(Number(lire(c, 'debut', 0))), Number(lire(c, 'semaines', 0)),
    (/** @type {string[]} */ (lire(c, 'phases', []))).map(x => lib(PH, x)).join(', '), String(lire(c, 'objectif', '')), String(lire(c, 'filRouge', '')),
    (/** @type {Array<{type: string, texte?: string, cote?: string, blocs?: number, discipline?: string, fait?: boolean}>} */ (lire(c, 'feux', []))).map(f => f.type === 'cote' ? `${f.blocs} × ${f.cote} (${lib(S.activites, f.discipline)})` : `${f.texte}${f.fait ? ' ✓' : ''}`).join(' | '),
    date(Number(lire(c, 'termine', 0))), String(lire(c, 'texteCoach', ''))]);
  const seanceDe = (/** @type {Element} */ p) => miens('seance').find(s => lire(s, 'prevue', '') === p.id);
  const prevues = ordre(miens('prevue'), 'jour').map(p => {
    const faite = seanceDe(p);
    return [p.id, date(Number(lire(p, 'jour', 0))), lib(S.activites, lire(p, 'activite', '')), String(lire(p, 'titre', '')), source(p), String(lire(p, 'cycle', '')),
      lire(p, 'semaine', '') === '' ? '' : Number(lire(p, 'semaine', 0)) + 1, nomSalle(lire(p, 'salle', '')), Number(lire(p, 'duree', 0)) || '',
      (/** @type {string[]} */ (lire(p, 'etapes', []))).join(' | '), String(lire(p, 'consigne', '')), String(lire(p, 'planB', '')),
      faite ? 'faite' : lire(p, 'sautee', false) ? 'sautée' : '', String(lire(p, 'raisonSaut', '')), faite ? faite.id : ''];
  });

  // 0.3 · le cap : objectifs, mesures, bilans
  const titreObj = (/** @type {unknown} */ id) => { const o = par.get(String(id ?? '')); return o ? String(lire(o, 'titre', '')) : ''; };
  // 1.0 (Q306) : la fenêtre d'un critère de résultat (4 semaines glissantes par défaut, 0 = depuis le début)
  const fen = (/** @type {any} */ c) => { const n = Number(c.semaines ?? 4); return n === 0 ? ', depuis le début' : `, sur ${n} sem.`; };
  /** @param {any} c */
  const critere = (c) => c.type === 'cote' ? `${c.n} × ${c.cote} (${lib(S.activites, c.discipline)}${c.inclinaison ? ', ' + lib(Object.fromEntries(Object.entries(INCLINAISONS).map(([k, x]) => [k, x.nom])), c.inclinaison) : ''}${fen(c)})`
    : c.type === 'test' ? `${c.test} ${c.sens === 'bas' ? '≤' : '≥'} ${c.cible}${c.unite ? ' ' + c.unite : ''}` : c.type === 'regularite' ? `${c.n} séances/semaine${c.activite ? ' ' + lib(S.activites, c.activite) : ''}`
    : c.type === 'auto' ? `auto-évaluation ${c.cible}/5` : c.type === 'acquis' ? 'acquis' : `${c.texte ?? ''}${c.fait ? ' ✓' : ''}`;
  const objectifs = miens('objectif').sort((a, b) => (Number(lire(a, 'echeance', 0)) || 9e15) - (Number(lire(b, 'echeance', 0)) || 9e15)).map(o => [o.id, String(lire(o, 'titre', '')), lib(T.cap.sorteCourt, lire(o, 'sorte', '')),
    date(Number(lire(o, 'echeance', 0))), String(lire(o, 'horizon', '')) || 'déduit', (/** @type {any[]} */ (lire(o, 'criteres', []))).map(critere).join(' | '),
    (/** @type {string[]} */ (lire(o, 'sert', []))).map(titreObj).join(' | '), date(Number(lire(o, 'debut', 0))), date(Number(lire(o, 'atteintLe', 0))), Boolean(lire(o, 'abandonne', false)),
    Number(lire(o, 'auto', 0)) || '', Boolean(lire(o, 'acquis', false)), String(lire(o, 'note', ''))]);
  const mesures = ordre(miens('mesure'), 'date').map(m => [m.id, date(Number(lire(m, 'date', 0))), String(lire(m, 'test', '')), Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', '')), String(lire(m, 'seance', ''))]);
  const bilans = ordre(miens('bilan'), 'date').map(b => [b.id, String(lire(b, 'horizon', '')), Number(lire(b, 'saison', 0)) || '', date(Number(lire(b, 'date', 0))), String(lire(b, 'texte', ''))]);

  // 1.1 · l'athlète : batterie de tests, épisodes de blessure, suivi des exercices
  const tests = batterie(vivants.filter(e => e.type === 'test' && e.carnet === carnet)).map(t => [t.nom, lib(T.capacites.qualites, t.qualite), t.unite, t.sens === 'bas' ? 'moins = mieux' : 'plus = mieux', t.actif, t.amoi, t.essais, t.repos, t.protocole]);
  const episodes = ordre(miens('episode'), 'debut').map(e => [e.id, String(lire(e, 'titre', '')), lib(S.zones, lire(e, 'zone', '')), lib(S.cotes, lire(e, 'cote', '')), date(Number(lire(e, 'debut', 0))), date(Number(lire(e, 'fin', 0))),
    (/** @type {Array<{date: number, sorte: string, texte: string}>} */ (lire(e, 'lignes', []))).map(l => `${date(l.date)} ${lib(T.sante.sortes, l.sorte)} : ${l.texte}`).join(' | ')]);
  const exercices = mesFiches(vivants.filter(e => e.type === 'fiche' && e.carnet === carnet), miens('seance')).filter(f => f.amoi || f.changee || f.favori || f.etat !== 'decouvrir')
    .map(f => [f.nom, lib(T.biblio.etats, f.etat), f.favori, f.amoi, f.qualites.map(q => lib(T.capacites.qualites, q)).join(', '), f.dates.length, f.dates.join(' ')]);

  return {
    'tests.csv': tableau(['test', 'qualité', 'unité', 'sens', 'dans les journées tests', 'à moi', 'essais', 'repos (s)', 'protocole'], tests),
    'épisodes.csv': tableau(['id', 'titre', 'zone', 'côté', 'début', 'fin', 'suivi'], episodes),
    'exercices.csv': tableau(['exercice', 'suivi', 'favori', 'à moi', 'qualités', 'fois', 'jours'], exercices),
    'objectifs.csv': tableau(['id', 'titre', 'sorte', 'échéance', 'horizon', 'critères', 'sert', 'compté depuis', 'atteint le', 'abandonné', 'auto-évaluation', 'acquis', 'note'], objectifs),
    'mesures.csv': tableau(['id', 'date', 'test', 'valeur', 'unité', 'journée tests'], mesures),
    'bilans.csv': tableau(['id', 'horizon', 'saison', 'date', 'texte'], bilans),
    'cycles.csv': tableau(['id', 'nom', 'source', 'début', 'semaines', 'phases', 'objectif', 'fil rouge', 'feux verts', 'terminé le', 'texte du coach'], cycles),
    'séances prévues.csv': tableau(['id', 'jour', 'activité', 'titre', 'source', 'cycle', 'semaine du cycle', 'salle', 'durée prévue (min)', 'étapes', 'consigne', 'plan B', 'état', 'raison', 'séance faite'], prevues),
    'séances.csv': tableau(['id', 'date', 'début', 'fin', 'durée (min)', 'activité', 'salle', 'assurage', 'passages', 'réussis', 'effort (1-10)', 'distance (km)', 'ce que j\'ai appris', 'pour la prochaine fois', 'bilan fait', 'séance prévue', 'étapes faites'], seances),
    'passages.csv': tableau(['id', 'séance', 'date', 'heure', 'discipline', 'salle', 'bloc', 'couleur', 'cote', 'équivalence', 'inclinaison', 'résultat', 'ressenti', 'cause', 'assurage'], lignesPassages),
    'douleurs.csv': tableau(['id', 'date', 'heure', 'zone', 'côté', 'intensité (0-10)', 'passée', 'séance', 'suite de'], douleurs),
    'jours.csv': tableau(['id', 'date', 'nuit (1-5)', 'heures de sommeil', 'forme (1-5)', 'forme', 'FC au repos', 'poids (kg)', 'motivation (1-5)', 'stress (1-5)', 'règles'], jours),
    'salles.csv': tableau(['id', 'nom', 'disciplines', 'secteurs'], salles),
    'blocs.csv': tableau(['id', 'salle', 'discipline', 'couleur', 'cote', 'équivalence', 'inclinaison', 'secteur', 'couloir', 'nom', 'monté le', 'démonté'], blocs)
  };
}

/**
 * Le zip de l'export, et le nombre de lignes de chaque tableau.
 * @param {Element[]} tous
 * @param {string} carnet
 * @param {Date} [quand]
 */
export function exporterCsv(tous, carnet, quand = new Date()) {
  const t = tableaux(tous, carnet);
  const enc = new TextEncoder();
  const fichiers = Object.entries(t).map(([nom, x]) => ({ nom, octets: enc.encode(x.texte) }));
  fichiers.push({ nom: 'donnees.json', octets: enc.encode(JSON.stringify(exportJson(tous, carnet, quand), null, 1)) });
  fichiers.push({ nom: 'LISEZMOI.txt', octets: enc.encode(LISEZMOI) });
  const zip = zipper(fichiers, quand);
  /** @type {Record<string, number>} */
  const lignes = Object.fromEntries(Object.entries(t).map(([nom, x]) => [nom, x.n]));
  return { zip, lignes, nom: `gr-export-${date(quand.getTime())}.zip` };
}

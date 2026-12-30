// Export en clair (Q17, Q246) : un tableau CSV par sorte de données, au format d'Excel
// en Belgique (point-virgule, virgule décimale, UTF-8 avec BOM), et le JSON complet
// documenté (donnees.json + LISEZMOI.txt), réunis dans un zip.
// Pas chiffré : l'écran le dit (santé comprise).

import { activites as mesActivites, nomActivite } from '../mots/activites.js';
import { coteCommune, duree } from '../noyau/calculs.js';
import { batterie } from '../noyau/capacites.js';
import { seriesDe } from '../noyau/charges.js';
import { ressentiDe, RESSENTIS } from '../noyau/coachs.js';
import { baremeDe, compteLigne, estCompetition, formatDe, pointsLigne, tourRempli, toursDe } from '../noyau/competition.js';
import { secondes } from '../noyau/doigts.js';
import { coteTopo, COULEURS, equivalence, INCLINAISONS } from '../noyau/echelles.js';
import { longueursDe, numeroDe } from '../noyau/falaise.js';
import { mesFiches } from '../noyau/fiches.js';
import { liensDe } from '../noyau/memoire.js';
import { estSupprime, lire } from '../noyau/modele.js';
import { decisionsDe } from '../noyau/recos.js';
import { tableau } from '../noyau/tableau.js';
import { T } from '../textes.js';
import { exportJson, LISEZMOI } from './exportJson.js';
import { zipper } from './zip.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

const deux = (/** @type {number} */ n) => String(n).padStart(2, '0');

/** @param {number} t */
const date = t => {
  if (!t) return '';
  const d = new Date(t);
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
};

/** @param {number} t */
const heure = t => {
  if (!t) return '';
  const d = new Date(t);
  return `${deux(d.getHours())}:${deux(d.getMinutes())}`;
};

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
  const miens = t => vivants.filter(e => e.type === t && e.carnet === carnet);
  /** @param {string} t */
  const communs = t => vivants.filter(e => e.type === t);
  const nomSalle = (/** @type {unknown} */ id) => {
    const s = par.get(String(id ?? ''));
    return s ? String(lire(s, 'nom', '')) : '';
  };
  const nomSecteur = (/** @type {unknown} */ id) => {
    const s = par.get(String(id ?? ''));
    return s ? String(lire(s, 'nom', '')) : '';
  };
  /** @param {Element} b */
  const eqBloc = b => {
    if (b.type === 'ligne')
      return coteTopo(/** @type {'voie'} */ (String(lire(b, 'discipline', 'voie'))), String(lire(b, 'niveau', ''))) ?? '';
    const s = par.get(String(lire(b, 'salle', '')));
    return s
      ? (equivalence(
          lire(s, 'echelles', /** @type {Record<string, any>} */ ({}))[String(lire(b, 'discipline', 'bloc'))] ?? [],
          String(lire(b, 'niveau', ''))
        ) ?? '')
      : '';
  };
  const ordre = (/** @type {Element[]} */ l, /** @type {string} */ k) => l.sort((a, b) => Number(lire(a, k, 0)) - Number(lire(b, k, 0)));
  const passages = ordre(miens('passage'), 'heure');
  // 1.5.1 (AU5) : rangés une fois ; chercher dans tous les passages pour chaque séance prenait plusieurs secondes après des années
  /** @param {Element[]} l @param {string} k @returns {Map<string, Element[]>} */
  const ranger = (l, k) => {
    const m = new Map();
    for (const e of l) {
      const c = String(lire(e, k, ''));
      const x = m.get(c);
      if (x) x.push(e);
      else m.set(c, [e]);
    }
    return m;
  };
  const parSeance = ranger(passages, 'seance'),
    parPrevue = ranger(miens('seance'), 'prevue');
  const S = T.seance,
    B = T.bilan,
    FA = T.falaise;
  // 1.4.1 : les activités à soi (« tous » garde les supprimées, pour nommer une vieille séance)
  const parTous = new Map(tous.map(e => [e.id, e]));
  const act = (/** @type {unknown} */ k) => (k ? nomActivite(String(k), i => parTous.get(i)) : '');
  const mien = new Map(mesActivites(miens('activite')).map(a => [a.cle, a]));
  const nombre = (/** @type {unknown} */ v) =>
    v === '' || v === undefined || v === null ? '' : Number(String(v).replace(',', '.')) || String(v);

  const seances = ordre(miens('seance'), 'debut').map(s => {
    const ps = parSeance.get(s.id) ?? [];
    const debut = Number(lire(s, 'debut', 0)),
      fin = Number(lire(s, 'fin', 0));
    return [
      s.id,
      date(debut),
      heure(debut),
      heure(fin),
      fin ? Math.round(duree(s) / 60_000) : '',
      act(lire(s, 'activite', '')),
      nomSalle(lire(s, 'salle', '')) || String(lire(s, 'lieu', '')),
      lire(s, 'assurage', '') ? lib(S.assurages, lire(s, 'assurage', '')) : '',
      ps.length,
      ps.filter(p => lire(p, 'resultat') === 'ok').length,
      lire(s, 'effort', '') || '',
      nombre(lire(s, 'distance', '')),
      lire(s, 'appris', ''),
      lire(s, 'prochaineFois', ''),
      Boolean(lire(s, 'bilanFait', false)),
      String(lire(s, 'prevue', '')),
      /** @type {string[]} */ (lire(s, 'etapes', [])).length
        ? `${/** @type {number[]} */ (lire(s, 'etapesFaites', [])).length}/${/** @type {string[]} */ (lire(s, 'etapes', [])).length}`
        : '',
      Boolean(lire(s, 'falaise', false)),
      /** @type {string[]} */ (lire(s, 'meteo', [])).map(m => lib(FA.meteos, m)).join(', '),
      lire(s, 'rocher', '') ? lib(FA.rochers, lire(s, 'rocher', '')) : '',
      /** @type {string[]} */ (lire(s, 'avec', [])).join(', '),
      lire(s, 'confiance', '') || '',
      lire(s, 'peau', '') ? lib(FA.peaux, lire(s, 'peau', '')) : '',
      nombre(lire(s, 'denivele', '')),
      lire(s, 'nombre', '') ? (mien.get(String(lire(s, 'activite', '')))?.nombre ?? '') : '',
      nombre(lire(s, 'nombre', '')),
      lire(s, 'temperature', '') ?? '',
      lire(s, 'humidite', '') ?? ''
    ];
  });

  const lignesPassages = passages.map(p => {
    const b = par.get(String(lire(p, 'bloc', '')));
    const t = Number(lire(p, 'heure', 0));
    const r = String(lire(p, 'resultat', ''));
    const n = numeroDe(p),
      lo = n && b ? longueursDe(b)[n - 1] : undefined; // 1.5 : une longueur a sa propre cote
    return [
      p.id,
      String(lire(p, 'seance', '')),
      date(t),
      heure(t),
      lib(S.activites, b ? lire(b, 'discipline', 'bloc') : lire(p, 'discipline', 'bloc')),
      nomSalle(b ? lire(b, 'salle', '') : lire(p, 'salle', '')),
      b ? b.id : '',
      b && b.type !== 'ligne' ? lib(Object.fromEntries(Object.entries(COULEURS).map(([k, c]) => [k, c.nom])), lire(b, 'couleur', '')) : '',
      lo ? lo.cote : b ? String(lire(b, 'niveau', '')) : String(lire(p, 'cote', '')),
      lo ? (coteTopo('voie', lo.cote) ?? '') : b ? eqBloc(b) : (coteCommune(p, id => par.get(id))?.eq ?? ''),
      b ? lib(Object.fromEntries(Object.entries(INCLINAISONS).map(([k, c]) => [k, c.nom])), lire(b, 'inclinaison', '')) : '',
      r === 'ok' ? 'réussi' : r === 'sec' ? 'sec' : r === 'echec' ? 'échoué' : r,
      lire(p, 'ressenti', '') ? lib(S.ressentis, lire(p, 'ressenti', '')) : '',
      lire(p, 'cause', '') ? lib(B.causes, lire(p, 'cause', '')) : '',
      String(lire(p, 'assurage', '')) === 'second'
        ? T.grandeVoie.second
        : lire(p, 'assurage', '')
          ? lib(S.assurages, lire(p, 'assurage', ''))
          : '',
      Boolean(lire(p, 'falaise', false)),
      b?.type === 'ligne' ? String(lire(b, 'nom', '')) : '',
      String(lire(p, 'style', '')) === 'a-vue' || lire(p, 'aVue', false)
        ? 'à vue'
        : String(lire(p, 'style', '')) === 'flash'
          ? 'flash'
          : '',
      lire(p, 'pointHaut', 0) || '',
      n || '',
      Boolean(lire(p, 'enGros', false)),
      String(lire(p, 'phrase', '')),
      lire(p, 'angle', '') ?? '',
      Boolean(lire(p, 'nouveau', false))
    ];
  });

  // 1.9 (PR5) : les projets et leur méthode
  const projets = miens('projet')
    .filter(p => lire(p, 'actif', false) || lire(p, 'etoile', false) || lire(p, 'methode', ''))
    .map(p => {
      const b = par.get(String(lire(p, 'bloc', '')));
      return [
        String(lire(p, 'bloc', '')),
        b ? String(lire(b, 'nom', '')) : '',
        b ? String(lire(b, 'niveau', '')) : '',
        b ? nomSalle(lire(b, 'salle', '')) : '',
        Boolean(lire(p, 'actif', false)),
        Boolean(lire(p, 'etoile', false)),
        String(lire(p, 'methode', ''))
      ];
    });
  const douleurs = ordre(miens('douleur'), 'heure').map(d => {
    const t = Number(lire(d, 'heure', 0));
    return [
      d.id,
      date(t),
      heure(t),
      lib(S.zones, lire(d, 'zone', '')),
      lib(S.cotes, lire(d, 'cote', '')),
      Number(lire(d, 'intensite', 0)),
      Boolean(lire(d, 'passee', false)),
      String(lire(d, 'seance', '')),
      String(lire(d, 'suiviDe', '')),
      lire(d, 'detail', '')
        ? (T.zones.details[/** @type {'doigts'} */ (String(lire(d, 'zone', '')))]?.[
            /** @type {'index'} */ (String(lire(d, 'detail', '')))
          ] ?? String(lire(d, 'detail', '')))
        : ''
    ];
  });

  // Mon jour (D3 et D4 modifiées du 20/12) : nuit, heures, forme en 5 niveaux
  const jours = miens('jour')
    .sort((a, b) => String(lire(a, 'date', '')).localeCompare(String(lire(b, 'date', ''))))
    .map(j => [
      j.id,
      String(lire(j, 'date', '')),
      lire(j, 'nuit', '') || '',
      lire(j, 'heures', '') || '',
      lire(j, 'forme', '') || '',
      lire(j, 'forme', '') ? lib(T.jour.formes, lire(j, 'forme', '')) : '',
      lire(j, 'fc', '') || '',
      lire(j, 'poids', '') || '',
      lire(j, 'motivation', '') || '',
      lire(j, 'stress', '') || '',
      lire(j, 'regles', false) ? 'oui' : ''
    ]);

  const salles = communs('salle').map(s => [
    s.id,
    String(lire(s, 'nom', '')),
    /** @type {string[]} */ (lire(s, 'disciplines', ['bloc'])).map(d => lib(S.activites, d)).join(', '),
    communs('secteur')
      .filter(x => lire(x, 'salle') === s.id)
      .map(x => String(lire(x, 'nom', '')))
      .join(', ')
  ]);

  const blocs = ordre(communs('bloc'), 'monte').map(b => [
    b.id,
    nomSalle(lire(b, 'salle', '')),
    lib(S.activites, lire(b, 'discipline', 'bloc')),
    lib(Object.fromEntries(Object.entries(COULEURS).map(([k, c]) => [k, c.nom])), lire(b, 'couleur', '')),
    String(lire(b, 'niveau', '')),
    eqBloc(b),
    lib(Object.fromEntries(Object.entries(INCLINAISONS).map(([k, c]) => [k, c.nom])), lire(b, 'inclinaison', '')),
    nomSecteur(lire(b, 'secteur', '')),
    String(lire(b, 'couloir', '')),
    String(lire(b, 'nom', '')),
    date(Number(lire(b, 'monte', 0))),
    Boolean(lire(b, 'archive', false))
  ]);

  // 1.2 · la falaise : sites et lignes du topo
  const incl = Object.fromEntries(Object.entries(INCLINAISONS).map(([k, c]) => [k, c.nom]));
  const sites = communs('site').map(s => [
    s.id,
    String(lire(s, 'nom', '')),
    lire(s, 'roche', '') ? lib(FA.roches, lire(s, 'roche', '')) : '',
    lire(s, 'orientation', '') ? lib(FA.orientations, lire(s, 'orientation', '')) : '',
    lire(s, 'approche', '') || '',
    lire(s, 'corde', '') || '',
    communs('secteur')
      .filter(x => lire(x, 'salle') === s.id)
      .map(x =>
        [
          String(lire(x, 'nom', '')),
          lire(x, 'approche', 0) ? `${lire(x, 'approche', 0)} min` : '',
          lire(x, 'orientation', '') ? lib(FA.orientations, lire(x, 'orientation', '')) : ''
        ]
          .filter(Boolean)
          .join(' - ')
      )
      .join(', '),
    String(lire(s, 'acces', '')),
    Boolean(lire(s, 'archive', false))
  ]);
  const lignesTopo = ordre(communs('ligne'), 'ordre').map(l => [
    l.id,
    nomSalle(lire(l, 'salle', '')),
    nomSecteur(lire(l, 'secteur', '')),
    lib(S.activites, lire(l, 'discipline', 'voie')),
    String(lire(l, 'nom', '')),
    String(lire(l, 'niveau', '')),
    eqBloc(l),
    lire(l, 'longueur', '') || '',
    lire(l, 'degaines', '') || '',
    lire(l, 'inclinaison', '') ? lib(incl, lire(l, 'inclinaison', '')) : '',
    Boolean(lire(l, 'archive', false)),
    longueursDe(l)
      .map((x, i) => `L${i + 1} ${x.cote || '?'}${x.longueur ? ` ${x.longueur} m` : ''}`)
      .join(' | ')
  ]);

  // 0.2 · le plan : cycles et séances prévues (avec leur source)
  const nomCoach = (/** @type {unknown} */ id) => {
    const c = par.get(String(id ?? ''));
    return c ? String(lire(c, 'nom', '')) : '';
  };
  const source = (/** @type {Element} */ x) =>
    String(lire(x, 'source', 'moi')) === 'coach' ? `coach ${nomCoach(lire(x, 'coach', ''))}`.trim() : 'moi';
  const PH = T.cycle.phases;
  /** 1.7.1 (AC12) : le feu tel que l'app l'écrit, objectif et inclinaison compris. @param {import('../noyau/plan.js').Feu} f */
  const feuEcrit = f => {
    const o = f.type === 'objectif' ? par.get(f.objectif) : undefined;
    return (
      T.feuEcrit(
        f,
        o ? String(lire(o, 'titre', '')) : '',
        f.type === 'cote' && f.inclinaison ? (INCLINAISONS[/** @type {'dalle'} */ (f.inclinaison)]?.nom.toLowerCase() ?? '') : ''
      ) +
      (f.type === 'texte' && f.fait ? ' ✓' : '') +
      (f.obligatoire ? ` (${T.programme.obligatoire.toLowerCase()})` : '')
    );
  };
  const cycles = ordre(miens('cycle'), 'debut').map(c => [
    c.id,
    String(lire(c, 'nom', '')),
    source(c),
    date(Number(lire(c, 'debut', 0))),
    Number(lire(c, 'semaines', 0)),
    /** @type {string[]} */ (lire(c, 'phases', [])).map(x => lib(PH, x)).join(', '),
    String(lire(c, 'objectif', '')),
    String(lire(c, 'filRouge', '')),
    /** @type {import('../noyau/plan.js').Feu[]} */ (lire(c, 'feux', [])).map(feuEcrit).join(' | '),
    date(Number(lire(c, 'termine', 0))),
    String(lire(c, 'texteCoach', '')),
    String(lire(c, 'bilan', '')),
    ...RESSENTIS.map(k => ressentiDe(c)?.[k] || ''),
    decisionsDe(c)
      .map(
        d =>
          `${date(d.date)} ${T.recos.fin.enSemaines(T.recos.fin.choix[d.choix][0].toLowerCase(), d.semaines)}${d.raison ? ` : ${d.raison}` : ''}`
      )
      .join(' | ')
  ]);
  const seanceDe = (/** @type {Element} */ p) => parPrevue.get(p.id)?.[0];
  const prevues = ordre(miens('prevue'), 'jour').map(p => {
    const faite = seanceDe(p);
    return [
      p.id,
      date(Number(lire(p, 'jour', 0))),
      act(lire(p, 'activite', '')),
      String(lire(p, 'titre', '')),
      source(p),
      String(lire(p, 'cycle', '')),
      lire(p, 'semaine', '') === '' ? '' : Number(lire(p, 'semaine', 0)) + 1,
      nomSalle(lire(p, 'salle', '')) || String(lire(p, 'lieu', '')),
      Number(lire(p, 'duree', 0)) || '',
      /** @type {string[]} */ (lire(p, 'etapes', [])).join(' | '),
      String(lire(p, 'consigne', '')),
      String(lire(p, 'planB', '')),
      faite ? 'faite' : lire(p, 'sautee', false) ? 'sautée' : '',
      String(lire(p, 'raisonSaut', '')),
      faite ? faite.id : '',
      Number(lire(p, 'effort', 0)) || ''
    ];
  });

  // 0.3 · le cap : objectifs, mesures, bilans
  const titreObj = (/** @type {unknown} */ id) => {
    const o = par.get(String(id ?? ''));
    return o ? String(lire(o, 'titre', '')) : '';
  };
  // 1.0 (Q306) : la fenêtre d'un critère de résultat (4 semaines glissantes par défaut, 0 = depuis le début)
  const fen = (/** @type {any} */ c) => {
    const n = Number(c.semaines ?? 4);
    return n === 0 ? ', depuis le début' : `, sur ${n} sem.`;
  };
  /** @param {any} c */
  const critere = c =>
    c.type === 'cote'
      ? `${c.n} × ${c.cote} (${lib(S.activites, c.discipline)}${c.inclinaison ? ', ' + lib(Object.fromEntries(Object.entries(INCLINAISONS).map(([k, x]) => [k, x.nom])), c.inclinaison) : ''}${c.lieu === 'falaise' ? ', en falaise' : ''}${T.auTaux(c.taux ?? 0)}${fen(c)})`
      : c.type === 'test'
        ? `${c.test} ${c.sens === 'bas' ? '≤' : '≥'} ${c.cible}${c.unite ? ' ' + c.unite : ''}`
        : c.type === 'regularite'
          ? `${c.n} séances/semaine${c.activite ? ' ' + act(c.activite) : ''}`
          : c.type === 'classement'
            ? `dans les ${c.n} premiers${c.competition ? ` : ${String(lire(par.get(c.competition) ?? parTous.get(c.competition) ?? /** @type {any} */ ({ champs: {} }), 'titre', '')) || T.competition.sansNom}` : ", à n'importe quelle compétition"}`
            : c.type === 'auto'
              ? `auto-évaluation ${c.cible}/5`
              : c.type === 'acquis'
                ? 'acquis'
                : `${c.texte ?? ''}${c.fait ? ' ✓' : ''}`;
  const objectifs = miens('objectif')
    .sort((a, b) => (Number(lire(a, 'echeance', 0)) || 9e15) - (Number(lire(b, 'echeance', 0)) || 9e15))
    .map(o => [
      o.id,
      String(lire(o, 'titre', '')),
      lib(T.cap.sorteCourt, lire(o, 'sorte', '')),
      date(Number(lire(o, 'echeance', 0))),
      String(lire(o, 'horizon', '')) || 'déduit',
      /** @type {any[]} */ (lire(o, 'criteres', [])).map(critere).join(' | '),
      /** @type {string[]} */ (lire(o, 'sert', [])).map(titreObj).join(' | '),
      date(Number(lire(o, 'debut', 0))),
      date(Number(lire(o, 'atteintLe', 0))),
      Boolean(lire(o, 'abandonne', false)),
      Number(lire(o, 'auto', 0)) || '',
      Boolean(lire(o, 'acquis', false)),
      String(lire(o, 'note', ''))
    ]);
  const cote = (/** @type {unknown} */ c) => (c === 'g' ? 'gauche' : c === 'd' ? 'droite' : '');
  // 1.9 (PR2) : la force confirmée, une ligne par groupe de séries pareilles
  const forces = ordre(miens('seance'), 'debut').flatMap(s =>
    Object.keys(/** @type {object} */ (lire(s, 'series', {})))
      .filter(k => /** @type {number[]} */ (lire(s, 'etapesFaites', [])).includes(Number(k)))
      .sort((a, b) => Number(a) - Number(b))
      .flatMap(k =>
        seriesDe(s, Number(k)).map(x => [
          s.id,
          date(Number(lire(s, 'debut', 0))),
          /** @type {string[]} */ (lire(s, 'etapes', []))[Number(k)] ?? '',
          x.s,
          x.v,
          x.kg ?? '',
          cote(x.cote)
        ])
      )
  );
  const mesures = ordre(miens('mesure'), 'date').map(m => [
    m.id,
    date(Number(lire(m, 'date', 0))),
    String(lire(m, 'test', '')),
    Number(lire(m, 'valeur', 0)),
    String(lire(m, 'unite', '')),
    String(lire(m, 'seance', '')),
    cote(lire(m, 'cote', '')),
    Number(lire(m, 'corps', 0)) || ''
  ]);
  const bilans = ordre(miens('bilan'), 'date').map(b => [
    b.id,
    String(lire(b, 'horizon', '')),
    Number(lire(b, 'saison', 0)) || '',
    date(Number(lire(b, 'date', 0))),
    String(lire(b, 'texte', ''))
  ]);

  // 1.4 · les coachs : une ligne par période, et une pour un coach sans dates
  const coachs = miens('coach')
    .sort((a, b) => String(lire(a, 'nom', '')).localeCompare(String(lire(b, 'nom', ''))))
    .flatMap(c => {
      const ps = ordre(
          miens('periode').filter(p => lire(p, 'coach', '') === c.id),
          'debut'
        ),
        nom = String(lire(c, 'nom', '')),
        note = String(lire(c, 'noteCoach', ''));
      return ps.length
        ? ps.map(p => [
            nom,
            lib(T.coachs.cadres, lire(p, 'cadre', '')),
            date(Number(lire(p, 'debut', 0))),
            date(Number(lire(p, 'fin', 0))),
            /** @type {string[]} */ (lire(p, 'objectifs', [])).map(titreObj).filter(Boolean).join(' | '),
            note
          ])
        : [[nom, '', '', '', '', note]];
    });

  // 1.1 · l'athlète : batterie de tests, épisodes de blessure, suivi des exercices
  const tests = batterie(vivants.filter(e => e.type === 'test' && e.carnet === carnet)).map(t => [
    t.nom,
    lib(T.capacites.qualites, t.qualite),
    t.unite,
    t.sens === 'bas' ? 'moins = mieux' : 'plus = mieux',
    t.actif,
    t.amoi,
    t.essais,
    t.repos,
    t.protocole,
    t.prise || '',
    t.tenue || '',
    t.cotes,
    t.relatif
  ]);
  const episodes = ordre(miens('episode'), 'debut').map(e => [
    e.id,
    String(lire(e, 'titre', '')),
    lib(S.zones, lire(e, 'zone', '')),
    lib(S.cotes, lire(e, 'cote', '')),
    date(Number(lire(e, 'debut', 0))),
    date(Number(lire(e, 'fin', 0))),
    /** @type {Array<{date: number, sorte: string, texte: string}>} */ (lire(e, 'lignes', []))
      .map(l => `${date(l.date)} ${lib(T.sante.sortes, l.sorte)} : ${l.texte}`)
      .join(' | ')
  ]);
  const exercices = mesFiches(
    vivants.filter(e => e.type === 'fiche' && e.carnet === carnet),
    miens('seance')
  )
    .filter(f => f.amoi || f.changee || f.favori || f.etat !== 'decouvrir')
    .map(f => [
      f.nom,
      lib(T.biblio.etats, f.etat),
      f.favori,
      f.amoi,
      f.qualites.map(q => lib(T.capacites.qualites, q)).join(', '),
      f.dates.length,
      f.dates.join(' ')
    ]);

  // 1.3 · la compétition (une ligne par bloc ou voie) et le journal de vie
  const CO = T.competition;
  const competitions = ordre(miens('seance'), 'debut')
    .filter(estCompetition)
    .flatMap(s => {
      const f = formatDe(s),
        base = [
          s.id,
          date(Number(lire(s, 'debut', 0))),
          String(lire(s, 'titre', '')),
          String(lire(s, 'lieu', '')),
          String(lire(s, 'categorie', '')),
          CO.formats[f],
          Number(lire(s, 'rang', 0)) || '',
          Number(lire(s, 'sur', 0)) || ''
        ];
      const tours = toursDe(s).filter(tourRempli);
      const br = baremeDe(s),
        nomB = br.type === 'simple' ? '' : `${CO.baremes[br.type]} (${br.top} / ${br.zone} / -${br.essai})`;
      if (!tours.length) return [[...base, '', '', '', '', '', '', '', '', '', '', '', nomB]];
      return tours.flatMap(t => {
        const tete = [...base, CO.tours[t.cle], heure(t.debut), heure(t.fin)];
        if (f === 'autre' || !t.lignes.length) return [[...tete, '', '', '', '', '', '', t.texte ?? '', '', '']];
        return t.lignes.map((l, i) => {
          const c = compteLigne(l);
          return [
            ...tete,
            i + 1,
            l.cote ?? '',
            c.essais || '',
            c.zone || '',
            f === 'voie' ? (l.top ? 'oui' : '') : c.top || '',
            l.hauteur ?? '',
            '',
            f === 'bloc' && br.type !== 'simple' ? pointsLigne(l, br) : '',
            nomB
          ];
        });
      });
    });
  const nomLien = (/** @type {import('../noyau/memoire.js').Lien} */ l) =>
    l.type === 'objectif'
      ? titreObj(l.id)
      : l.type === 'qualite'
        ? lib(T.capacites.qualites, l.id)
        : (mesFiches(
            vivants.filter(e => e.type === 'fiche' && e.carnet === carnet),
            []
          ).find(x => x.id === l.id)?.nom ?? '');
  const journal = ordre(miens('entree'), 'date').map(e => [
    e.id,
    date(Number(lire(e, 'date', 0))),
    date(Number(lire(e, 'fin', 0))),
    lib(T.memoire.sortes, lire(e, 'sorte', '')),
    String(lire(e, 'titre', '')),
    String(lire(e, 'livreDe', '')),
    String(lire(e, 'avec', '')),
    String(lire(e, 'lieu', '')),
    String(lire(e, 'texte', '')),
    String(lire(e, 'garde', '')),
    liensDe(e).map(nomLien).filter(Boolean).join(' | '),
    Boolean(lire(e, 'etoile', false)),
    String(lire(e, 'photo', ''))
  ]);

  // 1.5 · le journal des recommandations et les suspensions
  const REPONSES = { appliquee: T.recos.appliquee, repoussee: T.recos.repoussee, vue: 'vue' };
  const recos = ordre(miens('reco'), 'date').map(e => [
    e.id,
    date(Number(lire(e, 'date', 0))),
    String(lire(e, 'titre', '')),
    String(lire(e, 'raison', '')),
    lib(REPONSES, lire(e, 'choix', '')),
    String(lire(e, 'code', '')),
    Boolean(lire(e, 'rouverte', false))
  ]);
  const doigts = ordre(miens('suspension'), 'heure').map(e => [
    e.id,
    date(Number(lire(e, 'heure', 0))),
    heure(Number(lire(e, 'heure', 0))),
    Number(lire(e, 'prise', 0)),
    Number(lire(e, 'duree', 0)),
    Number(lire(e, 'series', 0)),
    Number(lire(e, 'poids', 0)),
    secondes(e),
    String(lire(e, 'seance', ''))
  ]);

  return {
    'compétitions.csv': tableau(
      [
        'id',
        'date',
        'compétition',
        'lieu',
        'catégorie',
        'format',
        'classement',
        'participants',
        'tour',
        'début',
        'fin',
        'n°',
        'cote',
        'essais',
        "zone à l'essai",
        "top à l'essai",
        'hauteur',
        'texte',
        'points',
        'barème'
      ],
      competitions
    ),
    'journal.csv': tableau(
      [
        'id',
        'date',
        "jusqu'au",
        'sorte',
        'titre',
        'auteur',
        'avec',
        'lieu',
        'texte',
        "ce que j'en garde",
        'relié à',
        'moment fort',
        'photo'
      ],
      journal
    ),
    'tests.csv': tableau(
      [
        'test',
        'qualité',
        'unité',
        'sens',
        'dans les journées tests',
        'à moi',
        'essais',
        'repos (s)',
        'protocole',
        'prise (mm)',
        'durée (s)',
        'côté par côté',
        'rapporté au poids'
      ],
      tests
    ),
    'épisodes.csv': tableau(['id', 'titre', 'zone', 'côté', 'début', 'fin', 'suivi'], episodes),
    'exercices.csv': tableau(['exercice', 'suivi', 'favori', 'à moi', 'qualités', 'fois', 'jours'], exercices),
    'objectifs.csv': tableau(
      [
        'id',
        'titre',
        'sorte',
        'échéance',
        'horizon',
        'critères',
        'sert',
        'compté depuis',
        'atteint le',
        'abandonné',
        'auto-évaluation',
        'acquis',
        'note'
      ],
      objectifs
    ),
    'mesures.csv': tableau(['id', 'date', 'test', 'valeur', 'unité', 'journée tests', 'côté', 'poids ce jour-là (kg)'], mesures),
    'force.csv': tableau(['séance', 'date', 'exercice', 'séries', 'répétitions ou secondes', 'kilos en plus', 'côté'], forces),
    'bilans.csv': tableau(['id', 'horizon', 'saison', 'date', 'texte'], bilans),
    'cycles.csv': tableau(
      [
        'id',
        'nom',
        'source',
        'début',
        'semaines',
        'phases',
        'objectif',
        'fil rouge',
        'feux verts',
        'terminé le',
        'texte du coach',
        'bilan',
        'clarté (1-5)',
        'écoute (1-5)',
        'confiance (1-5)',
        'choix de fin'
      ],
      cycles
    ),
    'activités.csv': tableau(
      [
        'activité',
        'à moi',
        'distance',
        'dénivelé',
        'étapes',
        'un nombre à moi',
        'unité',
        'compte dans la charge',
        'masquée',
        'initiale',
        'ordre'
      ],
      [...mien.values()].map((a, i) => [
        a.nom,
        a.amoi,
        a.distance,
        a.denivele,
        a.etapes,
        a.nombre,
        a.unite,
        a.charge,
        a.masquee,
        a.initiale,
        i + 1
      ])
    ),
    'recommandations.csv': tableau(['id', 'date', 'proposition', 'constat', 'réponse', 'sorte', 'rouverte'], recos),
    'doigts.csv': tableau(['id', 'date', 'heure', 'prise (mm)', 'durée (s)', 'séries', 'poids (kg)', 'secondes en tout', 'séance'], doigts),
    'coachs.csv': tableau(['coach', 'cadre', 'du', 'au', 'objectifs fixés ensemble', 'ma note'], coachs),
    'séances prévues.csv': tableau(
      [
        'id',
        'jour',
        'activité',
        'titre',
        'source',
        'cycle',
        'semaine du cycle',
        'salle',
        'durée prévue (min)',
        'étapes',
        'consigne',
        'plan B',
        'état',
        'raison',
        'séance faite',
        'effort visé (1-10)'
      ],
      prevues
    ),
    'séances.csv': tableau(
      [
        'id',
        'date',
        'début',
        'fin',
        'durée (min)',
        'activité',
        'salle',
        'assurage',
        'passages',
        'réussis',
        'effort (1-10)',
        'distance (km)',
        "ce que j'ai appris",
        'pour la prochaine fois',
        'bilan fait',
        'séance prévue',
        'étapes faites',
        'falaise',
        'météo',
        'rocher',
        'avec',
        'confiance en tête (1-5)',
        'peau',
        'dénivelé (m)',
        'autre nombre',
        'sa valeur',
        'température (°C)',
        'humidité (%)'
      ],
      seances
    ),
    'passages.csv': tableau(
      [
        'id',
        'séance',
        'date',
        'heure',
        'discipline',
        'salle',
        'bloc',
        'couleur',
        'cote',
        'équivalence',
        'inclinaison',
        'résultat',
        'ressenti',
        'cause',
        'assurage',
        'falaise',
        'voie',
        'style',
        'point haut',
        'longueur',
        'en gros',
        'phrase',
        'angle du pan (°)',
        'nouveau bloc'
      ],
      lignesPassages
    ),
    'projets.csv': tableau(['bloc ou voie', 'nom', 'cote', 'lieu', 'projet', 'à essayer', 'ma méthode'], projets),
    'douleurs.csv': tableau(
      ['id', 'date', 'heure', 'zone', 'côté', 'intensité (0-10)', 'passée', 'séance', 'suite de', 'précision'],
      douleurs
    ),
    'jours.csv': tableau(
      [
        'id',
        'date',
        'nuit (1-5)',
        'heures de sommeil',
        'forme (1-5)',
        'forme',
        'FC au repos',
        'poids (kg)',
        'motivation (1-5)',
        'stress (1-5)',
        'règles'
      ],
      jours
    ),
    'salles.csv': tableau(['id', 'nom', 'disciplines', 'secteurs'], salles),
    'blocs.csv': tableau(
      ['id', 'salle', 'discipline', 'couleur', 'cote', 'équivalence', 'inclinaison', 'secteur', 'couloir', 'nom', 'monté le', 'démonté'],
      blocs
    ),
    'falaises.csv': tableau(
      ['id', 'nom', 'roche', 'orientation', 'approche (min)', 'corde (m)', 'secteurs', 'accès et interdictions', 'archivé'],
      sites
    ),
    'voies de falaise.csv': tableau(
      [
        'id',
        'site',
        'secteur',
        'discipline',
        'nom',
        'cote du topo',
        'équivalence',
        'longueur (m)',
        'dégaines',
        'inclinaison',
        'retirée',
        'longueurs (grande voie)'
      ],
      lignesTopo
    )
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

// « Montrer un bilan » (Gᴿ 1.3, Q263, Q383, toile J5) : ce que contient le fichier. Le PDF est lisible par qui le
// reçoit : c'est la seule exception à P4. Aucun DOM ; l'écriture du PDF est dans pdf.js.
//
// Règles :
// - rien de ce qui touche à la santé (SANTE de modele.js) n'entre si l'athlète ne l'allume pas ; les tests ont leur
//   propre interrupteur, allumé par défaut (J5) ;
// - le nom d'une autre personne n'y entre jamais : partenaires, personnes rencontrées, encadrants, coachs ; seul le
//   destinataire est écrit, si l'athlète le demande. Les textes libres sont écrits tels quels : l'écran le rappelle.

import { resumer, titreEntree, titreSeance } from '../mots/souvenirs.js';
import { phraseTour } from '../mots/tours.js';
import { duree, hm, resume } from '../noyau/calculs.js';
import { avancement, etatObjectif } from '../noyau/cap.js';
import { ecrire, valeurs } from '../noyau/capacites.js';
import { baremeDe, compteLigne, estCompetition, formatDe, tourRempli, toursDe } from '../noyau/competition.js';
import { date, dateCourte, JOUR, jourMoisAn, lundi, plusJours } from '../noyau/dates.js';
import { INCLINAISONS } from '../noyau/echelles.js';
import { lundiSuivant } from '../noyau/memoire.js';
import { estSupprime, lire } from '../noyau/modele.js';
import { etatFeu, finCycle } from '../noyau/plan.js';
import { T } from '../textes.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('./pdf.js').BlocPdf} BlocPdf */
/** @typedef {'seances'|'objectifs'|'tests'|'moments'|'douleurs'|'forme'|'notes'} Partie */

/**
 * @typedef {{prenom: string, pour: string, periode: string, de: number, a: number, parties: Set<Partie>}} Choix  a exclu
 * @typedef {import('../noyau/memoire.js').Donnees & {douleurs: Element[], episodes: Element[], jours: Element[], cycles: Element[],
 * prevues?: Element[], bilans: Element[],
 * reussites: import('../noyau/memoire.js').Reussite[], forts: import('../noyau/memoire.js').Moment[], contexte:
 * import('../noyau/cap.js').Contexte,
 *  phraseCritere: (c: import('../noyau/cap.js').Critere) => string}} Matiere
 */

export const PARTIES = /** @type {const} */ (['seances', 'objectifs', 'tests', 'moments', 'douleurs', 'forme', 'notes']);

/** Éteintes au départ, à chaque fois (Q263). */
export const PARTIES_SANTE = /** @type {const} */ (['douleurs', 'forme', 'notes']);

export const partiesParDefaut = () => new Set(PARTIES.filter(p => !(/** @type {readonly string[]} */ (PARTIES_SANTE).includes(p))));

const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));

const n = (/** @type {Element} */ e, /** @type {string} */ k) => Number(lire(e, k, 0));

const t = (/** @type {Element} */ e, /** @type {string} */ k) => String(lire(e, k, '')).trim();

const virgule = (/** @type {number} */ x) => String(Math.round(x * 10) / 10).replace('.', ',');

/**
 * Le document, bloc par bloc. @param {Matiere} x @param {Choix} o @param {Date} [quand]
 * @returns {import('./pdf.js').DocPdf}
 */
export function documentBilan(x, o, quand = new Date()) {
  const B = T.bilanPdf;
  const a = Math.min(o.a, quand.getTime());
  // 1.5 : une note du jour est rangée à midi ; elle compte dès le matin
  const dans = (/** @type {number} */ d) => d >= o.de && d < Math.min(o.a, plusJours(quand.getTime(), 1));
  const veut = (/** @type {Partie} */ p) => o.parties.has(p);
  /** @type {BlocPdf[]} */
  const out = [];
  const forts = x.forts.filter(
    m =>
      dans(m.t) &&
      (m.sorte !== 'test' || (veut('tests') && (veut('forme') || !/ %$/.test(m.titre)))) &&
      (m.sorte !== 'entree' || veut('notes'))
  );
  const r = resumer({ ...x, moments: forts }, o.de, o.a);
  const cote = (/** @type {{d: string, falaise: boolean, eq: string}} */ m) =>
    `${m.d === 'voie' ? T.seance.activites.voie : T.seance.activites.bloc}${m.falaise ? ` ${T.falaise.falaise.toLowerCase()}` : ''} ${m.eq}`;

  if (veut('seances')) {
    out.push({
      t: 'chiffres',
      chiffres: [
        [String(r.seances), B.chSeances(r.seances)],
        [hm(r.temps), B.chTemps],
        .../** @type {Array<[string, string]>} */ (r.meilleures.slice(0, 3).map(m => [m.eq, B.chMeilleure(cote({ ...m, eq: '' }).trim())]))
      ]
    });
    const l = vivants(x.seances)
      .filter(s => lire(s, 'fin', 0) && dans(n(s, 'debut')))
      .sort((p, q) => n(p, 'debut') - n(q, 'debut'));
    out.push({ t: 'titre', texte: B.parties.seances });
    if (!l.length) out.push({ t: 'petit', texte: B.rien });
    else
      out.push({
        t: 'table',
        entetes: B.colSeances,
        parts: [2.1, 4.2, 1.2, 1.8, 1.5, 1.1],
        lignes: l.map(s => {
          const ps = x.passages.filter(p => lire(p, 'seance', '') === s.id),
            z = resume(s, ps, x.trouver);
          return [
            dateCourte(n(s, 'debut')),
            estCompetition(s) ? `${T.seance.activites.competition} · ${titreSeance(s, x.trouver)}` : titreSeance(s, x.trouver),
            hm(duree(s)),
            z.passages ? `${z.ok} / ${z.passages}` : '',
            z.meilleure?.eq ?? '',
            n(s, 'effort') ? `${n(s, 'effort')} / 10` : ''
          ];
        })
      });
    /** @type {Map<string, {d: string, falaise: boolean, eq: string, r: number, nb: number}>} */
    const parCote = new Map();
    for (const k of x.reussites)
      if (dans(k.t)) {
        const c = `${k.d}|${k.falaise}|${k.eq}`;
        const y = parCote.get(c) ?? { ...k, nb: 0 };
        y.nb++;
        parCote.set(c, y);
      }
    if (parCote.size) {
      out.push({ t: 'sous', texte: B.parCote });
      for (const [d, f] of /** @type {Array<[string, boolean]>} */ ([
        ['bloc', false],
        ['voie', false],
        ['bloc', true],
        ['voie', true]
      ])) {
        const y = [...parCote.values()].filter(k => k.d === d && k.falaise === f).sort((p, q) => q.r - p.r);
        if (y.length)
          out.push({ t: 'texte', texte: `${cote({ d, falaise: f, eq: '' }).trim()} : ${y.map(k => `${k.eq} × ${k.nb}`).join(', ')}` });
      }
    }
    for (const s of l.filter(estCompetition)) {
      out.push({ t: 'sous', texte: `${T.seance.activites.competition} · ${titreSeance(s, x.trouver)}` });
      const f = formatDe(s),
        K = T.competition;
      out.push({
        t: 'texte',
        texte: [jourMoisAn(n(s, 'debut')), t(s, 'lieu'), t(s, 'categorie'), n(s, 'rang') ? K.rang(n(s, 'rang'), n(s, 'sur')) : '']
          .filter(Boolean)
          .join(' · ')
      });
      const lignes = toursDe(s)
        .filter(tourRempli)
        .map(u => [
          K.tours[u.cle],
          phraseTour(u, f, baremeDe(s)),
          f === 'bloc'
            ? u.lignes
                .map((k, i) => {
                  const c = compteLigne(k);
                  return c.essais ? K.ligneBloc(i + 1, c.essais, c.zone, c.top) : '';
                })
                .filter(Boolean)
                .join(' ; ')
            : ''
        ])
        .filter(u => u[1]);
      if (lignes.length) out.push({ t: 'liste', lignes: lignes.map(u => `${u[0]} : ${u[1]}${u[2] ? ` (${u[2]})` : ''}`) });
    }
  }

  if (veut('objectifs')) {
    out.push({ t: 'titre', texte: B.parties.objectifs });
    const objs = vivants(x.objectifs).filter(k => {
      const fait = n(k, 'atteintLe'),
        ech = n(k, 'echeance');
      return !lire(k, 'abandonne', false) && n(k, 'debut') < o.a && (!fait || fait >= o.de) && (!ech || ech >= o.de);
    });
    for (const k of objs) {
      const e = etatObjectif(k, x.contexte),
        av = avancement(k, x.contexte);
      out.push({ t: 'sous', texte: t(k, 'titre') });
      out.push({
        t: 'texte',
        texte: [
          n(k, 'atteintLe') ? T.cap.atteintLe(jourMoisAn(n(k, 'atteintLe'))) : T.cap.etats[e],
          n(k, 'echeance') ? B.echeance(jourMoisAn(n(k, 'echeance'))) : T.cap.sansDate
        ].join(' · ')
      });
      // un critère de test dit une valeur mesurée : il suit l'interrupteur des tests
      const cr = av.criteres.filter(c => c.critere.type !== 'test' || (veut('tests') && (veut('forme') || c.critere.unite !== '%')));
      if (cr.length)
        out.push({
          t: 'liste',
          lignes: cr.map(
            c => `${x.phraseCritere(c.critere)} : ${c.atteint ? B.atteint : c.compte && c.compte !== '—' ? c.compte : B.pasEncore}`
          )
        });
    }
    const cycles = vivants(x.cycles).filter(c => n(c, 'debut') < o.a && finCycle(c) > o.de);
    for (const c of cycles) {
      /** @type {import('../noyau/plan.js').Feu[]} */
      const feux = lire(c, 'feux', []);
      out.push({ t: 'sous', texte: B.cycle(t(c, 'nom') || `${T.cycle.sansNom} ${jourMoisAn(n(c, 'debut'))}`) });
      out.push({ t: 'texte', texte: `${jourMoisAn(n(c, 'debut'))} - ${jourMoisAn(finCycle(c) - JOUR)}` });
      // 1.6 : un feu « douleur » suit la règle de la santé, un feu « test » celle des tests
      const montres = feux.filter(
        f => (f.type !== 'douleur' || veut('douleurs')) && (f.type !== 'test' || (veut('tests') && (veut('forme') || f.unite !== '%')))
      );
      const cy = {
        debut: n(c, 'debut'),
        fin: finCycle(c),
        prevues: vivants(x.prevues ?? []).filter(p => t(p, 'cycle') === c.id),
        seances: x.seances,
        douleurs: x.douleurs,
        mesures: x.mesures
      };
      if (montres.length)
        out.push({
          t: 'liste',
          lignes: montres.map(f => {
            const e = etatFeu(f, x.contexte.passages, x.trouver, Math.min(a, finCycle(c)), cy);
            const quoi = T.feuEcrit(
              f,
              e.texte,
              f.type === 'cote' && f.inclinaison ? INCLINAISONS[/** @type {'dalle'} */ (f.inclinaison)]?.nom.toLowerCase() : ''
            );
            return `${quoi} : ${e.atteint ? B.atteint : e.compte && e.compte !== '✓' ? e.compte : B.pasEncore}`;
          })
        });
    }
    if (!objs.length && !cycles.length) out.push({ t: 'petit', texte: B.rien });
  }

  if (veut('tests')) {
    // 1.9 (PR3) : rapportée au poids, une valeur dit le poids ; elle n'entre en % que si la forme (poids, sommeil) est allumée
    const kilos = !veut('forme'),
      noms = new Set(x.tests.filter(k => k.relatif).map(k => k.nom)),
      lues = kilos
        ? x.mesures.map(m =>
            noms.has(t(m, 'test')) && m.champs.brut
              ? { ...m, champs: { ...m.champs, valeur: m.champs.brut, g: undefined, d: undefined } }
              : m
          )
        : x.mesures;
    const l = x.tests
      .map(k => (kilos && k.relatif ? { ...k, unite: k.uniteSaisie } : k))
      .map(k => ({ k, vs: valeurs(k.nom, /** @type {Element[]} */ (lues)).filter(v => dans(v.date)) }))
      .filter(k => k.vs.length);
    out.push({ t: 'titre', texte: B.parties.tests });
    out.push(
      l.length
        ? {
            t: 'table',
            entetes: B.colTests,
            parts: [3, 2, 7],
            lignes: l.map(({ k, vs }) => [
              k.nom,
              T.capacites.qualites[k.qualite],
              vs.map(v => `${ecrire(v.v, k.unite)} (${date(v.date, { day: 'numeric', month: 'short' })})`).join(', ')
            ])
          }
        : { t: 'petit', texte: B.rien }
    );
  }

  if (veut('moments')) {
    out.push({ t: 'titre', texte: B.parties.moments });
    out.push(
      forts.length
        ? { t: 'liste', lignes: [...forts].reverse().map(m => `${jourMoisAn(m.t)} · ${m.titre}`) }
        : { t: 'petit', texte: B.rien }
    );
  }

  if (veut('douleurs')) {
    out.push({ t: 'titre', texte: B.parties.douleurs });
    const zone = (/** @type {Element} */ d) =>
      [
        T.zones.precis(T.seance.zones[/** @type {'dos'} */ (t(d, 'zone'))] ?? t(d, 'zone'), t(d, 'zone'), t(d, 'detail')),
        T.seance.cotes[/** @type {'gauche'} */ (t(d, 'cote'))]?.toLowerCase() ?? ''
      ]
        .filter(Boolean)
        .join(' ');
    const ds = vivants(x.douleurs)
      .filter(d => dans(n(d, 'heure')))
      .sort((p, q) => n(p, 'heure') - n(q, 'heure'));
    if (ds.length)
      out.push({
        t: 'table',
        entetes: B.colDouleurs,
        parts: [2, 4, 2],
        lignes: ds.map(d => [
          dateCourte(n(d, 'heure')),
          zone(d),
          lire(d, 'passee', false) ? B.passee(n(d, 'intensite')) : `${n(d, 'intensite')} / 10`
        ])
      });
    const eps = vivants(x.episodes).filter(e => n(e, 'debut') < o.a && (!n(e, 'fin') || n(e, 'fin') >= o.de));
    for (const e of eps) {
      out.push({ t: 'sous', texte: `${T.sante.episode} · ${t(e, 'titre') || zone(e)}` });
      out.push({
        t: 'texte',
        texte: [zone(e), B.debut(jourMoisAn(n(e, 'debut'))), n(e, 'fin') ? B.fin(jourMoisAn(n(e, 'fin'))) : T.sante.enCoursMot].join(' · ')
      });
      const ls = /** @type {Array<{date: number, sorte: 'avis', texte: string}>} */ (lire(e, 'lignes', [])).filter(k => k.date < o.a);
      if (ls.length)
        out.push({
          t: 'liste',
          lignes: ls.map(k => `${jourMoisAn(k.date)} · ${T.sante.sortes[k.sorte] ?? ''}${k.texte ? ` : ${k.texte}` : ''}`)
        });
    }
    if (!ds.length && !eps.length) out.push({ t: 'petit', texte: B.rien });
  }

  if (veut('forme')) {
    out.push({ t: 'titre', texte: B.parties.forme });
    const js = vivants(x.jours)
      .map(j => ({ j, d: new Date(`${lire(j, 'date', '')}T12:00`).getTime() }))
      .filter(k => dans(k.d) && (n(k.j, 'forme') || n(k.j, 'nuit')));
    const moy = (/** @type {number[]} */ l) => (l.length ? virgule(l.reduce((p, q) => p + q, 0) / l.length) : '');
    /** @type {string[][]} */
    const lignes = [];
    for (let l = lundi(o.de); l < a; l = lundiSuivant(l)) {
      const s = js.filter(k => k.d >= l && k.d < lundiSuivant(l)).map(k => k.j);
      if (s.length)
        lignes.push([jourMoisAn(l), ...['forme', 'nuit', 'heures'].map(k => moy(s.map(j => n(j, k)).filter(Boolean))), String(s.length)]);
    }
    out.push(lignes.length ? { t: 'table', entetes: B.colForme, parts: [3, 2, 2, 2, 2], lignes } : { t: 'petit', texte: B.rien });
  }

  if (veut('notes')) {
    out.push({ t: 'titre', texte: B.parties.notes });
    /** @type {Array<{d: number, titre: string, textes: string[]}>} */
    const l = [];
    for (const s of vivants(x.seances))
      if (dans(n(s, 'debut')) && (t(s, 'appris') || t(s, 'prochaineFois')))
        l.push({
          d: n(s, 'debut'),
          titre: titreSeance(s, x.trouver),
          textes: [t(s, 'appris'), t(s, 'prochaineFois') ? B.prochaine(t(s, 'prochaineFois')) : '']
        });
    for (const e of vivants(x.entrees))
      if (dans(n(e, 'date')))
        l.push({ d: n(e, 'date'), titre: titreEntree(e), textes: [t(e, 'texte'), t(e, 'garde') ? B.garde(t(e, 'garde')) : ''] });
    for (const b of vivants(x.bilans))
      if (dans(n(b, 'date')) && t(b, 'texte'))
        l.push({ d: n(b, 'date'), titre: T.cap.ecrireBilan(n(b, 'saison')), textes: [t(b, 'texte')] });
    for (const c of vivants(x.cycles))
      if (t(c, 'bilan') && finCycle(c) > o.de && finCycle(c) <= o.a)
        l.push({ d: finCycle(c), titre: B.bilanCycle(t(c, 'nom')), textes: [t(c, 'bilan')] });
    for (const k of l.sort((p, q) => p.d - q.d)) {
      out.push({ t: 'sous', texte: `${jourMoisAn(k.d)} · ${k.titre}` });
      for (const y of k.textes.filter(Boolean)) out.push({ t: 'texte', texte: y });
    }
    if (!l.length) out.push({ t: 'petit', texte: B.rien });
  }

  return {
    titre: o.prenom ? B.titreDe(o.prenom) : B.titre,
    sous: [o.periode, [o.pour ? B.pour(o.pour) : '', B.prepare(jourMoisAn(quand.getTime()))].filter(Boolean).join(' · ')],
    pied: B.pied(o.prenom),
    blocs: out,
    quand
  };
}

// Séance passée (8/12/2026, reprise dans Gᴿ) : relire et modifier tout, sans
// limite ; « + Séance passée » (seule la date compte) ; passage oublié.
// Le fil du Carnet (carnet.js) ouvre ces écrans.

import { lignePhrase } from './projet.js';
import { carteForce } from './charges.js';
import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { avecSeance } from '../noyau/retirer.js';
import { hm, resume, JOUR } from '../noyau/calculs.js';
import { choixAssurage, passagesDe, panneauDouleur } from './seance.js';
import { assurageDe, ecranBilan } from './bilan.js';
import { carteResultats } from './tests.js';
import { zoneCote } from './monjour.js';
import { lettreAct, activiteDe, activitesProposees, affiche, choixActivite, classeAct, nomAct } from './plancommun.js';
import { carteDoigts } from './doigts.js';
import { detailsSeance } from '../noyau/activites.js';
import { ficheCompetition } from './competition.js';
import { resultatsPour } from './passage.js';
import { cartePrevuFait } from './programmeseance.js';
import { panneauEnGros } from './engros.js';
import { lignesDe } from '../noyau/engros.js';
import { COMMUNE, priseConfondue } from '../noyau/echelles.js';
import { nomDuBloc, tuile, court, couleurDe } from './tuile.js';
import { choisirLigne, ligneEssai, mesSites, panneauEssai, phrasesJournee } from './falaise.js';
import { disciplinesDe, echelleDe, blocsDe } from './salles.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

const J = T.journal;

/** @param {number} t @param {Intl.DateTimeFormatOptions} o */
const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);

/**
 * Séance passée : relire et modifier.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {{ajout?: boolean}} [o]
 */
export function seancePassee(racine, id, retour, o = {}) {
  const s = coffre.trouver(id);
  if (!s) { retour(); return; }
  if (String(lire(s, 'activite', '')) === 'competition') { ficheCompetition(racine, id, retour); return; }   // 1.3
  const ici = () => seancePassee(racine, id, retour);
  const falaise = Boolean(lire(s, 'falaise', false));
  // 1.2 : « à vue » et « premier essai » regardent toutes les années
  if (falaise && !coffre.estToutOuvert()) coffre.toutOuvrir().then(() => { if (document.querySelector(`[data-ecran="seance:${id}"]`)) ici(); });
  const act = String(lire(s, 'activite', 'bloc'));
  const salle = coffre.trouver(String(lire(s, 'salle', '')));
  const ps = passagesDe(id);
  const douleurs = coffre.liste('douleur').filter(d => lire(d, 'seance') === id);
  const r = resume(s, ps, coffre.trouver);
  const gros = lignesDe(ps, [...COMMUNE[act === 'voie' ? 'voie' : 'bloc']]);
  const heure = (/** @type {number} */ t) => new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });

  /** @param {Element} p */
  const modifierPassage = (p) => panneau(J.passage, fermer => [
    h('div.rangee', { style: 'flex-wrap:nowrap' },
      ...resultatsPour(act).map(([k, sym, lib]) =>
        h('button.btn.resultat', { class: k === 'ok' ? 'ok' : k === 'echec' ? 'echec' : '', 'aria-label': lib, 'aria-pressed': String(lire(p, 'resultat') === k), on: { click: async () => { await changer(p, { resultat: k }); fermer(); ici(); } } }, sym))),
    act === 'voie' && !falaise && choixAssurage(String(lire(p, 'assurage', '')), async k => { await changer(p, { assurage: k }); fermer(); ici(); }),
    h('div.lignes', lignePhrase(p, () => { fermer(); ici(); })),
    h('button.btn.danger.moyen', { on: { click: async () => { const r = await supprimer([p]); fermer(); ici(); message(J.passageSupprime, { annuler: async () => { await r(); ici(); } }); } } }, J.supprimerPassage)
  ]);

  const passageOublie = () => {
    if (!salle) return;
    if (falaise) { choisirLigne(salle.id, act === 'bloc' ? 'bloc' : 'voie', l => panneauEssai(l, { seance: s }, ici)); return; }
    const d = /** @type {any} */ (act);
    const ech = echelleDe(salle, d);
    const blocs = blocsDe(salle.id).filter(b => lire(b, 'discipline', 'bloc') === act && !lire(b, 'archive', false));
    panneau(J.passageOublie, fermer => [h('div.grille', ...blocs.map(b => tuile(b, ech, { onclick: () => { fermer(); resultat(b); } })))]);
  };
  /** @param {Element} b */
  const resultat = (b) => panneau(nomDuBloc(b), fermer => [h('div.rangee', { style: 'flex-wrap:nowrap' },
    ...resultatsPour(act).map(([k, sym, lib]) =>
      h('button.btn.resultat', { class: k === 'ok' ? 'ok' : k === 'echec' ? 'echec' : '', 'aria-label': lib, on: { click: async () => {
        const quand = Number(lire(s, 'fin', 0)) || Number(lire(s, 'debut', 0));
        await ajouter('passage', { seance: id, bloc: b.id, resultat: k, heure: quand, discipline: act, salle: salle?.id ?? '', ...(act === 'voie' ? { assurage: String(lire(s, 'assurage', '')) || assurageDe(salle?.id ?? '', false, id) } : {}) });
        fermer(); ici();
      } } }, sym)))]);

  const options = () => panneau(J.options, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); ecranBilan(racine, id, ici); } } }, h('span.lib', J.modifierSeance, h('span.petit', J.modifierSeanceAide)), h('span.val', '›')),
    h('button.ligne', { role: 'switch', 'aria-checked': String(Boolean(lire(s, 'etoile', false))), on: { click: async () => { await changer(s, { etoile: !lire(s, 'etoile', false) }); fermer(); ici(); } } }, h('span.lib', J.momentFort, h('span.petit', J.momentFortAide)), h('span.val', lire(s, 'etoile', false) ? '★' : '☆')),
    h('button.ligne', { on: { click: () => { fermer(); panneau(J.supprimerSeance, f2 => [
      h('p', { style: 'margin:0' }, J.supprimerSeanceAide),
      h('button.btn.danger', { on: { click: async () => { const r = await supprimer(avecSeance(s, ps, douleurs, coffre.liste('mesure'), coffre.liste('suspension'))); f2(); retour(); message(J.seanceSupprimee, { annuler: async () => { await r(); retour(); } }); } } }, J.supprimerOui)]); } } },
      h('span.lib', { style: 'color:var(--echec-texte)' }, J.supprimerSeance)))]);

  const grimpe = act === 'bloc' || act === 'voie';
  const chiffre = (/** @type {string} */ v, /** @type {string} */ l) => h('span.chiffre-bref', h('b', v), h('span.petit', l));
  afficher(racine, h('section.ecran', { 'data-ecran': `seance:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', J.seance), h('button.icone', { 'aria-label': J.options, on: { click: options } }, '⋯')),
    h('div.contenu',
      // Q61 : en-tête à la couleur de l'activité
      h('section.entete-act', { class: classeAct(act) },
        h('span.ligne-titre', lettreAct(act), h('b.lib', `${nomAct(act)}${falaise ? ` · ${T.falaise.falaise.toLowerCase()}` : ''}`),
          h('span.petit', [date(Number(lire(s, 'debut', 0)), { weekday: 'short', day: 'numeric', month: 'short' }), `${heure(Number(lire(s, 'debut', 0)))} – ${heure(Number(lire(s, 'fin', 0)))}`, salle ? String(lire(salle, 'nom', '')) : ''].filter(Boolean).join(' · '))),
        h('span.petit', [hm(r.duree), ...detailsSeance(s, activiteDe(act)), lire(s, 'effort', 0) ? J.effortSur10(Number(lire(s, 'effort', 0))) : '', lire(s, 'etoile', false) ? `★ ${J.momentFort}` : ''].filter(Boolean).join(' · '))),
      act === 'tests' && carteResultats(id),
      // En bref
      (act === 'maison' || coffre.liste('suspension').some(e => lire(e, 'seance', '') === id)) && carteDoigts(racine, s, ici, affiche('doigts')),
      grimpe && h('section.carte', h('h2', J.enBref),
        h('div.chiffres-bref',
          chiffre(`${r.ok}/${r.passages}`, T.bilan.reussisEssayes),
          chiffre(r.meilleure?.eq ?? '—', falaise && act === 'voie' ? T.falaise.meilleure : J.coteMax))),
      cartePrevuFait(s),
      carteForce(s, ici),
      falaise && phrasesJournee(s).length > 0 && h('section.carte', { style: 'gap:4px' }, h('h2', T.falaise.journee), ...phrasesJournee(s).map(x => h('span', { style: 'font-size:calc(15px*var(--t))' }, x))),
      // Q62 : « + » à droite du titre
      grimpe && h('section.carte.liste-essais',
        h('div.ligne-titre-carte', h('b', J.passages), h('button.btn.ajout.petit-btn', { 'data-nom': 'en-gros', on: { click: () => panneauEnGros(s, ici) } }, T.enGros.titre), salle && h('button.btn.ajout.petit-btn', { 'aria-label': J.plusPassage, on: { click: passageOublie } }, '+')),
        ...(ps.some(p => !lire(p, 'enGros', false)) ? [...ps].filter(p => !lire(p, 'enGros', false)).reverse().map(p => {  // Q31 : le plus récent en haut
          const b = coffre.trouver(String(lire(p, 'bloc', '')));
          if (b?.type === 'ligne') return ligneEssai(p, b, nomDuBloc(b), () => panneauEssai(b, { passage: p }, ici));
          const c = couleurDe(b);
          const res = String(lire(p, 'resultat', ''));
          return h('button.ligne', { on: { click: () => modifierPassage(p) } },
            h('span.mini', { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` }, court(String(b ? lire(b, 'niveau', '') : lire(p, 'cote', '')))),
            h('span', { style: 'flex:1;font-weight:600' }, b ? nomDuBloc(b) : T.seance.sansBloc(String(lire(p, 'cote', '')))),
            h('span.petit', heure(Number(lire(p, 'heure', 0)))),
            h('span.marque-ligne', { class: res === 'ok' ? 'ok' : res === 'echec' ? 'echec' : 'sec' }, res === 'ok' ? '✓' : res === 'sec' ? 's' : '✗'));
        }) : gros.length ? [] : [h('span.petit', J.aucunPassage)]),
        gros.length > 0 && h('button.ligne', { 'data-nom': 'resume-gros', on: { click: () => panneauEnGros(s, ici) } }, h('span.lib', T.enGros.titre, h('span.petit', gros.map(l => `${l.cote} : ${l.ok}/${l.essais}`).join(' · '))), h('span.val', '›'))),
      h('section.carte', { style: 'gap:4px' },
        h('div.ligne-titre-carte', h('b', douleurs.length ? T.seance.douleur : J.aucuneDouleur), h('button.btn.ajout.petit-btn', { 'aria-label': J.plusDouleur, on: { click: () => panneauDouleur(id, ici, Number(lire(s, 'fin', 0)) || Number(lire(s, 'debut', 0))) } }, '+')),
        ...douleurs.map(d => h('span', { style: 'font-size:calc(15px*var(--t))' }, `${zoneCote(d)} : ${lire(d, 'intensite', 0)}/10`))),
      h('button.carte-lien', { on: { click: () => ecranBilan(racine, id, ici) } },
        h('span.corps', { style: 'gap:4px' }, h('b', J.bilan),
          lire(s, 'prochaineFois', '') && h('span', { style: 'font-size:calc(15px*var(--t))' }, h('span.petit', J.prochaine), String(lire(s, 'prochaineFois', ''))),
          lire(s, 'appris', '') && h('span', { style: 'font-size:calc(15px*var(--t))' }, h('span.petit', J.appris), String(lire(s, 'appris', ''))),
          !lire(s, 'bilanFait', false) && h('span.petit', { style: 'font-weight:700;color:var(--action-texte)' }, J.aCompleter)),
        h('span.fleche', '›')))));
  if (o.ajout) passageOublie();
}

/**
 * « + Séance passée » : seule la date compte.
 * @param {HTMLElement} racine
 * @param {() => void} retour
 */
export function nouvelleSeancePassee(racine, retour) {
  const hier = new Date(Date.now() - JOUR);
  const iso = (/** @type {Date} */ d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const visibles = activitesProposees().map(a => a.cle);
  const etat2 = { activite: visibles.includes('bloc') ? 'bloc' : visibles[0] ?? 'bloc', salle: coffre.liste('salle')[0]?.id ?? '', assurage: '' };
  const champDate = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(hier), max: iso(new Date()) }));
  const champHeure = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: '18:00' }));
  const champDuree = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'number', inputmode: 'numeric', min: 0, max: 600, placeholder: J.dureeExemple }));
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  // 1.7.2 (AC20) : comment la voie était assurée, sinon elle ne compte pas « en tête »
  const dehors = () => coffre.trouver(etat2.salle)?.type === 'site', assurage = () => etat2.assurage || assurageDe(etat2.salle, dehors(), '');
  const sansDuree = h('p.petit', { style: 'margin:0', 'data-nom': 'sans-duree' }, J.sansDuree);
  champDuree.addEventListener('input', () => { sansDuree.hidden = Number(champDuree.value) > 0; });   // 1.7.2 (AC19)
  const dessiner = () => {
    const sallesOk = [...coffre.liste('salle').filter(x => disciplinesDe(x).includes(/** @type {any} */ (etat2.activite))), ...mesSites()];
    if (!sallesOk.some(x => x.id === etat2.salle)) etat2.salle = sallesOk[0]?.id ?? '';
    const grimpe = etat2.activite === 'bloc' || etat2.activite === 'voie';
    zone.replaceChildren(...[
      choixActivite(etat2.activite, a => { etat2.activite = a; dessiner(); }, T.seance.activite),
      grimpe && sallesOk.length > 0 && h('label.champ', T.falaise.lieu, h('select.choix-liste', { on: { change: (/** @type {Event} */ e) => { etat2.salle = /** @type {HTMLSelectElement} */ (e.target).value; etat2.assurage = ''; dessiner(); } } },
        ...sallesOk.map(x => h('option', { value: x.id, selected: x.id === etat2.salle }, `${lire(x, 'nom', '')}${x.type === 'site' ? ` (${T.falaise.falaise.toLowerCase()})` : ''}`)))),
      etat2.activite === 'voie' && choixAssurage(assurage(), k => { etat2.assurage = k; dessiner(); }, dehors())
    ].filter(x => x instanceof Node));
  };
  dessiner();
  const creer = async () => {
    if (!champDate.value) { err.textContent = J.dateManque; champDate.focus(); return; }
    const [a, m, j] = champDate.value.split('-').map(Number);
    const [hh, mm] = (champHeure.value || '18:00').split(':').map(Number);
    const debut = new Date(a, m - 1, j, hh, mm).getTime();
    const min = Math.max(0, Number(champDuree.value) || 0);
    const grimpe = etat2.activite === 'bloc' || etat2.activite === 'voie';
    const s = await ajouter('seance', { activite: etat2.activite, salle: grimpe ? etat2.salle : '', ...(grimpe && coffre.trouver(etat2.salle)?.type === 'site' ? { falaise: true } : {}), debut, fin: debut + min * 60_000, pauses: [], ...(etat2.activite === 'voie' ? { assurage: assurage() } : {}), bilanFait: false, ajoutee: true });
    // 1.5.1 (N7) : une séance de grimpe s'ouvre sur son bilan, « En gros » prêt ; bloc par bloc reste à un toucher
    if (grimpe) ecranBilan(racine, s.id, () => seancePassee(racine, s.id, retour), etat2.salle ? { unParUn: () => seancePassee(racine, s.id, retour, { ajout: true }) } : {});
    else seancePassee(racine, s.id, retour);
  };
  afficher(racine, h('section.ecran',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', J.seancePassee)),
    h('div.contenu',
      h('p.aide', J.seancePasseeAide),
      h('label.champ', J.date, champDate), err,
      zone,
      h('div.rangee', h('label.champ', { style: 'flex:1' }, J.heureDebut, champHeure), h('label.champ', { style: 'flex:1' }, J.dureeMin, champDuree)), sansDuree,
      h('p.petit', J.ensuite)),
    h('div.bas', h('button.btn.principal', { on: { click: creer } }, J.creerEtNoter))));
}

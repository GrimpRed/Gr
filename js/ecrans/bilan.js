// Bilan de séance (8/12/2026, repris dans Gᴿ) : résumé calculé, effort 1 à 10 en
// jauge vert → rouge (A'), demandé en tête (K3) ; la forme vient de Mon jour
// (5 niveaux, D3 modifiée du 20/12) et se change d'un toucher ; compléter les
// passages, projets à retenter, ce que j'ai appris (santé), pour la prochaine fois,
// ce que l'activité note en plus (1.4.1 : distance, dénivelé, un nombre à soi), changer l'activité. Tout est facultatif.

import { nomPrecis } from './zones.js';
import { carteProposition } from './projet.js';
import { carteForce } from './charges.js';
import { h, afficher, picto, PICTOS, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, ensemble, monCarnet, seanceEnCours } from '../session.js';
import { lire } from '../noyau/modele.js';
import { priseConfondue } from '../noyau/echelles.js';
import { SEANCE_MAX_MS, deplacerSeance, finDe, hm, peutReprendre, premiereReussite, resume } from '../noyau/calculs.js';
import { jourDe, cleDuJour, panneauForme } from './monjour.js';
import { passagesDe, ecranSeance, panneauDouleur } from './seance.js';
import { nomDuBloc, court, couleurDe } from './tuile.js';
import { carteJournee, carteStyles, journeeDe } from './falaise.js';
import { bilanLigne, numeroDe } from '../noyau/falaise.js';
import { plusJours } from '../noyau/plan.js';
import { depuisIso, iso } from './prevue.js';
import { changeable, estGrimpe } from '../noyau/activites.js';
import { activiteDe, activitesProposees, classeAct, lettreAct, mesSeances, nomAct } from './plancommun.js';
import { disciplinesDe } from './salles.js';
import { carteEnGros, compteur } from './engros.js';
import { carteResultats } from './tests.js';
import { carteResultatsComp, ligneClassement, nomCompetition } from './competition.js';
import { arreterComptes, avancementDe, cartePrevuFait } from './programmeseance.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

const B = T.bilan;
/** 1.5 (Q439) : l'assurage de la dernière séance de voie dans ce lieu, sinon celui d'habitude. @param {string} lieu @param {boolean} dehors @param {string} sauf la séance qu'on change */
export function assurageDe(lieu, dehors, sauf) {
  const d = lieu ? mesSeances().filter(s => s.id !== sauf && String(lire(s, 'activite', '')) === 'voie' && lire(s, 'salle', '') === lieu && lire(s, 'assurage', '')).sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))[0] : undefined, x = d ? String(lire(d, 'assurage', '')) : '';
  return x && !(dehors && x === 'auto') ? x : dehors ? 'tete' : 'moulinette';
}
export const EFFORT = ['#218529', '#2F8521', '#448321', '#577E20', '#6A7C1F', '#7A781F', '#8D7223', '#A16828', '#A34E29', '#A33329'];

/** @param {number} t */
const heure = (t) => new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });

/**
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {{unParUn?: () => void}} [o] une séance passée peut aussi se noter bloc par bloc
 */
export function ecranBilan(racine, id, retour, o = {}) {
  const seance = coffre.trouver(id);
  if (!seance) { retour(); return; }
  const act = String(lire(seance, 'activite', 'bloc'));
  const comp = act === 'competition';   // 1.3
  const ps = passagesDe(id);
  const r = resume(seance, ps, coffre.trouver);
  const salle = coffre.trouver(String(lire(seance, 'salle', '')));
  /** @type {{effort: number, appris: string, prochaineFois: string, distance: string, denivele: string, nombre: string, causes: Record<string, string>, ressentis: Record<string, string>, projets: Record<string, boolean>}} */
  const etat = {
    effort: Number(lire(seance, 'effort', 0)),
    appris: String(lire(seance, 'appris', '')), prochaineFois: String(lire(seance, 'prochaineFois', '')), distance: String(lire(seance, 'distance', '')), denivele: String(lire(seance, 'denivele', '')), nombre: String(lire(seance, 'nombre', '')),
    causes: {}, ressentis: {}, projets: {}
  };
  // 1.7.1 (AC3) : ce qui était choisi ou écrit et pas encore enregistré (app reverrouillée, fermée) revient
  const garde = coffre.brouillonBilan(id);
  // 1.2 : la journée de falaise (Q358) et les « à vue ou flash » restés sans réponse (Q353)
  const falaise = Boolean(lire(seance, 'falaise', false));
  const journee = journeeDe(seance);
  /** @type {Record<string, string>} */
  const styles = {};
  // 1.5.1 (N7) : compter par cote, ce qui n'a pas été noté bloc par bloc
  const grimpe = act === 'bloc' || act === 'voie', gros = grimpe ? compteur(seance, garde?.gros) : null;
  const mesProjets = coffre.liste('projet').filter(p => p.carnet === monCarnet());

  if (garde) { Object.assign(etat, garde.etat); Object.assign(styles, garde.styles); if (falaise) Object.assign(journee, garde.journee); }

  // effort : jauge A'
  const jauge = h('div.boites', { role: 'radiogroup', 'aria-label': B.effort, style: 'grid-template-columns:repeat(10,1fr);gap:4px' });
  const dessinerJauge = () => jauge.replaceChildren(...EFFORT.map((c, i) => {
    const n = i + 1, plein = n <= etat.effort;
    return h('button.boite.effort', { role: 'radio', 'aria-checked': String(n === etat.effort), 'aria-label': B.effortN(n),
      style: plein ? `background:${c};border-color:${c};color:#fff` : '', class: n === etat.effort ? 'choisi' : '',
      on: { click: () => { etat.effort = n; dessinerJauge(); } } }, String(n));
  }));
  dessinerJauge();

  // forme : celle de Mon jour, le jour de la séance ; un toucher la change
  const jour = jourDe(cleDuJour(Number(lire(seance, 'debut', Date.now()))));
  const forme = jour ? Number(lire(jour, 'forme', 0)) : 0;

  // compléter les passages
  // Q31 : le plus récent en haut
  const aPreciser = [...ps].reverse().filter(p => !lire(p, 'enGros', false)).filter(p => (lire(p, 'resultat') === 'echec' && !lire(p, 'cause', '')) || (lire(p, 'resultat') === 'ok' && !lire(p, 'ressenti', '')));
  /** Q154 : « flash », « à vue » ou « après travail » sur la première réussite d'un bloc. @param {Element} p */
  const styleDe = (p) => {
    const b = String(lire(p, 'bloc', ''));
    if (!b || lire(p, 'resultat') !== 'ok') return '';
    const li = coffre.trouver(b);
    if (li?.type === 'ligne') {
      const bl = bilanLigne(li, coffre.liste('passage').filter(x => lire(x, 'bloc') === b && x.carnet === p.carnet));
      if (numeroDe(p)) return '';   // 1.5 : une grande voie se lit longueur par longueur
      return bl.style && bl.quand === Number(lire(p, 'heure', 0)) ? T.falaise.etats[bl.style].replace('✓', '').trim() : '';
    }
    const pr = premiereReussite(coffre.liste('passage').filter(x => lire(x, 'bloc') === b && x.carnet === p.carnet));
    return pr && pr.heure === Number(lire(p, 'heure', 0)) ? T.seance.styles[pr.style] : '';
  };
  const premieres = ps.filter(p => styleDe(p));
  /** @param {Element} p */
  const lignePassage = (p) => {
    const ok = lire(p, 'resultat') === 'ok';
    const b = coffre.trouver(String(lire(p, 'bloc', '')));
    const c = couleurDe(b);
    const choix = ok ? T.seance.ressentis : B.causes;
    const cible = ok ? etat.ressentis : etat.causes;
    const groupe = h('div.rangee', { role: 'group', 'aria-label': ok ? B.aisance : B.cause, style: 'gap:6px' });
    groupe.append(...Object.entries(choix).map(([k, lib]) => h('button.boite', { 'aria-pressed': String(cible[p.id] === k), style: 'flex:none;padding:0 12px;min-height:40px;font-size:calc(13px*var(--t))',
      on: { click: (/** @type {Event} */ e) => { cible[p.id] = cible[p.id] === k ? '' : k; groupe.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget && cible[p.id] === k))); } } }, lib)));
    return h('div', { style: 'padding:10px 14px;border-top:1px solid var(--sep);display:flex;flex-direction:column;gap:8px' },
      h('div', { style: 'display:flex;align-items:center;gap:10px;font-size:calc(15px*var(--t))' },
        // V9 (0.6.5) : le résultat en petit rond devant, comme dans le fil
        h('span.marque-ligne', { class: ok ? 'ok' : 'echec', 'aria-hidden': 'true' }, ok ? '✓' : '✗'),
        h('span.mini', { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` }, court(String(b ? lire(b, 'niveau', '') : lire(p, 'cote', '')))),
        h('span', { style: 'flex:1;font-weight:600' }, b ? nomDuBloc(b) : T.seance.sansBloc(String(lire(p, 'cote', '')))),
        styleDe(p) && h('span.pilule-style', styleDe(p))),
      groupe);
  };

  // projets à retenter : les blocs échoués de la séance
  const echoues = [...new Set(ps.filter(p => lire(p, 'resultat') === 'echec' && lire(p, 'bloc', '')).map(p => String(lire(p, 'bloc'))))];
  for (const idb of echoues) etat.projets[idb] = garde?.etat.projets[idb] ?? Boolean(mesProjets.find(p => lire(p, 'bloc') === idb && lire(p, 'actif', false)));
  const projetsZone = () => h('div.rangee', { style: 'gap:8px' }, ...echoues.map(idb => {
    const b = /** @type {Element} */ (coffre.trouver(idb));
    const btn = h('button.boite', { 'aria-pressed': String(etat.projets[idb]), style: 'flex:none;padding:0 12px', on: { click: () => { etat.projets[idb] = !etat.projets[idb]; btn.setAttribute('aria-pressed', String(etat.projets[idb])); } } }, nomDuBloc(b));
    return btn;
  }));

  /** 1.7 (Y22) : une ligne de « Pour finir » ; ce qui est écrit s'y lit, un toucher l'ouvre. @param {string} nom @param {string} ico @param {string} lib @param {() => string} sous @param {(rafraichir: () => void) => void} ouvrir */
  const ligneFin = (nom, ico, lib, sous, ouvrir) => {
    const petit = h('span.petit', sous());
    return h('button.ligne-signe', { 'data-nom': nom, on: { click: () => ouvrir(() => { petit.textContent = sous(); }) } }, h('span.signe-ligne', { 'aria-hidden': 'true' }, picto(ico, { taille: 17, trait: 2.2 })), h('span.lib', h('b', lib), petit), h('span.fleche', '›'));
  };
  const okPanneau = (/** @type {() => void} */ f) => h('button.btn.principal', { 'data-nom': 'ok-bilan', on: { click: f } }, B.ok);
  const ecrirePhrase = (/** @type {() => void} */ fini) => panneau(B.prochaineFois, fermer => {
    const c = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 120, value: etat.prochaineFois, 'aria-label': B.prochaineFois, on: { input: () => { etat.prochaineFois = c.value; fini(); } } }));
    return [c, h('p.petit', { style: 'margin:0' }, B.prochaineAide), okPanneau(() => { fermer(); fini(); })];
  });
  const nomAppris = comp ? T.competition.ressenti : B.appris;
  const ecrireAppris = (/** @type {() => void} */ fini) => panneau(nomAppris, fermer => {
    const c = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 5, maxlength: comp ? 4000 : 500, 'aria-label': nomAppris, on: { input: () => { etat.appris = c.value; fini(); } } }));
    c.value = etat.appris;
    return [c, h('p.petit.prive', picto(PICTOS.cadenas, { taille: 12 }), B.prive), okPanneau(() => { fermer(); fini(); })];
  });
  // 1.4.1 (Ac4) : ce que l'activité note en plus de la durée et de l'effort
  const note = activiteDe(act);
  const champNote = (/** @type {'distance'|'denivele'|'nombre'} */ k, /** @type {string} */ lib) => h('label.champ', { style: 'flex:1 1 40%' }, lib, h('input.texte', { type: 'text', inputmode: 'decimal', maxlength: 8, value: etat[k], on: { input: (/** @type {Event} */ e) => { etat[k] = /** @type {HTMLInputElement} */ (e.target).value; } } }));
  const notes = [note?.distance && champNote('distance', T.activites.champs.distance), note?.denivele && champNote('denivele', T.activites.champs.denivele), note?.nombre && champNote('nombre', note.nombre + (note.unite ? ` (${note.unite})` : ''))].filter(Boolean);

  const corrigerHeures = () => panneau(B.heures, fermer => {
    const v = (/** @type {number} */ t) => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(11, 16);
    // 1.7.2 (Q507) : la date se corrige aussi
    const jourLe = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(Number(lire(seance, 'debut', 0))), max: iso(Date.now()) }));
    const deb = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: v(Number(lire(seance, 'debut', 0))) }));
    const fin = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: v(Number(lire(seance, 'fin', Date.now()))) }));
    const err = h('p.erreur', { role: 'alert' });
    const regler = (/** @type {number} */ base, /** @type {string} */ hhmm) => { const d = new Date(base); const [a, b] = hhmm.split(':').map(Number); d.setHours(a, b, 0, 0); return d.getTime(); };
    return [h('label.champ', B.jourSeance, jourLe), h('div.rangee', h('label.champ', { style: 'flex:1' }, B.debut, deb), h('label.champ', { style: 'flex:1' }, B.finH, fin)), err,
      h('button.btn.principal', { on: { click: async () => {
        if (!jourLe.value || !deb.value || !fin.value) { err.textContent = B.heuresFausses; return; }
        const d = regler(depuisIso(jourLe.value), deb.value); let f = regler(d, fin.value);
        if (f < d) f = regler(plusJours(d, 1), fin.value);   // elle passe minuit
        if (f === d || f - d > SEANCE_MAX_MS || f > Date.now() + 60_000) { err.textContent = B.heuresFausses; return; }
        await ecrire(Boolean(lire(seance, 'bilanFait', false)));
        const s = /** @type {Element} */ (coffre.trouver(id)), x = deplacerSeance(s, d, f);
        // 1.7.1 (AC14) : ce qui est daté dans la séance suit ses heures
        await ensemble(async () => {
          for (const [type, k] of /** @type {const} */ ([['passage', 'heure'], ['douleur', 'heure'], ['suspension', 'heure'], ['mesure', 'date']])) {
            const quand = (/** @type {Element} */ e) => Number(lire(e, k, 0)), l = coffre.liste(type).filter(e => lire(e, 'seance') === id).sort((a, b) => quand(a) - quand(b)), t = x.placer(l.map(quand));
            for (const [i, e] of l.entries()) if (quand(e) !== t[i]) await changer(e, { [k]: t[i] });
          }
          await changer(s, { debut: d, fin: f, pauses: x.pauses });
        });
        fermer(); ecranBilan(racine, id, retour, o);
      } } }, T.enregistrer)];
  });

  /** Q411 : une séance rangée dans la mauvaise activité ; ce qui est déjà écrit dans le bilan est gardé. */
  const changerActivite = () => panneau(T.activites.changer, fermer => [h('div.lignes', ...activitesProposees([act]).map(a => h('button.ligne', { 'aria-pressed': String(a.cle === act), on: { click: async () => {
    fermer();
    if (a.cle === act) return;
    await ecrire(Boolean(lire(seance, 'bilanFait', false)));
    const convient = (/** @type {Element|undefined} */ l) => Boolean(l) && (/** @type {Element} */ (l).type === 'site' || disciplinesDe(/** @type {Element} */ (l)).includes(/** @type {any} */ (a.cle)));
    const dernier = mesSeances().filter(s => lire(s, 'activite', '') === a.cle && convient(coffre.trouver(String(lire(s, 'salle', ''))))).sort((p, q) => Number(lire(q, 'debut', 0)) - Number(lire(p, 'debut', 0)))[0];
    const lieu = !estGrimpe(a.cle) ? undefined : convient(salle) ? salle : dernier ? coffre.trouver(String(lire(dernier, 'salle', ''))) : coffre.liste('salle').find(convient);
    const dehors = lieu?.type === 'site';
    await changer(/** @type {Element} */ (coffre.trouver(id)), { activite: a.cle, salle: lieu?.id ?? '', falaise: dehors, assurage: a.cle === 'voie' ? assurageDe(lieu?.id ?? '', dehors, id) : '' });
    message(T.activites.changee(a.nom)); ecranBilan(racine, id, retour, o);
  } } }, lettreAct(a.cle), h('span.lib', a.nom), h('span.val', a.cle === act ? '✓' : ''))))]);

  /** 1.5.1 (AU3) : après un panneau (forme, douleur), l'écran se redessine ; ce qui est déjà choisi ou écrit est gardé. */
  const garderEtRevenir = async () => { await ecrire(Boolean(lire(seance, 'bilanFait', false))); ecranBilan(racine, id, retour, o); };
  /** @param {boolean} fait */
  const enregistrer = async (fait) => { await ecrire(fait); retour(); };
  /** @param {boolean} fait */
  const ecrire = async (fait) => {
    const s = /** @type {Element} */ (coffre.trouver(id));
    /** @type {Record<string, unknown>} */
    const v = { bilanFait: fait };
    if (etat.effort) v.effort = etat.effort;
    for (const k of /** @type {const} */ (['appris', 'prochaineFois', 'distance', 'denivele', 'nombre'])) if (etat[k] !== String(lire(s, k, ''))) v[k] = etat[k].trim();
    if (falaise) Object.assign(v, journee);
    await ensemble(async () => {
      await changer(s, v);
      await gros?.enregistrer();
      await arreterComptes(id);   // 1.6 : ce que l'app a compté compte aussi dans les stats
      for (const [idp, st] of Object.entries(styles)) { const p = coffre.trouver(idp); if (p && st) await changer(p, { style: st }); }
      for (const e of ps) {
        const p = coffre.trouver(e.id) ?? e;
        if (etat.causes[p.id]) await changer(p, { cause: etat.causes[p.id] });
        if (etat.ressentis[p.id]) await changer(p, { ressenti: etat.ressentis[p.id] });
      }
      for (const [idb, actif] of Object.entries(etat.projets)) {
        const deja = mesProjets.find(p => lire(p, 'bloc') === idb);
        if (deja && Boolean(lire(deja, 'actif', false)) !== actif) await changer(deja, { actif });
        else if (!deja && actif) await ajouter('projet', { bloc: idb, actif: true });
      }
    });
    quitte = true;
    await coffre.garderBilan(id, null);
  };

  // 1.7.1 (AC3) : après chaque geste, ce qui a changé part dans le brouillon chiffré ; « Enregistrer » l'efface
  let quitte = false;
  const photo = () => JSON.stringify({ v: 1, etat, styles, journee: falaise ? journee : {}, gros: gros?.enAttente() ?? null });
  let vu = photo();
  const suivre = () => setTimeout(() => {
    if (quitte || !ecran.isConnected) { for (const ev of ['click', 'input']) document.removeEventListener(ev, suivre); return; }
    const x = photo(); if (x !== vu) { vu = x; void coffre.garderBilan(id, { ...JSON.parse(x), date: Date.now() }); }
  }, 0);
  const debut = Number(lire(seance, 'debut', 0)), finT = Number(lire(seance, 'fin', 0));
  /** @type {string[]} */
  const etapes = lire(seance, 'etapes', []);
  const av = avancementDe(seance), faitesEt = av ? av.l.filter(x => x.ok).length + (/** @type {number[]} */ (lire(seance, 'etapesFaites', []))).filter(i => i >= av.l.length && i < etapes.length).length : (/** @type {number[]} */ (lire(seance, 'etapesFaites', []))).filter(i => i < etapes.length).length;
  const prevue = coffre.trouver(String(lire(seance, 'prevue', '')));
  const douleurs = coffre.liste('douleur').filter(d => lire(d, 'seance') === id);
  // 1.7.1 (AC6) : le bilan commencé est gardé, et le temps écoulé depuis la fin compte comme une pause
  const reprendre = async () => {
    await ecrire(false);
    const s = /** @type {Element} */ (coffre.trouver(id)), t = Date.now(), f = Number(lire(s, 'fin', 0));
    await changer(s, { fin: 0, finAuto: false, encoreLa: t, ...(comp ? { dernier: t } : { pauses: [...finDe(s, f).pauses, { debut: f, fin: t }] }) });
    ecranSeance(racine, id, { retour, bilan: (/** @type {string} */ i) => ecranBilan(racine, i, retour) });
  };
  const chiffre = (/** @type {string} */ v, /** @type {string} */ l) => h('span.chiffre-act', h('b', v), h('span', l));
  const ecran = h('section.ecran',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: () => enregistrer(Boolean(lire(seance, 'bilanFait', false))) } }, '‹'),
      h('h1', B.titreCourt)),
    h('div.contenu',
      // Q72 : on a fini trop tôt
      !lire(seance, 'groupe', '') && peutReprendre(seance) && !seanceEnCours() && h('button.ligne-rappels', { on: { click: reprendre } }, h('b', { style: 'flex:1' }, B.reprendre), h('span.fleche', '›')),
      // 1.7 (C6) : l'en-tête aubergine, l'activité dans sa pastille
      h('section.entete-act', { class: classeAct(act) },
        h('span.ligne-titre', lettreAct(act), h('b.lib', new Date(debut).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })),
          comp ? h('span.petit', finT ? `${heure(debut)} – ${heure(finT)}` : '') : h('button.btn.petit-btn', { 'aria-label': B.heures, on: { click: corrigerHeures } }, `${heure(debut)} – ${finT ? heure(finT) : '…'} ✎`)),
        comp ? h('b.titre-act', nomCompetition(seance)) : !estGrimpe(act) && act !== 'tests' && h('b.titre-act', nomAct(act)),
        h('div.chiffres-act',
          chiffre(hm(r.duree), B.duree),
          (act === 'bloc' || act === 'voie') && chiffre(`${r.ok} / ${r.passages}`, B.reussis),
          r.meilleure && chiffre(r.meilleure.eq, falaise && act === 'voie' ? T.falaise.meilleure : B.meilleureCourt),
          // 0.2 : « Plan : n étapes sur N » (Q75 repris)
          etapes.length > 0 && chiffre(`${faitesEt} / ${etapes.length}`, B.etapesCourt)),
        (salle || prevue) && h('span.petit', [salle ? String(lire(salle, 'nom', '')) : '', prevue ? String(lire(prevue, 'titre', '')) || nomAct(act) : ''].filter(Boolean).join(' · '))),
      act === 'tests' && carteResultats(id),
      comp && carteResultatsComp(id),
      comp && ligneClassement(id),
      lire(seance, 'finAuto', false) && h('div.rappel', { style: 'padding:10px 12px' }, h('span', comp ? T.competition.finAuto : falaise ? T.falaise.finAuto : B.finAuto)),
      // K3 : l'effort en tête du bilan ; la forme est celle de Mon jour
      h('section.carte', h('h2', B.effort),
        jauge, h('div', { style: 'display:flex;justify-content:space-between', class: 'petit' }, h('span', B.tresFacile), h('span', B.maximal))),
      cartePrevuFait(seance),
      carteForce(seance, garderEtRevenir),
      gros && carteEnGros(gros, !ps.length || ps.every(p => lire(p, 'enGros', false))),
      grimpe && !ps.length && o.unParUn && h('div.lignes', h('button.ligne', { 'data-nom': 'un-par-un', on: { click: async () => { await ecrire(false); o.unParUn?.(); } } }, h('span.lib', T.enGros.unParUn, h('span.petit', T.enGros.unParUnAide)), h('span.val', '›'))),
      carteProposition(echoues, i => { const x = coffre.trouver(i); return x ? nomDuBloc(x) : ''; }, garderEtRevenir),
      falaise && carteStyles(ps, styles),
      falaise && carteJournee(journee, act === 'bloc' ? 'bloc' : 'voie'),
      notes.length > 0 && h('section.carte', { 'data-nom': 'ce-que-jai-fait' }, h('h2', T.activites.ceQueJaiFait), h('div.rangee', { style: 'align-items:flex-end' }, ...notes)),
      // Q154 : les premières réussites de la séance, avec flash, à vue ou après travail
      premieres.length > 0 && h('section.carte', { style: 'gap:6px' }, h('h2', B.premieres),
        ...premieres.map(p => { const b = coffre.trouver(String(lire(p, 'bloc', ''))); return h('div', { style: 'display:flex;align-items:center;gap:10px;font-size:calc(15px*var(--t));min-height:32px' },
          h('span', { style: 'flex:1;font-weight:600' }, b ? nomDuBloc(b) : ''), h('span.pilule-style', styleDe(p))); })),
      // tout est facultatif : une ligne par chose, avec ce qui est déjà noté
      h('section.carte', { 'data-nom': 'pour-finir' }, h('h2', B.pourFinir),
        aPreciser.length > 0 && ligneFin('completer', 'M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17M11 6h9M11 12h9M11 18h9', B.completer, () => B.aPreciser(aPreciser.filter(p => !etat.causes[p.id] && !etat.ressentis[p.id]).length), fini => panneau(B.completer, fermer => [h('div.a-completer', ...aPreciser.map(lignePassage)), okPanneau(() => { fermer(); fini(); })])),
        echoues.length > 0 && ligneFin('projets', PICTOS.bloc, B.projets, () => B.nCoches(Object.values(etat.projets).filter(Boolean).length), fini => panneau(B.projets, fermer => [h('p.petit', { style: 'margin:0' }, B.projetsAide), projetsZone(), okPanneau(() => { fermer(); fini(); })])),
        ligneFin('prochaine', 'M4 12h15M13 6l6 6-6 6', B.prochaineFois, () => etat.prochaineFois.trim() || B.unePhrase, ecrirePhrase),
        ligneFin('appris', 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11c.6.500 1 1.200 1 2h5c0-.8.4-1.500 1-2A6 6 0 0 0 12 3z', nomAppris, () => etat.appris.trim() || B.prive, ecrireAppris),
        ligneFin('douleur', PICTOS.douleur, T.seance.douleur, () => douleurs.length ? douleurs.map(d => `${nomPrecis(String(lire(d, 'zone', 'autre')), String(lire(d, 'detail', ''))).toLowerCase()} ${lire(d, 'intensite', 0)}/10`).join(', ') : String(lire(seance, 'douleurDepart', '')) === 'aucune' ? B.aucuneAuDepart : B.aNoter, () => panneauDouleur(id, garderEtRevenir, finT || debut)),
        ligneFin('forme', 'M3 12h4l2-6 4 12 2.500-6H21', B.forme, () => forme ? T.jour.formes[/** @type {'1'} */ (String(forme))] : T.jour.pasNotee, () => panneauForme(cleDuJour(debut), garderEtRevenir)),
        changeable(seance, ps.length) && ligneFin('changer-activite', PICTOS.hausse, T.activites.changer, () => nomAct(act), changerActivite))),
    h('div.bas.rangee',
      h('button.btn', { on: { click: () => enregistrer(false) } }, B.plusTard),
      h('button.btn.principal', { on: { click: () => enregistrer(true) } }, T.enregistrer)));
  afficher(racine, ecran);
  for (const ev of ['click', 'input']) document.addEventListener(ev, suivre);
}

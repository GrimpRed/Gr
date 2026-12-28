// La compétition (Gᴿ 1.3, Q240, Q257, Q259.5, Q374 à Q377, Q385 ; toile page 21, S6). C'est une séance d'activité
// « competition » : bande, repos, douleur et bilan sont ceux d'une séance. Prévue dans Plan (et reliée à Cap), en
// direct depuis ▶, ou notée après coup depuis le Carnet. Le même écran sert en direct et après coup.
// Sans nouvelle maquette pour la compétition à venir et la fiche passée (Q386).

import { h, afficher, panneau, message, picto } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { minuit } from '../noyau/plan.js';
import { hm } from '../noyau/calculs.js';
import { avecSeance } from '../noyau/retirer.js';
import { COMMUNE } from '../noyau/echelles.js';
import { etatObjectif } from '../noyau/cap.js';
import * as K from '../noyau/competition.js';
import { phraseTour } from '../noyau/bilanPdf.js';
import { ICO } from './tuiles.js';
import { nombres, roue, roueEnLigne } from './roue.js';
import { bande, panneauDouleur, reposParDefaut } from './seance.js';
import { monReglage } from './reglerici.js';
import { choixImportance } from './rendezvous.js';
import { preparerSon } from '../adaptateurs/son.js';
import { date, mesObjectifs } from './plancommun.js';
import { contexte, ficheObjectif } from './cap.js';
import { ecranBilan } from './bilan.js';
import { iso, depuisIso } from './prevue.js';
import { zoneCote } from './monjour.js';
import { basculerMoment, estRetire } from './memoire.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/competition.js').Tour} Tour */
/** @typedef {import('../noyau/competition.js').Ligne} Ligne */
/** @typedef {import('../noyau/competition.js').Format} Format */
/** @typedef {import('../noyau/competition.js').CleTour} CleTour */

const X = T.competition;
const S = T.seance;

/** Les écritures passent l'une après l'autre : deux touchers rapides comptent deux essais. */
let file = Promise.resolve();
/** @param {() => Promise<void>} f */
const enFile = (f) => (file = file.then(f, f));

/** « Open de Namur ». @param {Element} s */
export const nomCompetition = (s) => String(lire(s, 'titre', '')).trim() || X.sansNom;
const heure = (/** @type {number} */ t) => new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });
/** « · 84,6 points », s'il y a un barème (1.9, PR7). @param {Tour} t @param {K.Bareme} b */
const pts = (t, b) => b.type === 'simple' || !K.compteTour(t, 'bloc').notees ? '' : ` · ${X.points(K.pointsTour(t, b))}`;
/** « 2 tops · 3 zones · 4e sur 32 », pour une ligne du Carnet ou du Plan. @param {Element} s */
export function detailCompetition(s) {
  const f = K.formatDe(s), rempli = K.toursDe(s).filter(K.tourRempli), dernier = rempli[rempli.length - 1];
  const r = dernier && f !== 'autre' ? (f === 'bloc' ? (() => { const c = K.compteTour(dernier, f); return c.notees ? X.compteCourt(c.tops, c.zones) + pts(dernier, K.baremeDe(s)) : ''; })() : phraseTour(dernier, f)) : '';
  return [String(lire(s, 'lieu', '')), dernier && r ? `${X.toursCourt[dernier.cle]} ${r}` : '', Number(lire(s, 'rang', 0)) ? X.rang(Number(lire(s, 'rang', 0)), Number(lire(s, 'sur', 0))) : ''].filter(Boolean).join(' · ');
}

/**
 * Nom, format, lieu, catégorie, objectif servi : un seul formulaire pour prévoir, commencer, noter après coup ou modifier.
 * @param {'prevoir'|'direct'|'apres'|'infos'} mode @param {{existante?: Element, jour?: number}} o existante : la prévue ou la compétition à modifier
 * @param {(e: Element) => void} fini
 */
export function panneauCompetition(mode, o, fini) {
  const e = o.existante;
  const txt = (/** @type {string} */ k) => e ? String(lire(e, k, '')) : '';
  const v = { format: e ? K.formatDe(e) : /** @type {Format} */ ('bloc'), objectifs: [...(e ? lire(e, 'objectifs', /** @type {string[]} */ ([])) : [])], bareme: e ? K.baremeDe(e) : /** @type {K.Bareme} */ ({ type: 'simple', top: 0, zone: 0, essai: 0 }), importance: txt('importance') };
  const depart = v.format;
  const avecDate = mode === 'prevoir' || mode === 'apres';
  const champ = (/** @type {string} */ lib, /** @type {string} */ val, /** @type {string} */ aide, max = 80) => /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: max, value: val, placeholder: aide, autocomplete: 'off', 'aria-label': lib }));
  const nom = champ(X.nom, txt('titre'), X.nomAide), lieu = champ(X.lieu, txt('lieu'), ''), cat = champ(X.categorie, txt('categorie'), X.categorieAide);
  const jour = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(o.jour ?? (e && mode === 'prevoir' ? Number(lire(e, 'jour', Date.now())) : Date.now())), 'aria-label': X.date, max: mode === 'apres' ? iso(Date.now()) : undefined }));
  const consigne = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 2, maxlength: 1000, placeholder: X.consigneAide, 'aria-label': X.consigne, style: 'min-height:64px' }));
  consigne.value = txt('consigne');
  const err = h('p.erreur', { role: 'alert' });
  const x = contexte();
  const objs = mesObjectifs().filter(k => v.objectifs.includes(k.id) || ['encours', 'avenir', 'nonevalue', 'aconfirmer'].includes(etatObjectif(k, x)));
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const dessiner = () => zone.replaceChildren(
    h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', X.format),
      h('div.segments', { role: 'group', 'aria-label': X.format }, ...K.FORMATS.map(f => h('button', { 'aria-pressed': String(v.format === f), on: { click: () => {
        if (mode === 'infos' && e && f !== depart && K.toursDe(e).some(t => t.lignes.some(l => !K.ligneVide(l)) || (t.texte ?? '').trim())) { err.textContent = X.changerFormat; return; }
        v.format = f; dessiner(); } } }, X.formats[f]))), h('span.petit', X.formatsAide[v.format])),
    v.format === 'bloc' ? h('div', { style: 'display:flex;flex-direction:column;gap:6px', 'data-nom': 'bareme' }, h('span.etiquette', X.bareme),
      h('div.segments.quatre', { role: 'group', 'aria-label': X.bareme }, ...K.BAREMES.map(b => h('button', { 'aria-pressed': String(v.bareme.type === b), 'data-bareme': b, on: { click: () => { v.bareme = b === 'simple' ? { type: b, top: 0, zone: 0, essai: 0 } : { ...K.MONDE, type: b }; dessiner(); } } }, X.baremes[b]))),
      h('span.petit', v.bareme.type === 'moi' ? X.baremeAMoi : X.baremesAide[v.bareme.type]),
      v.bareme.type === 'moi' && roueEnLigne(X.bareme, [{ valeurs: nombres(0, 100), choix: v.bareme.top }, { valeurs: nombres(0, 100), choix: v.bareme.zone }, { valeurs: [0, .1, .2, .5, 1, 2, 5].map(n => ({ v: n, t: String(n).replace('.', ',') })), choix: v.bareme.essai }], x => { v.bareme = { type: 'moi', top: Number(x[0]), zone: Number(x[1]), essai: Number(x[2]) }; }, { entetes: [X.top, X.zone, X.parEssai], nom: 'mon-bareme' })) : '',
    mode === 'prevoir' ? choixImportance(v.importance, k => { v.importance = k; dessiner(); }) : '',
    h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', X.sert),
      objs.length ? h('div.lignes', ...objs.map(k => h('button.ligne', { role: 'checkbox', 'aria-checked': String(v.objectifs.includes(k.id)), on: { click: () => { v.objectifs = v.objectifs.includes(k.id) ? v.objectifs.filter(i => i !== k.id) : [...v.objectifs, k.id]; dessiner(); } } },
        h('span.case-cochee', { class: v.objectifs.includes(k.id) ? 'oui' : '', 'aria-hidden': 'true' }, v.objectifs.includes(k.id) ? '✓' : ''), h('span.lib', String(lire(k, 'titre', '')))))) : h('span.petit', X.sertAucun)));
  dessiner();
  const titre = { prevoir: e ? X.modifierPrevue : X.prevoirTitre, direct: X.nouvelle, apres: X.apresCoup, infos: X.infos }[mode];
  panneau(titre, fermer => [
    h('label.champ', X.nom, nom), avecDate && h('label.champ', X.date, jour), err, zone, h('label.champ', X.lieu, lieu), h('label.champ', X.categorie, cat),
    mode === 'prevoir' && h('label.champ', X.consigne, consigne),
    h('button.btn.principal', { 'data-nom': 'ok-competition', on: { click: async () => {
      if (avecDate && !jour.value) { err.textContent = X.dateManque; return; }
      const base = { titre: nom.value.trim(), lieu: lieu.value.trim(), categorie: cat.value.trim(), format: v.format, objectifs: v.objectifs, ...(v.format === 'bloc' && (v.bareme.type !== 'simple' || (e && lire(e, 'bareme', null))) ? { bareme: v.bareme } : {}) };
      /** @type {Element} */
      let r;
      if (mode === 'prevoir') {
        const champs = { ...base, ...(v.importance ? { importance: v.importance } : {}), consigne: consigne.value.trim(), jour: depuisIso(jour.value) };
        r = e ? await changer(coffre.trouver(e.id) ?? e, champs) : await ajouter('prevue', { ...champs, activite: 'competition', source: 'moi', etapes: [], planB: '', duree: 0, salle: '' });
        message(X.prevue);
      } else if (mode === 'infos' && e) r = await changer(coffre.trouver(e.id) ?? e, { ...base, ...(v.format !== depart ? { tours: [K.tourNeuf(v.format, 'qualif')] } : {}) });
      else r = mode === 'direct' ? await creerCompetition(base) : await creerApresCoup(base, depuisIso(jour.value));
      fermer(); fini(r);
    } } }, mode === 'prevoir' ? (e ? T.enregistrer : X.prevoir) : mode === 'direct' ? X.commencer : mode === 'apres' ? X.creer : T.enregistrer)]);
}

/** @param {Record<string, unknown>} base */
async function creerCompetition(base) {
  preparerSon();
  const t = Date.now();
  return ajouter('seance', { activite: 'competition', salle: '', ...base, debut: t, dernier: t, pauses: [], bilanFait: false, tours: [{ ...K.tourNeuf(/** @type {Format} */ (base.format), 'qualif'), debut: t }] });
}
/** @param {Record<string, unknown>} base @param {number} jour minuit */
async function creerApresCoup(base, jour) {
  const midi = jour + 12 * 3_600_000;
  return ajouter('seance', { activite: 'competition', salle: '', ...base, debut: midi, fin: midi, pauses: [], bilanFait: false, ajoutee: true, tours: [K.tourNeuf(/** @type {Format} */ (base.format), 'qualif')] });
}
/** Ce que la compétition reprend d'une compétition prévue. @param {Element} p */
const depuisPrevue = (p) => ({ prevue: p.id, titre: String(lire(p, 'titre', '')), lieu: String(lire(p, 'lieu', '')), categorie: String(lire(p, 'categorie', '')), format: K.formatDe(p), objectifs: lire(p, 'objectifs', /** @type {string[]} */ ([])), ...(lire(p, 'bareme', null) ? { bareme: K.baremeDe(p) } : {}) });
/** ▶ depuis une compétition prévue. @param {Element} p */
export const commencerPrevue = (p) => creerCompetition(depuisPrevue(p));
/** Une compétition prévue, passée, dont on note les résultats après coup. @param {Element} p */
export const noterPrevue = (p) => creerApresCoup(depuisPrevue(p), minuit(Number(lire(p, 'jour', 0))));

/** Le tour regardé, gardé tant que l'app tourne. @param {string} id */
const cleVue = (id) => 'tour-' + id;
/** Le bloc ou la voie choisi dans un tour. @param {string} id @param {string} cle */
const cleLigne = (id, cle) => `ligne-${id}-${cle}`;

/** @param {Element} s @returns {CleTour} */
function tourVu(s) {
  const g = sessionStorage.getItem(cleVue(s.id));
  if (g && K.TOURS.includes(/** @type {CleTour} */ (g))) return /** @type {CleTour} */ (g);
  const remplis = K.toursDe(s).filter(K.tourRempli);
  return K.tourEnCours(s)?.cle ?? remplis[remplis.length - 1]?.cle ?? 'qualif';
}

/**
 * Garde un tour changé. En direct, noter dans un tour pas commencé le commence (et finit le précédent).
 * @param {string} id @param {CleTour} cle @param {(t: Tour) => Tour} f @param {boolean} direct
 */
async function garder(id, cle, f, direct) {
  const s = coffre.trouver(id);
  if (!s) return;
  let tours = K.toursDe(s);
  const t = tours.find(x => x.cle === cle) ?? K.tourNeuf(K.formatDe(s), cle);
  const n = f(t), maintenant = Date.now();
  if (direct && !n.debut && !n.fin) { tours = tours.map(x => x.debut && !x.fin ? { ...x, fin: maintenant } : x); n.debut = maintenant; }
  tours = K.avecTour(tours, n);
  await changer(s, { tours, ...(direct ? { dernier: maintenant } : K.bornes(s, tours)) });
}

/**
 * Un tour : ses blocs (Top · Zone · Raté), ses voies (hauteur ou top), ou un texte. En direct et après coup.
 * @param {Element} s @param {CleTour} cle @param {{direct: boolean, ici: () => void, essai?: () => void}} o
 */
function corpsTour(s, cle, o) {
  const f = K.formatDe(s);
  const t = K.toursDe(s).find(x => x.cle === cle) ?? K.tourNeuf(f, cle);
  const maj = (/** @type {(t: Tour) => Tour} */ g) => enFile(async () => { await garder(s.id, cle, g, o.direct); o.ici(); });
  if (f === 'autre') {
    const zone = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 6, maxlength: 4000, placeholder: X.texteTour, 'aria-label': X.texteTour, on: { change: () => { const x = zone.value; void enFile(() => garder(s.id, cle, u => ({ ...u, texte: x }), o.direct)); } } }));
    zone.value = t.texte ?? '';
    return [h('section.carte', h('h2', X.mes.autre), zone)];
  }
  const c = K.compteTour(t, f);
  const nomL = f === 'voie' ? X.uneVoie : X.unBloc;
  const garde = sessionStorage.getItem(cleLigne(s.id, cle));
  const libre = t.lignes.findIndex(l => f === 'voie' ? !l.top && !l.hauteur : !K.compteLigne(l).top);
  const i = garde !== null && Number(garde) < t.lignes.length ? Number(garde) : Math.max(0, libre);
  const choisir = (/** @type {number} */ k) => { sessionStorage.setItem(cleLigne(s.id, cle), String(k)); o.ici(); };
  const ligne = (/** @type {(l: Ligne) => Ligne} */ g) => { sessionStorage.setItem(cleLigne(s.id, cle), String(i)); return maj(u => ({ ...u, lignes: u.lignes.map((l, k) => k === i ? g(l) : l) })); };
  const l = t.lignes[i];
  const n = l ? K.compteLigne(l) : { essais: 0, zone: 0, top: 0 };
  const essai = (/** @type {import('../noyau/competition.js').Essai} */ r) => { void ligne(x => K.compteLigne(x).top ? x : { ...x, suite: [...(x.suite ?? []), r] }); o.essai?.(); };
  const choisirCote = () => roue(X.coteFacultative, [{ valeurs: [{ v: '', t: X.sansCote }, ...COMMUNE[f].map(y => ({ v: y, t: y }))], choix: l?.cote ?? '' }], ([y]) => { void ligne(k => ({ ...k, cote: String(y) })); });
  const panneauHauteur = () => panneau(X.hauteur, fermer => {
    const v = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'tel', maxlength: 5, value: l?.hauteur ?? '', 'aria-label': X.hauteur }));
    const err = h('p.erreur', { role: 'alert' });
    return [h('label.champ', X.hauteur, v), h('span.petit', X.hauteurAide), err, h('button.btn.principal', { on: { click: () => {
      const y = v.value.trim().replace(',', '.');
      if (!/^\d{1,3}(\.\d)?\+?$/.test(y)) { err.textContent = X.hauteurFausse; return; }
      fermer(); void ligne(k => ({ ...k, hauteur: y.replace('.', ','), top: false })); o.essai?.();
    } } }, T.enregistrer)];
  });
  // 1.9 (PR8) : personne ne note entre deux essais chronométrés ; le tour se note après, une ligne par bloc. En direct : à un toucher
  const cleMode = `comp-direct-${s.id}`, enDirect = f === 'voie' || sessionStorage.getItem(cleMode) === 'oui', bareme = K.baremeDe(s);
  const noterBloc = (/** @type {number} */ k) => panneau(X.unBloc(k + 1), fermer => {
    const y = t.lignes[k], z = K.compteLigne(y), w = { essais: z.essais, zone: z.zone, top: z.top, cote: y.cote ?? '' }, dit = h('b', { role: 'status', 'data-nom': 'dit-bloc' });
    const essaiN = (/** @type {string} */ non) => [{ v: 0, t: non }, ...nombres(1, 30, 1, X.auEssai)];
    const dire = () => { const u = { suite: K.suiteDe(w.essais, w.zone, w.top) }, c2 = K.compteLigne(u); dit.textContent = [X.essais(c2.essais), c2.top ? X.topAu(c2.top) : c2.zone ? X.zoneAu(c2.zone) : '', bareme.type !== 'simple' && c2.essais ? X.points(K.pointsLigne(u, bareme)) : ''].filter(Boolean).join(' · '); };
    dire();
    return [roueEnLigne(X.unBloc(k + 1), [{ valeurs: nombres(0, 30), choix: w.essais }, { valeurs: essaiN(X.pasEu), choix: w.zone }, { valeurs: essaiN(X.pasEu), choix: w.top }], v => { [w.essais, w.zone, w.top] = v.map(Number); dire(); }, { entetes: [X.nEssaisTete, X.zone, X.top], nom: 'noter-bloc' }), dit, h('p.petit', { style: 'margin:0' }, X.apresAide),
      h('div.lignes', h('button.ligne', { 'data-nom': 'cote-bloc', on: { click: (/** @type {Event} */ ev) => { const b2 = /** @type {HTMLElement} */ (ev.currentTarget); roue(X.coteFacultative, [{ valeurs: [{ v: '', t: X.sansCote }, ...COMMUNE.bloc.map(q => ({ v: q, t: q }))], choix: w.cote }], ([q]) => { w.cote = String(q); const el = b2.querySelector('.val'); if (el) el.textContent = w.cote || X.sansCote; }); } } }, h('span.lib', X.coteFacultative, h('span.petit', X.coteAide)), h('span.val', w.cote || X.sansCote))),
      h('button.btn.principal', { 'data-nom': 'garder-bloc', on: { click: () => { fermer(); void maj(u => ({ ...u, lignes: u.lignes.map((q, i2) => { if (i2 !== k) return q; const { suite, cote, ...reste } = q; void suite; void cote; const n2 = K.suiteDe(w.essais, w.zone, w.top); return { ...reste, ...(n2.length ? { suite: n2 } : {}), ...(w.cote ? { cote: w.cote } : {}) }; }) })); } } }, T.enregistrer)];
  });
  const vides = t.lignes.length > 1 && K.ligneVide(t.lignes[t.lignes.length - 1]);
  return [
    h('section.carte', { style: 'gap:0', 'data-nom': 'blocs' }, h('div.ligne-titre-carte', h('b', X.mes[f]), h('span.petit', { 'data-nom': 'compte-tour' }, f === 'bloc' ? X.compteCourt(c.tops, c.zones) + pts(t, bareme) : '')),
      h('div.lignes.lignes-plates.lignes-comp', ...t.lignes.map((y, k) => {
        const z = K.compteLigne(y);
        const etat = f === 'voie' ? (y.top ? 'top' : y.hauteur ? 'zone' : '') : z.top ? 'top' : z.zone ? 'zone' : '';
        return h('button.ligne', { 'aria-pressed': enDirect ? String(k === i) : undefined, 'data-bloc': String(k), on: { click: () => enDirect ? choisir(k) : noterBloc(k) } }, h('span.num-comp', { 'aria-hidden': 'true' }, String(k + 1)),
          h('span.lib', nomL(k + 1), h('span.petit', [f === 'bloc' ? X.essais(z.essais) : '', z.top ? X.topAu(z.top) : z.zone ? X.zoneAu(z.zone) : '', y.cote ?? ''].filter(Boolean).join(' · ') || X.sansCote)),
          h('span.etat-comp', { class: etat }, etat === 'top' ? X.top : f === 'voie' ? y.hauteur || '—' : etat === 'zone' ? X.zone : '—'));
      })),
      h('div.rangee', { style: 'gap:8px;padding-top:6px' }, h('button.btn.ajout.petit-btn', { on: { click: () => maj(u => ({ ...u, lignes: [...u.lignes, {}] })) } }, f === 'voie' ? X.plusVoie : X.plusBloc),
        vides && h('button.btn.petit-btn.discret', { on: { click: () => { sessionStorage.removeItem(cleLigne(s.id, cle)); void maj(u => ({ ...u, lignes: K.ligneVide(u.lignes[u.lignes.length - 1]) ? u.lignes.slice(0, -1) : u.lignes })); } } }, X.retirerDernier))),
    f === 'bloc' && h('button.btn', { 'data-nom': 'noter-en-direct', on: { click: () => { sessionStorage.setItem(cleMode, enDirect ? 'non' : 'oui'); o.ici(); } } }, enDirect ? X.noterApres : X.noterDirect),
    l && enDirect && h('section.carte', { 'data-nom': 'noter-comp' }, h('h2', f === 'voie' ? X.noterVoie(nomL(i + 1)) : X.noterEssai(nomL(i + 1))),
      f === 'bloc'
        ? (n.top ? h('span.petit', X.dejaTop) : h('div.rangee', { style: 'flex-wrap:nowrap;gap:8px' },
          h('button.btn.resultat.ok', { on: { click: () => essai('top') } }, X.top), h('button.btn.resultat.zone', { on: { click: () => essai('zone') } }, X.zone), h('button.btn.resultat.echec', { on: { click: () => essai('rate') } }, X.rate)))
        : h('div.rangee', { style: 'flex-wrap:nowrap;gap:8px' }, h('button.btn.resultat.ok', { 'aria-pressed': String(Boolean(l.top)), on: { click: () => { void ligne(k => ({ ...k, top: true, hauteur: '' })); o.essai?.(); } } }, X.top),
          h('button.btn.resultat.zone', { on: { click: panneauHauteur } }, l.hauteur ? `${X.hauteur} ${l.hauteur}` : `${X.hauteur}…`)),
      h('div.rangee', { style: 'gap:8px' },
        h('button.btn.ajout.petit-btn', { 'data-nom': 'cote-comp', on: { click: choisirCote } }, l.cote ? `${S.activites[f]} ${l.cote} ✎` : X.coteFacultative),
        (f === 'bloc' ? n.essais > 0 : l.top || l.hauteur) && h('button.btn.petit-btn.discret', { 'data-nom': 'annuler-essai', on: { click: () => ligne(k => f === 'bloc' ? { ...k, suite: (k.suite ?? []).slice(0, -1) } : { ...k, top: false, hauteur: '' }) } }, f === 'bloc' ? X.retirerEssai : X.effacer)),
      h('span.petit', `${f === 'bloc' && !n.top ? X.chaqueAppui + ' ' : ''}${X.coteAide.charAt(0).toUpperCase()}${X.coteAide.slice(1)}.`))
  ];
}

/** Les trois tours en segments. @param {Element} s @param {CleTour} vu @param {() => void} ici */
const segTours = (s, vu, ici) => h('div.segments', { role: 'group', 'aria-label': X.choisirTour }, ...K.TOURS.map(c => h('button', { 'aria-pressed': String(vu === c), on: { click: () => { sessionStorage.setItem(cleVue(s.id), c); ici(); } } }, X.toursCourt[c])));

/** Heures d'un tour. @param {Element} s @param {CleTour} cle @param {() => void} apres */
function panneauHeures(s, cle, apres) {
  const t = K.toursDe(s).find(x => x.cle === cle) ?? K.tourNeuf(K.formatDe(s), cle);
  const base = minuit(Number(lire(s, 'debut', Date.now())));
  const hh = (/** @type {number} */ x) => { const d = new Date(x); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  panneau(`${X.tours[cle]} · ${X.heures.toLowerCase()}`, fermer => {
    const a = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: t.debut ? hh(t.debut) : '', 'aria-label': X.debutH })), b = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: t.fin ? hh(t.fin) : '', 'aria-label': X.finH }));
    const j = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(t.debut || base), 'aria-label': X.date }));
    const err = h('p.erreur', { role: 'alert' });
    const poser = (/** @type {number} */ debut, /** @type {number} */ fin) => enFile(async () => { await garder(s.id, cle, u => ({ ...u, debut, fin }), false); apres(); });
    return [h('span.petit', X.heuresAide), h('label.champ', X.date, j), h('div.rangee', h('label.champ', { style: 'flex:1' }, X.debutH, a), h('label.champ', { style: 'flex:1' }, X.finH, b)), err,
      h('button.btn.principal', { on: { click: () => {
        if (!a.value || !b.value || !j.value) { err.textContent = X.heuresManquent; return; }
        const [an, mo, jo] = j.value.split('-').map(Number);
        const a2 = (/** @type {string} */ v) => { const [x, y] = v.split(':').map(Number); return new Date(an, mo - 1, jo, x, y).getTime(); };
        const d = a2(a.value); let e = a2(b.value); if (e <= d) e += 86_400_000;   // un tour qui passe minuit
        fermer(); void poser(d, e);
      } } }, T.enregistrer), t.debut > 0 && h('button.btn', { on: { click: () => { fermer(); void poser(0, 0); } } }, X.effacerHeures)];
  });
}

/** Classement : ma place, sur combien. @param {string} id @param {() => void} apres */
function panneauClassement(id, apres) {
  const s = coffre.trouver(id);
  if (!s) return;
  panneau(X.classement, fermer => {
    const n = (/** @type {string} */ k, /** @type {string} */ lib) => /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'numeric', maxlength: 5, value: Number(lire(s, k, 0)) ? String(lire(s, k, 0)) : '', 'aria-label': lib }));
    const r = n('rang', X.maPlace), sur = n('sur', X.surCombien), err = h('p.erreur', { role: 'alert' });
    return [h('div.rangee', h('label.champ', { style: 'flex:1' }, X.maPlace, r), h('label.champ', { style: 'flex:1' }, X.surCombien, sur)), err, h('button.btn.principal', { on: { click: async () => {
      const a = r.value.trim() ? Number(r.value) : 0, b = sur.value.trim() ? Number(sur.value) : 0;
      if (![a, b].every(x => Number.isInteger(x) && x >= 0) || (r.value.trim() && a < 1) || (b && a > b)) { err.textContent = X.placeFausse; return; }
      await changer(coffre.trouver(id) ?? s, { rang: a, sur: b }); fermer(); apres();
    } } }, T.enregistrer)];
  });
}
/** La ligne « Classement ». @param {string} id */
export function ligneClassement(id) {
  const boite = h('div.lignes');
  const dessiner = () => { const s = coffre.trouver(id), r = s ? Number(lire(s, 'rang', 0)) : 0; boite.replaceChildren(h('button.ligne', { 'data-nom': 'classement', on: { click: () => panneauClassement(id, dessiner) } }, h('span.num-comp.prog', { 'aria-hidden': 'true' }, '#'), h('span.lib', X.classement), h('span.val', r && s ? X.rang(r, Number(lire(s, 'sur', 0))) : X.classementAide), h('span.val', '›'))); };
  dessiner();
  return boite;
}

/**
 * En direct (S6).
 * @param {HTMLElement} racine @param {string} id @param {{retour: () => void, bilan: (id: string) => void}} nav
 */
export function ecranCompetition(racine, id, nav) {
  const s = coffre.trouver(id);
  if (!s || lire(s, 'fin', 0)) { nav.retour(); return; }
  // une écriture qui finit après avoir quitté l'écran ne doit pas y ramener
  const ici = () => { if (document.querySelector(`[data-ecran="en-cours:${id}"]`)) ecranCompetition(racine, id, nav); };
  const vu = tourVu(s), tours = K.toursDe(s), enCours = K.tourEnCours(s);
  const f = K.formatDe(s);
  const b = bande(racine, s, 'competition', { titre: nomCompetition(s), sous: [X.titre.toLowerCase(), X.formats[f].toLowerCase(), String(lire(s, 'categorie', ''))].filter(Boolean).join(' · '), quitter: () => nav.retour(), menu: () => menu(), nomMenu: X.laCompetition }, () => ecranCompetition(racine, id, nav));
  const suivant = K.TOURS.find(c => { const t = tours.find(x => x.cle === c); return !t || !t.debut; });
  const commencer = (/** @type {CleTour} */ c) => enFile(async () => { sessionStorage.setItem(cleVue(id), c); await garder(id, c, t => ({ ...t, debut: t.debut || 0, fin: 0 }), true); ici(); });
  const finTour = () => enFile(async () => { const x = coffre.trouver(id); if (!x) return; const t = Date.now(); b.arreter(); await changer(x, { dernier: t, tours: K.toursDe(x).map(u => u.debut && !u.fin ? { ...u, fin: t } : u) }); ici(); });
  const finir = () => enFile(async () => { const x = coffre.trouver(id); if (!x) return; const t = Date.now(); b.arreter(); await changer(x, { fin: t, tours: K.toursDe(x).map(u => u.debut && !u.fin ? { ...u, fin: t } : u) }); nav.bilan(id); });
  const tourVuFini = tours.find(t => t.cle === vu && t.fin > 0);
  const menu = () => panneau(X.laCompetition, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); panneauCompetition('infos', { existante: coffre.trouver(id) ?? s }, ici); } } }, h('span.lib', X.infos), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); panneauDouleur(id); } } }, h('span.lib', S.noterDouleur), h('span.val', '›')),
    tourVuFini && !enCours && h('button.ligne', { on: { click: () => { fermer(); void commencer(vu); } } }, h('span.lib', X.reprendreTour), h('span.val', X.toursCourt[vu])),
    enCours && h('button.ligne', { on: { click: () => { fermer(); void finir(); } } }, h('span.lib', X.fin), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); panneau(X.abandonner, f2 => [h('p', { style: 'margin:0;line-height:1.45' }, X.abandonnerAide),
      h('button.btn.danger', { on: { click: async () => { b.arreter(); await supprimer(avecSeance(coffre.trouver(id) ?? s, [], coffre.liste('douleur'))); f2(); nav.retour(); } } }, S.abandonnerOui)]); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, X.abandonner)))]);
  afficher(racine, h('section.ecran.seance', { 'data-ecran': `en-cours:${id}` },
    b.el,
    h('div.contenu', { style: 'gap:10px' }, segTours(s, vu, ici),
      !enCours && h('p.petit', { style: 'margin:0' }, X.entreTours),
      ...corpsTour(s, vu, { direct: true, ici, essai: () => { if (monReglage('reposComp')) { preparerSon(); b.lancer(reposParDefaut('competition') * 60_000); } } }),
      ligneClassement(id)),
    h('div.bas.rangee', b.repos,
      enCours ? h('button.btn.douleur', { on: { click: () => panneauDouleur(id) } }, picto(ICO.eclair, { taille: 18, plein: true, trait: 1.5 }), S.douleur) : h('button.btn', { class: suivant ? '' : 'principal', on: { click: finir } }, X.fin),
      enCours ? h('button.btn.principal', { on: { click: finTour } }, X.finTour) : suivant && h('button.btn.principal', { on: { click: () => commencer(suivant) } }, X.debutTour(X.toursCourt[suivant])))));
}

/** Les tours, après coup : mêmes blocs, et les heures de chaque tour. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function ecranTours(racine, id, retour) {
  const s = coffre.trouver(id);
  if (!s || lire(s, 'supprime', false)) { retour(); return; }
  const ici = () => { if (document.querySelector(`[data-ecran="tours:${id}"]`)) ecranTours(racine, id, retour); };
  const vu = tourVu(s), t = K.toursDe(s).find(x => x.cle === vu);
  const partir = () => { /** @type {HTMLElement|null} */ (document.activeElement)?.blur(); void enFile(async () => retour()); };
  afficher(racine, h('section.ecran', { 'data-ecran': `tours:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: partir } }, '‹'), h('div.titres', h('h1', nomCompetition(s)), h('span.sous-titre', `${X.resultats} · ${X.formats[K.formatDe(s)].toLowerCase()}`))),
    h('div.contenu', segTours(s, vu, ici),
      h('div.lignes', h('button.ligne', { 'data-nom': 'heures-tour', on: { click: () => panneauHeures(coffre.trouver(id) ?? s, vu, ici) } }, h('span.lib', X.heures, h('span.petit', X.heuresAide)), h('span.val', t?.debut && t.fin ? X.tourDe(heure(t.debut), heure(t.fin)) : X.heuresVides), h('span.val', '›'))),
      ...corpsTour(s, vu, { direct: false, ici }), ligneClassement(id)),
    h('div.bas', h('button.btn.principal', { on: { click: partir } }, T.enregistrer))));
}

/**
 * Une compétition passée : tout se relit et se modifie.
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 */
export function ficheCompetition(racine, id, retour) {
  const s = coffre.trouver(id);
  if (!s || lire(s, 'supprime', false)) { retour(); return; }
  const ici = () => ficheCompetition(racine, id, retour);
  const f = K.formatDe(s), tours = K.toursDe(s).filter(K.tourRempli);
  const douleurs = coffre.liste('douleur').filter(d => lire(d, 'seance') === id);
  const objs = lire(s, 'objectifs', /** @type {string[]} */ ([])).map(i => coffre.trouver(i)).filter(o => o && !lire(o, 'supprime', false)).map(o => /** @type {Element} */ (o));
  const modifierTours = (/** @type {CleTour} */ c) => { sessionStorage.setItem(cleVue(id), c); ecranTours(racine, id, ici); };
  const cleM = `competition:${id}`;
  const menu = () => panneau(X.laCompetition, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); panneauCompetition('infos', { existante: coffre.trouver(id) ?? s }, ici); } } }, h('span.lib', X.infos), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); ecranTours(racine, id, ici); } } }, h('span.lib', X.modifierTours), h('span.val', '›')),
    h('button.ligne', { role: 'switch', 'aria-checked': String(!estRetire(cleM)), on: { click: async () => { fermer(); await basculerMoment(cleM); ici(); } } }, h('span.lib', T.memoire.momentFort, h('span.petit', T.memoire.momentFortAide)), h('span.val', estRetire(cleM) ? '☆' : '★')),
    h('button.ligne', { on: { click: async () => { fermer(); const r = await supprimer(avecSeance(coffre.trouver(id) ?? s, [], coffre.liste('douleur'))); retour(); message(X.supprimee, { annuler: async () => { await r(); retour(); } }); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, X.supprimer)))]);
  /** @param {Tour} t */
  const carteTour = (t) => h('button.carte.carte-sujet', { 'data-nom': `tour-${t.cle}`, on: { click: () => modifierTours(t.cle) } },
    h('span.ligne-titre-carte', h('b', X.tours[t.cle]), h('span.petit', t.debut && t.fin ? X.tourDe(heure(t.debut), heure(t.fin)) : ''), h('span.fleche', '›')),
    phraseTour(t, f) && h('span', { style: 'white-space:pre-line;font-size:calc(15px*var(--t));line-height:1.45' }, phraseTour(t, f, K.baremeDe(s))),
    f === 'bloc' && h('span.pastilles-comp', ...t.lignes.map((l, i) => { const c = K.compteLigne(l); return h('span.etat-comp', { class: c.top ? 'top' : c.zone ? 'zone' : '', 'aria-label': X.ligneBloc(i + 1, c.essais, c.zone, c.top) }, `${i + 1}${c.essais ? ` · ${c.top || c.essais}` : ''}`); })));
  const debut = Number(lire(s, 'debut', 0)), duree = K.dureeTours(s);
  afficher(racine, h('section.ecran', { 'data-ecran': `competition:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', X.titre), h('button.icone', { 'aria-label': X.laCompetition, on: { click: menu } }, '⋯')),
    h('div.contenu',
      h('section.entete-act.competition',
        h('span.petit', [date(debut, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), String(lire(s, 'lieu', ''))].filter(Boolean).join(' · ')),
        h('b.titre-act', nomCompetition(s)),
        h('span.petit', [X.formats[f], String(lire(s, 'categorie', '')), duree ? hm(duree) : '', lire(s, 'effort', 0) ? T.journal.effortSur10(Number(lire(s, 'effort', 0))) : '', estRetire(cleM) ? '' : `★ ${T.carnet.momentFort}`].filter(Boolean).join(' · '))),
      lire(s, 'finAuto', false) && h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.finAuto)),
      ligneClassement(id),
      ...tours.map(carteTour),
      h('button.btn.tonal', { 'data-nom': 'modifier-tours', on: { click: () => ecranTours(racine, id, ici) } }, tours.length ? X.modifierTours : X.creer),
      objs.length > 0 && h('div.lignes', ...objs.map(o => h('button.ligne', { on: { click: () => ficheObjectif(racine, o.id, ici) } }, h('span.losange', '◎'), h('span.lib', String(lire(o, 'titre', '')), h('span.petit', X.sert.toLowerCase())), h('span.val', '›')))),
      h('section.carte', { style: 'gap:4px' }, h('div.ligne-titre-carte', h('b', douleurs.length ? S.douleur : T.journal.aucuneDouleur), h('button.btn.ajout.petit-btn', { 'aria-label': T.journal.plusDouleur, on: { click: () => panneauDouleur(id, ici, Number(lire(s, 'fin', 0)) || debut) } }, '+')),
        ...douleurs.map(d => h('span', { style: 'font-size:calc(15px*var(--t))' }, `${zoneCote(d)} : ${lire(d, 'intensite', 0)}/10`))),
      h('button.carte-lien', { 'data-nom': 'vers-bilan', on: { click: () => ecranBilan(racine, id, ici) } }, h('span.corps', { style: 'gap:4px' }, h('b', X.bilan),
        lire(s, 'appris', '') && h('span', { style: 'font-size:calc(15px*var(--t))' }, h('span.petit', `${X.ressenti} : `), String(lire(s, 'appris', ''))), lire(s, 'prochaineFois', '') && h('span', { style: 'font-size:calc(15px*var(--t))' }, h('span.petit', T.journal.prochaine), String(lire(s, 'prochaineFois', ''))),
        !lire(s, 'bilanFait', false) && h('span.petit', { style: 'font-weight:700;color:var(--action-texte)' }, T.journal.aCompleter)), h('span.fleche', '›')))));
}

/** Les résultats dans le bilan : une ligne par tour. @param {string} id */
export function carteResultatsComp(id) {
  const s = coffre.trouver(id);
  const l = s ? K.toursDe(s).filter(K.tourRempli).map(t => [X.tours[t.cle], phraseTour(t, K.formatDe(s), K.baremeDe(s))]).filter(x => x[1]) : [];
  return h('section.carte', { 'data-nom': 'resultats-comp', style: 'gap:6px' }, h('h2', X.resultats), ...(l.length ? l.map(([a, b]) => h('div', { style: 'font-size:calc(15px*var(--t));line-height:1.4' }, h('b', `${a} : `), b)) : [h('span.petit', X.aucunResultat)]));
}

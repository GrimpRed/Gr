// Mon jour (D3 modifiée du 20/12, Q238, K2) : la première ligne de Plan.
// Nuit (qualité 1 à 5, heures facultatives), forme en 5 niveaux à batterie, douleur.
// Noté une fois par jour, repris par ▶ et le bilan. Tout est facultatif (santé, D3).

import { h, panneau, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, monCarnet, proprietaire } from '../session.js';
import { lire } from '../noyau/modele.js';
import { ICO } from './tuiles.js';
import { panneauDouleur } from './seance.js';
import { douleursActuelles } from '../noyau/calculs.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

const J = T.jour;

import { FORME } from '../noyau/forme.js';
import { lireSommeil } from '../noyau/sommeil.js';
import { lirePresse } from '../adaptateurs/presse.js';
import { affiche } from './plancommun.js';
export { FORME };

const SVG = 'http://www.w3.org/2000/svg';
/** Dessin de batterie (forme du jour). @param {number} remplissage */
export function batterie(remplissage) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('width', '26'); s.setAttribute('height', '14'); s.setAttribute('viewBox', '0 0 26 14'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('fill', 'none');
  s.innerHTML = `<rect x="1" y="1" width="21" height="12" rx="3" stroke="currentColor" stroke-width="1.8"/><rect x="23" y="4.5" width="2" height="5" rx="1" fill="currentColor"/><rect x="3.5" y="3.5" width="${Math.max(0, Math.min(17, Number(remplissage) || 0))}" height="7" rx="1.5" fill="currentColor"/>`;
  return s;
}

const deux = (/** @type {number} */ n) => String(n).padStart(2, '0');
/** La clé d'un jour, heure locale : AAAA-MM-JJ. @param {number} [t] */
export function cleDuJour(t = Date.now()) { const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`; }

/** L'élément « jour » d'une date, s'il existe. @param {string} cle */
export function jourDe(cle) {
  return coffre.liste('jour').filter(j => j.carnet === monCarnet() && lire(j, 'date', '') === cle)
    .sort((a, b) => a.id.localeCompare(b.id))[0];
}

/** Note des valeurs de Mon jour (crée l'élément du jour au besoin). @param {string} cle @param {Record<string, unknown>} valeurs */
export async function noterJour(cle, valeurs) {
  const j = jourDe(cle);
  if (j) await changer(j, valeurs); else await ajouter('jour', { date: cle, ...valeurs });
}

/** Forme du jour (1 à 5), ou 0. @param {string} [cle] */
export function formeDu(cle = cleDuJour()) { const j = jourDe(cle); return j ? Number(lire(j, 'forme', 0)) : 0; }

/** Rond de forme (batterie sur la couleur du niveau). @param {number} n */
export const rondForme = (n) => h('span.pastille-forme', { style: `background:${FORME[n - 1].fond}` }, batterie(FORME[n - 1].w));

/** Les 5 boutons de forme. @param {number} choisie @param {(n: number) => void} choisir */
export function boutonsForme(choisie, choisir) {
  return h('div.boites.formes5', { role: 'radiogroup', 'aria-label': J.forme },
    ...FORME.map((f, i) => h('button.boite.forme', { role: 'radio', 'aria-checked': String(choisie === i + 1), class: choisie === i + 1 ? 'choisi' : '',
      style: `background:${f.fond};border-color:${f.fond};color:#fff`, on: { click: () => choisir(choisie === i + 1 ? 0 : i + 1) } },
      batterie(f.w), h('span', J.formes[/** @type {'1'} */ (String(i + 1))]))));
}

/** Panneau « Forme » d'un jour. @param {string} cle @param {() => void} apres */
export function panneauForme(cle, apres) {
  panneau(J.forme, fermer => [
    h('p.aide', J.formeAide),
    boutonsForme(formeDu(cle), async n => { await noterJour(cle, { forme: n || 0 }); fermer(); apres(); })
  ]);
}

/** Panneau « Nuit » d'un jour : qualité 1 à 5, heures facultatives. @param {string} cle @param {() => void} apres */
export function panneauNuit(cle, apres) {
  const j = jourDe(cle);
  let q = j ? Number(lire(j, 'nuit', 0)) : 0;
  const heures = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'decimal', maxlength: 5, placeholder: '7,5', value: j && lire(j, 'heures', '') ? String(lire(j, 'heures', '')).replace('.', ',') : '', 'aria-label': J.heures }));
  const boites = h('div.boites', { role: 'radiogroup', 'aria-label': J.qualite, style: 'grid-template-columns:repeat(5,1fr)' });
  const dessiner = () => boites.replaceChildren(...[1, 2, 3, 4, 5].map(n => h('button.boite', { role: 'radio', 'aria-checked': String(q === n), 'aria-pressed': String(q === n), 'aria-label': J.qualites[n - 1], style: 'flex-direction:column;min-height:56px;gap:2px',
    on: { click: () => { q = q === n ? 0 : n; dessiner(); } } }, h('b', { style: 'font-size:calc(18px*var(--t))' }, String(n)), h('span', { style: 'font-size:calc(12px*var(--t));font-weight:600' }, J.qualitesCourt[n - 1]))));
  dessiner();
  const err = h('p.erreur', { role: 'alert' }), suite = h('div', { role: 'status', style: 'display:flex;flex-direction:column;gap:8px' });
  // 1.5 (Q431) : le sommeil copié par le raccourci « Sommeil » ; il remplit la case, rien n'est gardé avant « Enregistrer »
  const poser = (/** @type {string} */ texte) => {
    const s = lireSommeil(texte);
    if (!s) { suite.replaceChildren(h('p.petit', { style: 'margin:0' }, T.coller.pasSommeil)); return; }
    heures.value = String(s.heures).replace('.', ','); err.textContent = '';
    suite.replaceChildren(h('p.petit', { style: 'margin:0' }, T.coller.lu(s.texte)), ...(s.date && s.date !== cle ? [h('div.rappel', { style: 'padding:10px 12px' }, h('span', T.coller.autreJour(new Date(`${s.date}T12:00`).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }))))] : []));
  };
  const coller = async () => {
    const t = await lirePresse();
    if (t !== null) { poser(t); return; }
    const champ = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 200, 'aria-label': T.coller.champ, autocomplete: 'off', on: { input: () => poser(champ.value) } }));
    suite.replaceChildren(); suite.before(h('label.champ', T.coller.refuse, champ)); champ.focus();
  };
  panneau(J.nuit, fermer => [
    h('span.etiquette', J.qualite), boites,
    h('label.champ', J.heuresFacultatif, heures),
    affiche('sante') && h('button.btn.moyen', { 'data-nom': 'coller-sante', on: { click: coller } }, T.coller.bouton), suite,
    err,
    h('button.btn.principal', { on: { click: async () => {
      const t = heures.value.trim().replace(',', '.');
      const n = t ? Number(t) : 0;
      if (t && (!Number.isFinite(n) || n < 0 || n > 24)) { err.textContent = J.heuresFausses; return; }
      await noterJour(cle, { nuit: q, heures: n || 0 });
      fermer(); apres();
    } } }, T.enregistrer)
  ]);
}

/**
 * La carte « Mon jour » : trois cases Nuit · Forme · Douleur.
 * @param {() => void} redessiner
 */
export function carteMonJour(redessiner) {
  const cle = cleDuJour();
  const j = jourDe(cle);
  const nuit = j ? Number(lire(j, 'nuit', 0)) : 0;
  const heures = j ? Number(lire(j, 'heures', 0)) : 0;
  const forme = j ? Number(lire(j, 'forme', 0)) : 0;
  const douleurs = douleursActuelles(coffre.liste('douleur').filter(d => d.carnet === monCarnet()));
  const case_ = (/** @type {string} */ nom, /** @type {Node|string} */ valeur, /** @type {string} */ sous, /** @type {() => void} */ f, /** @type {string} */ aria) =>
    h('button.case-jour', { 'aria-label': aria, on: { click: f } }, h('span.valeur-jour', valeur), h('span.nom-jour', sous || nom));
  const d0 = douleurs[0];
  return h('section.mon-jour', { 'aria-label': J.titre },
    h('div.tete-mon-jour', h('b', J.titre), h('span.petit', J.facultatif)),
    h('div.cases-jour',
      case_(J.nuit, nuit ? h('span', picto(PICTOS.lune, { taille: 15 }), heures ? ` ${String(heures).replace('.', ',')} h` : ` ${nuit}/5`) : '+', nuit ? (heures ? `${J.nuit} ${nuit}/5` : J.nuit) : J.nuit,
        () => panneauNuit(cle, redessiner), nuit ? J.nuitNotee(nuit, heures) : J.noterNuit),
      case_(J.forme, forme ? rondForme(forme) : '+', forme ? J.formes[/** @type {'1'} */ (String(forme))] : J.forme,
        () => panneauForme(cle, redessiner), forme ? `${J.forme} : ${J.formes[/** @type {'1'} */ (String(forme))]}` : J.noterForme),
      case_(J.douleur, d0 ? h('span.douleur-jour', picto(ICO.eclair, { taille: 15, plein: true, trait: 1.2 }), ` ${Number(lire(d0, 'intensite', 0))}`) : J.aucune,
        d0 ? `${T.seance.zones[/** @type {'doigts'} */ (String(lire(d0, 'zone', 'autre')))]}${douleurs.length > 1 ? ` +${douleurs.length - 1}` : ''}` : J.douleurPlus,
        () => panneauDouleur('', redessiner), d0 ? J.douleursActuelles(douleurs.length) : T.seance.noterDouleur)),
    optionsJour().length > 0 && h('div.options-jour', ...optionsJour().map(k => puceOption(k, cle, redessiner))));
}

/** 1.1 (Q238) : ce que l'athlète suit en plus, éteint par défaut. */
export const OPTIONS = /** @type {const} */ (['fc', 'poids', 'motivation', 'stress', 'cycle']);
const monProfil = () => coffre.liste('profil').find(p => p.carnet === proprietaire());
/** @returns {string[]} */
export function optionsJour() { const p = monProfil(); const l = p ? lire(p, 'optionsJour', /** @type {string[]} */ ([])) : []; return OPTIONS.filter(k => l.includes(k)); }
const champDe = (/** @type {string} */ k) => k === 'cycle' ? 'regles' : k;
const nomOption = (/** @type {string} */ k) => J.opts[/** @type {'fc'} */ (k)][0];

/** Premier jour des dernières règles notées → jour du cycle aujourd'hui (0 : rien de noté depuis 60 jours). */
export function debutDeCycle() {
  const l = coffre.liste('jour').filter(j => j.carnet === monCarnet() && lire(j, 'regles', false)).map(j => String(lire(j, 'date', ''))).filter(d => d <= cleDuJour()).sort();
  if (!l.length) return 0;
  const t = (/** @type {string} */ d) => new Date(`${d}T12:00`).getTime();
  let i = l.length - 1;
  while (i > 0 && Math.round((t(l[i]) - t(l[i - 1])) / 86_400_000) <= 2) i--;
  const n = Math.round((t(cleDuJour()) - t(l[i])) / 86_400_000) + 1;
  return n <= 60 ? n : 0;
}

/** Une puce « FC 52 », « Stress + » : un toucher note la valeur du jour. @param {string} k @param {string} cle @param {() => void} apres */
function puceOption(k, cle, apres) {
  const j = jourDe(cle);
  const v = j ? lire(j, champDe(k), 0) : 0;
  const nom = nomOption(k);
  const texte = k === 'cycle' ? `${J.reglesAujourdhui}${v ? ' ✓' : ' +'}` : `${nom} ${v ? `${String(v).replace('.', ',')}${k === 'poids' ? ' kg' : k === 'fc' ? '' : '/5'}` : '+'}`;
  return h('button.puce-option', { 'data-nom': `option-${k}`, class: v ? 'notee' : '', 'aria-label': J.noterOption(nom), on: { click: async () => {
    if (k === 'cycle') { await noterJour(cle, { regles: !v }); apres(); return; }
    panneauOption(k, cle, apres);
  } } }, texte);
}

/** Noter une option (échelle de 1 à 5, ou un nombre). @param {string} k @param {string} cle @param {() => void} apres */
function panneauOption(k, cle, apres) {
  const j = jourDe(cle);
  const v = j ? Number(lire(j, k, 0)) : 0;
  const [nom, aide] = J.opts[/** @type {'fc'} */ (k)];
  panneau(nom, fermer => {
    const garder = async (/** @type {number} */ n) => { await noterJour(cle, { [k]: n }); fermer(); apres(); };
    if (k === 'motivation' || k === 'stress') return [h('p.aide', aide), h('div.boites', { role: 'radiogroup', 'aria-label': nom, style: 'grid-template-columns:repeat(5,1fr)' }, ...[1, 2, 3, 4, 5].map(n => h('button.boite', { role: 'radio', 'aria-checked': String(v === n), 'aria-pressed': String(v === n), style: 'min-height:52px;font-size:calc(18px*var(--t))', on: { click: () => garder(v === n ? 0 : n) } }, String(n))))];
    const [min, max] = k === 'fc' ? [25, 220] : [20, 250];
    const el = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'decimal', maxlength: 6, value: v ? String(v).replace('.', ',') : '', 'aria-label': nom }));
    const err = h('p.erreur', { role: 'alert' });
    return [h('label.champ', `${nom} · ${aide}`, el), err, h('button.btn.principal', { on: { click: () => { const n = Number(el.value.trim().replace(',', '.')); if (!el.value.trim()) { void garder(0); return; } if (!Number.isFinite(n) || n < min || n > max) { err.textContent = J.valeurFausse(min, max); return; } void garder(k === 'fc' ? Math.round(n) : Math.round(n * 10) / 10); } } }, T.enregistrer)];
  });
}

/** Choisir ce qu'on suit dans Mon jour. @param {() => void} apres */
export function panneauOptions(apres) {
  panneau(J.optionsTitre, fermer => {
    const zone = h('div.lignes');
    const d = () => zone.replaceChildren(...OPTIONS.map(k => { const on = optionsJour().includes(k); return h('button.ligne', { role: 'switch', 'aria-checked': String(on), on: { click: async () => {
      const l = on ? optionsJour().filter(x => x !== k) : [...optionsJour(), k];
      const p = monProfil();
      if (p) await changer(p, { optionsJour: l }); else await ajouter('profil', { optionsJour: l });
      d();
    } } }, h('span.lib', nomOption(k), h('span.petit', J.opts[k][1])), h('span.interrupteur', { 'aria-hidden': 'true', 'aria-checked': String(on) })); }));
    d();
    return [h('p.aide', J.optionsAide), zone, h('button.btn.principal', { on: { click: () => { fermer(); apres(); } } }, T.enregistrer)];
  });
}

/**
 * Le signe de Mon jour dans le fil du Carnet (Q260) : nuit, forme, douleur en petits signes.
 * @param {string} cle
 * @param {Element[]} douleursDuJour
 */
export function signesDuJour(cle, douleursDuJour) {
  const j = jourDe(cle);
  const nuit = j ? Number(lire(j, 'nuit', 0)) : 0;
  const forme = j ? Number(lire(j, 'forme', 0)) : 0;
  const dmax = Math.max(0, ...douleursDuJour.map(d => Number(lire(d, 'intensite', 0))));
  if (!nuit && !forme && !douleursDuJour.length) return null;
  return h('span.signes-jour', { 'aria-label': J.signes(nuit, forme, douleursDuJour.length) },
    nuit ? h('span.signe', picto(PICTOS.lune, { taille: 13 }), String(nuit)) : null,
    forme ? h('span.signe.rond', { style: `background:${FORME[forme - 1].fond}` }) : null,
    douleursDuJour.length ? h('span.signe.douleur', picto(ICO.eclair, { taille: 13, plein: true, trait: 1.2 }), String(dmax)) : null);
}

/**
 * « Genou gauche », ou la zone seule : une douleur reprise de Grimpe n'a pas de côté (B24, 1.0.3),
 * et « les deux » ne se dit pas dans une liste.
 * @param {Element} d une douleur
 */
export function zoneCote(d) {
  const zone = T.seance.zones[/** @type {'doigts'} */ (String(lire(d, 'zone', 'autre')))] ?? T.seance.zones.autre;
  const c = String(lire(d, 'cote', ''));
  const cote = c === 'deux' ? '' : T.seance.cotes[/** @type {'gauche'} */ (c)] ?? '';
  return cote ? `${zone} ${cote.toLowerCase()}` : zone;
}

/** @param {string} id d'une douleur @param {() => void} apres */
export function panneauEncoreMal(id, apres) {
  const d = coffre.trouver(id);
  if (!d) return;
  const zone = T.seance.zones[/** @type {'doigts'} */ (String(lire(d, 'zone', 'autre')))];
  panneau(J.encoreMal(zone.toLowerCase()), fermer => [
    h('p.aide', J.encoreMalAide(zoneCote(d), Number(lire(d, 'intensite', 0)))),
    h('button.btn', { on: { click: async () => { await changer(d, { passee: true }); fermer(); apres(); } } }, J.cestPasse),
    h('span.etiquette', J.ouiCombien),
    h('div.boites.intensite', { style: 'grid-template-columns:repeat(11,1fr);gap:3px' },
      ...Array.from({ length: 11 }, (_, i) => h('button.boite', { style: 'padding:0', on: { click: async () => {
        await ajouter('douleur', { seance: '', zone: lire(d, 'zone', 'autre'), cote: lire(d, 'cote', ''), intensite: i, heure: Date.now(), suiviDe: d.id });
        fermer(); apres();
      } } }, String(i))))
  ]);
}

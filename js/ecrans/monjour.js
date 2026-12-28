// Mon jour (D3 modifiée du 20/12, Q238, K2) : la première ligne de Plan.
// Nuit (qualité 1 à 5, heures facultatives), forme en 5 niveaux à batterie, douleur.
// Noté une fois par jour, repris par ▶ et le bilan. Tout est facultatif (santé, D3).

import { choixDetail, nomPrecis } from './zones.js';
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
    on: { click: () => { q = q === n ? 0 : n; dessiner(); } } }, h('b', { style: 'font-size:calc(18px*var(--t))' }, String(n)), h('span', { style: 'font-size:calc(13px*var(--t));font-weight:600' }, J.qualitesCourt[n - 1]))));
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
 * « Mon jour » sur une ligne (1.5.2, R27, Red) : Nuit et Forme, notées d'un toucher ; ⋯ pour la douleur et ce qu'on suit en plus.
 * @param {() => void} redessiner
 */
export function carteMonJour(redessiner) {
  const cle = cleDuJour();
  const j = jourDe(cle);
  const nuit = j ? Number(lire(j, 'nuit', 0)) : 0;
  const heures = j ? Number(lire(j, 'heures', 0)) : 0;
  const forme = j ? Number(lire(j, 'forme', 0)) : 0;
  const case_ = (/** @type {() => void} */ f, /** @type {string} */ aria, /** @type {Array<Node|string|false>} */ ...dedans) =>
    h('button.case-jour', { 'aria-label': aria, on: { click: f } }, ...dedans);
  return h('section.mon-jour', { 'aria-label': J.titre },
    case_(() => panneauNuit(cle, redessiner), nuit || heures ? J.nuitNotee(nuit, heures) : J.noterNuit,
      picto(PICTOS.lune, { taille: 18 }), ...(heures ? [h('b', `${String(heures).replace('.', ',')} h`), nuit > 0 && h('span', `${nuit}/5`)] : nuit ? [h('span', J.nuit), h('b', `${nuit}/5`)] : [h('span', J.nuit), h('b', '+')])),
    case_(() => panneauForme(cle, redessiner), forme ? `${J.forme} : ${J.formes[/** @type {'1'} */ (String(forme))]}` : J.noterForme,
      ...(forme ? [rondForme(forme), h('b', J.formes[/** @type {'1'} */ (String(forme))])] : [batterie(9), h('span', J.forme), h('b', '+')])),
    h('button.case-jour.plus', { 'aria-label': J.plus, 'data-nom': 'plus-jour', on: { click: () => panneauPlus(redessiner) } }, '⋯'));
}

/** Le ⋯ de Mon jour : la douleur, puis les options allumées. @param {() => void} redessiner */
function panneauPlus(redessiner) {
  const cle = cleDuJour();
  const douleurs = douleursActuelles(coffre.liste('douleur').filter(d => d.carnet === monCarnet()));
  const rouvrir = () => { redessiner(); panneauPlus(redessiner); };
  panneau(J.plusTitre, fermer => [
    h('div.lignes.options-jour',
      h('button.ligne', { 'data-nom': 'douleur-jour', 'aria-label': T.seance.noterDouleur, on: { click: () => { fermer(); panneauDouleur('', redessiner); } } },
        picto(ICO.eclair, { taille: 20 }), h('span.lib', J.douleur, douleurs.length > 0 && h('span.petit', douleurs.map(d => `${zoneCote(d)} ${Number(lire(d, 'intensite', 0))}/10`).join(' · '))), h('span.val', '+')),
      ...optionsJour().map(k => ligneOption(k, cle, fermer, rouvrir))),
    h('button.btn', { 'data-nom': 'choisir-options', on: { click: () => { fermer(); panneauOptions(rouvrir); } } }, J.choisirOptions)
  ]);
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

/** Une ligne « FC au repos 52 », « Stress + » : un toucher note la valeur du jour. @param {string} k @param {string} cle @param {() => void} fermer @param {() => void} apres */
function ligneOption(k, cle, fermer, apres) {
  const j = jourDe(cle);
  const v = j ? lire(j, champDe(k), 0) : 0;
  const nom = nomOption(k);
  const valeur = k === 'cycle' ? (v ? '✓' : '+') : v ? `${String(v).replace('.', ',')}${k === 'poids' ? ' kg' : k === 'fc' ? '' : '/5'}` : '+';
  return h('button.ligne', { 'data-nom': `option-${k}`, 'aria-label': J.noterOption(nom), on: { click: async () => {
    fermer();
    if (k === 'cycle') { await noterJour(cle, { regles: !v }); apres(); return; }
    panneauOption(k, cle, apres);
  } } }, h('span.lib', k === 'cycle' ? J.reglesAujourdhui : nom), h('b.val', valeur));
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
  const heures = j ? Number(lire(j, 'heures', 0)) : 0;
  const dmax = Math.max(0, ...douleursDuJour.map(d => Number(lire(d, 'intensite', 0))));
  if (!nuit && !heures && !forme && !douleursDuJour.length) return null;
  return h('span.signes-jour', { 'aria-label': J.signes(nuit, forme, douleursDuJour.length) },
    heures || nuit ? h('span.signe', picto(PICTOS.lune, { taille: 15, trait: 2.2 }), heures ? `${String(heures).replace('.', ',')} h` : `${nuit}/5`) : null,
    forme ? h('span.signe', rondForme(forme), J.formes[/** @type {'1'} */ (String(forme))]) : null,
    douleursDuJour.length ? h('span.signe.douleur', picto(ICO.eclair, { taille: 13, plein: true, trait: 1.2 }), String(dmax)) : null);
}

/**
 * « Genou gauche », ou la zone seule : une douleur reprise de Grimpe n'a pas de côté (B24, 1.0.3),
 * et « les deux » ne se dit pas dans une liste.
 * @param {Element} d une douleur
 */
export function zoneCote(d) {
  const zone = nomPrecis(String(lire(d, 'zone', 'autre')), String(lire(d, 'detail', '')));
  const c = String(lire(d, 'cote', ''));
  const cote = c === 'deux' ? '' : T.seance.cotes[/** @type {'gauche'} */ (c)] ?? '';
  return cote ? `${zone} ${cote.toLowerCase()}` : zone;
}

/** @param {string} id d'une douleur @param {() => void} apres */
export function panneauEncoreMal(id, apres) {
  const d = coffre.trouver(id);
  if (!d) return;
  const z = String(lire(d, 'zone', 'autre')), v = { zone: z, detail: String(lire(d, 'detail', '')) }, zone = nomPrecis(z, v.detail);
  // 1.9 (PR13) : dire maintenant quel doigt ; la douleur continue, elle ne repart pas de zéro
  const detail = h('div'), dessiner = () => detail.replaceChildren(choixDetail(v, dessiner) ?? '');
  if (!v.detail) dessiner();
  panneau(J.encoreMal(zone.toLowerCase()), fermer => [
    h('p.aide', J.encoreMalAide(zoneCote(d), Number(lire(d, 'intensite', 0)))),
    h('button.btn', { on: { click: async () => { await changer(d, { passee: true }); fermer(); apres(); } } }, J.cestPasse),
    detail, h('span.etiquette', J.ouiCombien),
    h('div.boites.intensite', { style: 'grid-template-columns:repeat(11,1fr);gap:3px' },
      ...Array.from({ length: 11 }, (_, i) => h('button.boite', { style: 'padding:0', on: { click: async () => {
        await ajouter('douleur', { seance: '', zone: lire(d, 'zone', 'autre'), cote: lire(d, 'cote', ''), ...(v.detail ? { detail: v.detail } : {}), intensite: i, heure: Date.now(), suiviDe: d.id });
        fermer(); apres();
      } } }, String(i))))
  ]);
}

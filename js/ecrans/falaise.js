// La falaise (Gᴿ 1.2, D15 précisée ; toile pages 21, S4, et 25, Out4 ; Q239, Q256, Q352 à Q360).
// - les sites et leur topo (secteurs, voies et blocs), la fiche d'une voie, le partage en clair ;
// - la séance en falaise : secteur, projets en tête, ✓ · sec · ✗, point haut, tête ou moulinette, voie sur place ;
// - « à vue ou flash ? » au premier essai réussi (Q353), le bilan de la journée (Q358).
// Une voie ou un bloc de falaise est une « ligne » ; ses passages la désignent par « bloc », comme en salle.

import { carteCourbe, carteMethode, ecrirePhrase, lignePhrase, lignesJours, methodeEnSeance, phraseHaut as direPointHaut, rangeeMouvements } from './projet.js';
import { seNote } from '../noyau/projet.js';
import { h, afficher, fermerRond, panneau, message, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import { finDe } from '../noyau/calculs.js';
import * as coffre from '../stockage/coffre.js';
import * as fichiers from '../adaptateurs/fichiers.js';
import { ajouter, changer, ensemble, monCarnet, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { avecSalle, avecSeance } from '../noyau/retirer.js';
import { fusionnerElement } from '../noyau/fusion.js';
import { COMMUNE, COTES_TOPO, INCLINAISONS, coteTopo } from '../noyau/echelles.js';
import { METEOS, ORIENTATIONS, PEAUX, ROCHERS, ROCHES, auPremierEssai, bilanLigne, exporterTopo, coteMax, estGrandeVoie, lireTopo, longueursDe, numeroDe } from '../noyau/falaise.js';
import { derniereNotee, ecranGrandeVoie, editeurLongueurs, notesLongueur, panneauCordee, resumeLongueurs } from './grandevoie.js';
import { affiche } from './plancommun.js';
import { crayon, ICO, section } from './tuiles.js';
import { nombres, roue } from './roue.js';
import { panneauEnGros } from './engros.js';
import { bande, carteAuProgramme, panneauDouleur, passagesDe, reposAuto, reposParDefaut } from './seance.js';
import { garderEveille } from '../adaptateurs/eveil.js';
import { preparerSon } from '../adaptateurs/son.js';
import { arreterComptes } from './programmeseance.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {'voie'|'bloc'} Sorte */
/** @typedef {'ok'|'sec'|'echec'} Resultat */

const F = T.falaise, X = T.seance;
const jma = (/** @type {number} */ t) => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: 'numeric' });
const iso = (/** @type {number} */ t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parOrdre = (/** @type {Element} */ a, /** @type {Element} */ b) => Number(lire(a, 'ordre', 0)) - Number(lire(b, 'ordre', 0)) || a.id.localeCompare(b.id);
const nomDe = (/** @type {Element|undefined} */ e) => e ? String(lire(e, 'nom', '')) : '';
/** @param {Element} l @returns {Sorte} */
export const sorteDe = (l) => String(lire(l, 'discipline', '')) === 'bloc' ? 'bloc' : 'voie';

/** Les sites, par ordre alphabétique. @param {boolean} [archives] avec ceux qui sont archivés */
export const mesSites = (archives = false) => coffre.liste('site').filter(s => archives || !lire(s, 'archive', false)).sort((a, b) => nomDe(a).localeCompare(nomDe(b), 'fr'));
/** @param {string} site */
const secteursDuSite = (site) => coffre.liste('secteur').filter(s => lire(s, 'salle', '') === site).sort(parOrdre);
/** Les lignes du topo, dans l'ordre où elles ont été encodées. @param {string} site @param {boolean} [retirees] */
const lignesDuSite = (site, retirees = false) => coffre.liste('ligne').filter(l => lire(l, 'salle', '') === site && Boolean(lire(l, 'archive', false)) === retirees).sort(parOrdre);
/** Mes passages, rangés par ligne. @returns {Map<string, Element[]>} */
function passagesParLigne() {
  /** @type {Map<string, Element[]>} */
  const m = new Map();
  for (const p of coffre.liste('passage')) if (p.carnet === monCarnet() && lire(p, 'falaise', false)) { const k = String(lire(p, 'bloc', '')); const l = m.get(k); if (l) l.push(p); else m.set(k, [p]); }
  return m;
}
/** @param {string} id */
const passagesLigne = (id) => coffre.liste('passage').filter(p => p.carnet === monCarnet() && lire(p, 'bloc', '') === id);
const projetDe = (/** @type {string} */ id) => coffre.liste('projet').find(p => p.carnet === monCarnet() && lire(p, 'bloc', '') === id);
/** @param {string} id @param {'actif'|'etoile'} k */
const marque = (id, k) => { const p = projetDe(id); return Boolean(p && lire(p, k, false)); };
/** @param {string} id @param {'actif'|'etoile'} k */
async function basculerMarque(id, k) { const p = projetDe(id); if (p) await changer(p, { [k]: !lire(p, k, false) }); else await ajouter('projet', { bloc: id, actif: false, etoile: false, [k]: true }); }

/** Nom d'une ligne : « Le Pilier », ou « 6b sans nom ». @param {Element} l */
export const nomLigne = (l) => nomDe(l) || `${lire(l, 'niveau', '') || '?'} ${F.sansNom}`;
/** La cote du topo sur fond de rocher. @param {Element} l */
const pastilleCote = (l) => h('span.cote-ligne', String(lire(l, 'niveau', '')) || '?');
/** « 28 m · dévers · 12 dégaines ». @param {Element} l */
const details = (l) => estGrandeVoie(l) ? resumeLongueurs(l) : [Number(lire(l, 'longueur', 0)) ? F.metres(Number(lire(l, 'longueur', 0))) : '', lire(l, 'inclinaison', '') ? INCLINAISONS[/** @type {'dalle'} */ (lire(l, 'inclinaison', ''))]?.nom.toLowerCase() ?? '' : '', Number(lire(l, 'degaines', 0)) ? F.nDegaines(Number(lire(l, 'degaines', 0))) : ''].filter(Boolean).join(' · ');
/** @param {Element} l @param {ReturnType<typeof bilanLigne>} b */
const phraseHaut = (l, b) => estGrandeVoie(l) || b.fait || !b.essais || !seNote(l) ? '' : b.style === 'moulinette' ? '' : b.pointHaut === 'top' ? F.pointTop : direPointHaut(b.pointHaut, l);
/** L'état d'une ligne, en un badge (un seul par ligne). @param {Element} l @param {ReturnType<typeof bilanLigne>} b */
function badge(l, b) {
  if (b.fait) return h('span.etat-ligne.ok', b.style ? F.etats[b.style] : T.grandeVoie.faite);
  if (marque(l.id, 'actif')) return h('span.etat-ligne.projet', F.projetJour(b.jours));
  if (b.style === 'moulinette') return h('span.etat-ligne.moulinette', F.etats.moulinette);
  if ('longueurs' in b && b.essais) return h('span.etat-ligne', `${b.longueurs?.mieux} / ${b.longueurs?.sur}`);
  if (b.essais) return h('span.etat-ligne', `✗ ${b.essais}`);
  return marque(l.id, 'etoile') ? h('span.etat-ligne.etoile', F.etoile) : null;
}
/**
 * Une ligne du topo, à toucher. @param {Element} l @param {Element[]} ps ses passages @param {() => void} f
 * @param {{choisie?: boolean, secteur?: string}} [o] secteur : son nom, quand la liste mélange les secteurs
 */
function boutonLigne(l, ps, f, o = {}) {
  const b = bilanLigne(l, ps);
  const sous = [o.secteur, details(l), phraseHaut(l, b) || (b.fait ? jma(b.quand) : b.essais ? '' : F.jamais[sorteDe(l)])].filter(Boolean).join(' · ');
  return h('button.ligne.ligne-topo', { 'aria-pressed': o.choisie === undefined ? undefined : String(o.choisie), on: { click: f } }, pastilleCote(l), h('span.lib', nomLigne(l), h('span.petit', sous)), badge(l, b));
}

/** Tout le carnet, avant de dire « premier essai » ou « jamais essayée » : une voie s'essaie sur plusieurs années (Q246). @param {HTMLElement} racine @param {() => void} suite */
function avecTout(racine, suite) {
  if (coffre.estToutOuvert()) return true;
  afficher(racine, h('section.ecran', h('div.verrou', h('p.aide', { role: 'status' }, T.attente))));
  coffre.toutOuvrir().then(suite);
  return false;
}

// ---------- Les sites ----------

/** Un site en une ligne (Outils › Mes lieux). @param {HTMLElement} racine @param {Element} s @param {() => void} ici */
export const ligneSite = (racine, s, ici) => h('div.carte-salle.carte-site', { class: lire(s, 'archive', false) ? 'archive' : '' },
  h('button.corps-salle', { on: { click: () => ficheSite(racine, s.id, ici) } }, h('b', nomDe(s)), h('span', resumeTopo(s, lignesDuSite(s.id)))),
  crayon(T.salles.modifierSalle(nomDe(s)), () => modifierSite(racine, s.id, ici)));
/** « calcaire · 3 secteurs · 41 voies ». @param {Element} s @param {Element[]} l */
function resumeTopo(s, l) {
  const n = secteursDuSite(s.id).length;
  return [lire(s, 'roche', '') ? F.roches[/** @type {'gres'} */ (lire(s, 'roche', ''))]?.toLowerCase() : '', n ? F.nSecteurs(n) : '', F.nLignes(l.filter(x => sorteDe(x) === 'voie').length, l.filter(x => sorteDe(x) === 'bloc').length)].filter(Boolean).join(' · ');
}

/** Un nouveau site : son nom, rien d'autre (aussi depuis ▶, sur place). @param {(site: Element) => void} fini */
export function nouveauSite(fini) {
  panneau(F.nouveauSite, fermer => {
    const nom = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 60, autocomplete: 'off' }));
    const err = h('p.erreur', { role: 'alert' });
    return [h('label.champ', F.nomSite, nom), err, h('p.petit', { style: 'margin:0' }, F.ajouterIci),
      h('button.btn.principal', { on: { click: async () => { if (!nom.value.trim()) { err.textContent = F.nomManque; return; } const s = await ajouter('site', { nom: nom.value.trim() }); fermer(); fini(s); } } }, F.creer)];
  });
}

/** Groupes repliés d'un site, gardés tant que l'app tourne. */
const REPLIES = new Set();
/** @type {Map<string, 'secteur'|'cote'|'miennes'>} */
const VUES = new Map();

/** La fiche d'un site : son topo (Out4). @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function ficheSite(racine, id, retour) {
  const site = coffre.trouver(id);
  if (!site || lire(site, 'supprime', false)) { retour(); return; }
  const ici = () => ficheSite(racine, id, retour);
  if (!avecTout(racine, ici)) return;
  const lignes = lignesDuSite(id), retirees = lignesDuSite(id, true), secteurs = secteursDuSite(id);
  const parLigne = passagesParLigne();
  const psDe = (/** @type {Element} */ l) => parLigne.get(l.id) ?? [];
  const sorties = coffre.liste('seance').filter(s => s.carnet === monCarnet() && lire(s, 'salle', '') === id).length;
  const bilans = new Map([...lignes, ...retirees].map(l => [l.id, bilanLigne(l, psDe(l))]));
  const faites = [...bilans.values()].filter(b => b.fait).length;
  const projets = lignes.filter(l => marque(l.id, 'actif') && !bilans.get(l.id)?.fait).length;
  const vue = VUES.get(id) ?? 'secteur';
  const nomSecteur = (/** @type {Element} */ l) => nomDe(coffre.trouver(String(lire(l, 'secteur', ''))));
  const ouvrir = (/** @type {Element} */ l) => () => ficheLigne(racine, l.id, ici);
  /** @param {string} cle @param {string} titre @param {string} sous @param {Element[]} l @param {boolean} [avecSecteur] */
  const groupe = (cle, titre, sous, l, avecSecteur) => {
    const k = `${id}:${cle}`, ouvert = !REPLIES.has(k);
    return h('section.groupe-blocs', h('button.tete-groupe', { 'aria-expanded': String(ouvert), on: { click: () => { if (ouvert) REPLIES.add(k); else REPLIES.delete(k); ici(); } } },
      h('span', { style: 'flex:1;text-align:left;display:flex;flex-direction:column' }, h('b', titre), sous && h('span.petit', sous)), h('span.petit', F.nLignes(l.filter(x => sorteDe(x) === 'voie').length, l.filter(x => sorteDe(x) === 'bloc').length)), h('span', { 'aria-hidden': 'true', style: 'width:14px' }, ouvert ? '▾' : '▸')),
      ouvert && l.length > 0 && h('div.lignes', ...l.map(x => boutonLigne(x, psDe(x), ouvrir(x), { secteur: avecSecteur ? nomSecteur(x) : '' }))));
  };
  /** @returns {Array<HTMLElement|null>} */
  const corps = () => {
    if (vue === 'secteur') {
      const sans = lignes.filter(l => !secteurs.some(s => s.id === lire(l, 'secteur', '')));
      return [...secteurs.map(s => groupe(s.id, nomDe(s), [Number(lire(s, 'approche', 0)) ? F.approcheN(Number(lire(s, 'approche', 0))) : '', lire(s, 'orientation', '') ? F.orientations[/** @type {'N'} */ (lire(s, 'orientation', ''))] : ''].filter(Boolean).join(' · '), lignes.filter(l => lire(l, 'secteur', '') === s.id))),
        sans.length ? (secteurs.length ? groupe('-', F.sansSecteur, '', sans) : h('div.lignes', ...sans.map(x => boutonLigne(x, psDe(x), ouvrir(x))))) : null];
    }
    if (vue === 'cote') {
      const cotes = [...new Set(lignes.map(l => `${sorteDe(l)}|${lire(l, 'niveau', '')}`))].sort((a, b) => { const [da, ca] = a.split('|'), [db, cb] = b.split('|'); const i = (/** @type {string} */ d, /** @type {string} */ c) => (d === 'bloc' ? 1000 : 0) + (c ? COTES_TOPO[/** @type {Sorte} */ (d)].indexOf(c) : 900); return i(da, ca) - i(db, cb); });
      const deux = new Set(lignes.map(sorteDe)).size > 1;
      return cotes.map(k => { const [d, c] = k.split('|'); return groupe(`cote:${k}`, `${deux ? `${F.titreLigne[/** @type {Sorte} */ (d)]} ` : ''}${c || F.sansCote}`, '', lignes.filter(l => sorteDe(l) === d && lire(l, 'niveau', '') === c), true); });
    }
    const m = lignes.filter(l => psDe(l).length || marque(l.id, 'actif') || marque(l.id, 'etoile'));
    const rang = (/** @type {Element} */ l) => marque(l.id, 'actif') && !bilans.get(l.id)?.fait ? 0 : marque(l.id, 'etoile') && !psDe(l).length ? 1 : 2;
    m.sort((a, b) => rang(a) - rang(b) || (bilans.get(b.id)?.dernier ?? 0) - (bilans.get(a.id)?.dernier ?? 0));
    return [m.length ? h('div.lignes', ...m.map(l => boutonLigne(l, psDe(l), ouvrir(l), { secteur: nomSecteur(l) }))) : h('p.aide', F.aucuneMienne)];
  };
  const infos = [Number(lire(site, 'approche', 0)) ? F.approcheN(Number(lire(site, 'approche', 0))) : '', lire(site, 'orientation', '') ? F.orientations[/** @type {'N'} */ (lire(site, 'orientation', ''))] : '', Number(lire(site, 'corde', 0)) ? F.cordeN(Number(lire(site, 'corde', 0))) : ''].filter(Boolean).join(' · ');
  const acces = String(lire(site, 'acces', ''));
  const plus = (/** @type {Sorte} */ d) => h('button.btn.ajout', { on: { click: () => panneauLigne({ site: id, sorte: d, secteur: secteurs.at(-1)?.id ?? '' }, ici) } }, F.plusLigne[d]);
  afficher(racine, h('section.ecran', { 'data-ecran': `site:${id}|${vue}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', nomDe(site)), h('button.icone', { 'aria-label': T.salles.modifierSalle(nomDe(site)), on: { click: () => modifierSite(racine, id, ici) } }, '⋯')),
    h('div.contenu',
      h('section.entete-salle.avec-graphe.carte-site', h('b', resumeTopo(site, lignes)), h('span', [F.sorties(sorties), F.nFaites(faites), F.nProjets(projets)].join(' · ')), infos && h('span', infos)),
      acces && h('div.rappel', { style: 'padding:10px 12px;gap:2px' }, h('b', F.acces), h('span', { style: 'white-space:pre-line' }, acces)),
      lignes.length > 0 && h('div.segments', { role: 'group', 'aria-label': F.ranger }, ...(/** @type {const} */ (['secteur', 'cote', 'miennes'])).map(k => h('button', { 'aria-pressed': String(vue === k), on: { click: () => { VUES.set(id, k); ici(); } } }, F.vues[k]))),
      !lignes.length && !secteurs.length && h('div.vide', picto(ICO.falaise, { taille: 28 }), h('strong', F.aucuneLigne), h('span', F.topoAide)),
      ...(lignes.length || secteurs.length ? corps() : []),
      vue === 'secteur' && h('button.btn.ajout.moyen', { on: { click: () => editeurSecteur(id, undefined, ici) } }, F.plusSecteur),
      retirees.length > 0 && section(`site:${id}:retirees`, F.retirees, T.salles.historiqueGarde(retirees.length), () => retirees.map(l => boutonLigne(l, psDe(l), ouvrir(l))))),
    h('div.bas.rangee', plus('voie'), plus('bloc'))));
}

/** Créer ou modifier un secteur. @param {string} site @param {Element|undefined} s @param {(s?: Element) => void} apres */
function editeurSecteur(site, s, apres) {
  const v = { orientation: s ? String(lire(s, 'orientation', '')) : '', approche: s ? Number(lire(s, 'approche', 0)) : 0 };
  panneau(s ? F.secteur : F.plusSecteur, fermer => {
    const nom = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 60, autocomplete: 'off', value: s ? nomDe(s) : '' }));
    const err = h('p.erreur', { role: 'alert' });
    const zone = h('div.lignes');
    const d = () => zone.replaceChildren(ligneApproche(v.approche, n => { v.approche = n; d(); }), ligneOrientation(v.orientation, o => { v.orientation = o; d(); }));
    d();
    return [h('label.champ', F.nomSecteur, nom), err, zone,
      h('button.btn.principal', { on: { click: async () => {
        if (!nom.value.trim()) { err.textContent = F.secteurManque; return; }
        const val = { nom: nom.value.trim(), ...v };
        const el = s ? await changer(s, val) : await ajouter('secteur', { salle: site, ordre: (Number(lire(/** @type {any} */ (secteursDuSite(site).at(-1) ?? { champs: {} }), 'ordre', 0)) || 0) + 1, ...val });
        fermer(); apres(el);
      } } }, s ? T.enregistrer : F.creer),
      s && h('button.btn.danger.moyen', { on: { click: async () => { fermer(); const r = await supprimer([s]); apres(); message(F.retirerSecteurAide, { annuler: async () => { await r(); apres(); } }); } } }, F.retirerSecteur)];
  });
}
/** @param {number} n @param {(n: number) => void} f */
const ligneApproche = (n, f) => h('button.ligne', { on: { click: () => roue(F.approche, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(5, 120, 5, F.minutes)], choix: n }], ([x]) => f(Number(x))) } }, h('span.lib', F.approche), h('span.val', n ? F.minutes(n) : F.nonDit), h('span.val', '›'));
/** @param {string} o @param {(o: string) => void} f */
const ligneOrientation = (o, f) => h('button.ligne', { on: { click: () => roue(F.orientation, [{ valeurs: [{ v: '', t: F.nonDit }, ...ORIENTATIONS.map(k => ({ v: k, t: F.orientations[k] }))], choix: o }], ([x]) => f(String(x))) } }, h('span.lib', F.orientation, h('span.petit', F.orientationAide)), h('span.val', o ? F.orientations[/** @type {'N'} */ (o)] : F.nonDit), h('span.val', '›'));

/** Modifier le site (Q360) : infos, secteurs, partage. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function modifierSite(racine, id, retour) {
  const site = coffre.trouver(id);
  if (!site || lire(site, 'supprime', false)) { retour(); return; }
  const ici = () => modifierSite(racine, id, retour);
  const sauver = async (/** @type {Record<string, unknown>} */ v) => { await changer(coffre.trouver(id) ?? site, v); ici(); };
  /** @param {string} lib @param {string} val @param {() => void} f @param {string} [aide] */
  const ligne = (lib, val, f, aide) => h('button.ligne', { on: { click: f } }, h('span.lib', lib, aide ? h('span.petit', aide) : null), h('span.val', (val ? val + ' ' : '') + '›'));
  const roche = String(lire(site, 'roche', '')), corde = Number(lire(site, 'corde', 0)), acces = String(lire(site, 'acces', ''));
  const secteurs = secteursDuSite(id);
  const partager = async () => {
    const f = nomDe(site).normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-') || 'falaise';
    if (await fichiers.partager(`${f}.gr-topo.json`, exporterTopo(site, coffre.liste('secteur'), coffre.liste('ligne'))) === 'telecharge') message(F.fichierPret);
  };
  const retirer = () => panneau(F.retirer, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, F.retirerAide), h('button.btn.danger', { on: { click: async () => {
    await coffre.toutOuvrir();   // une voie grimpée une autre année doit rester
    const a = avecSalle(site, coffre.liste('secteur'), coffre.liste('ligne'), coffre.liste('passage'), coffre.liste('projet'));
    const r = await supprimer(a.retirer); fermer(); retour(); message(a.gardes ? F.retireGardes(a.gardes) : F.retire, { annuler: async () => { await r(); retour(); } });
  } } }, F.retirerOui)]);
  afficher(racine, h('section.ecran', { 'data-nom': 'modifier-site' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', F.modifierSite)),
    h('div.contenu',
      h('div.groupe', h('span.titre', F.infos), h('div.lignes',
        ligne(F.nomSite, nomDe(site), () => panneau(F.nomSite, fermer => { const c = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 60, value: nomDe(site) })); return [h('label.champ', F.nomSite, c), h('button.btn.principal', { on: { click: async () => { if (!c.value.trim()) return; fermer(); await sauver({ nom: c.value.trim() }); } } }, T.enregistrer)]; })),
        ligne(F.roche, roche ? F.roches[/** @type {'gres'} */ (roche)] : F.nonDit, () => roue(F.roche, [{ valeurs: [{ v: '', t: F.nonDit }, ...ROCHES.map(k => ({ v: k, t: F.roches[k] }))], choix: roche }], ([x]) => sauver({ roche: x }))),
        ligneApproche(Number(lire(site, 'approche', 0)), n => sauver({ approche: n })),
        ligneOrientation(String(lire(site, 'orientation', '')), o => sauver({ orientation: o })),
        ligne(F.corde, corde ? F.metres(corde) : F.nonDit, () => roue(F.corde, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(30, 100, 10, F.metres)], choix: corde }], ([x]) => sauver({ corde: Number(x) }))),
        ligne(F.acces, '', () => panneau(F.acces, fermer => { const c = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 5, maxlength: 1000, placeholder: F.accesAide, 'aria-label': F.acces })); c.value = acces; return [c, h('button.btn.principal', { on: { click: async () => { fermer(); await sauver({ acces: c.value.trim() }); } } }, T.enregistrer)]; }), acces || F.accesAide))),
      h('div.groupe', h('span.titre', F.secteurs), h('div.lignes',
        ...secteurs.map(s => ligne(nomDe(s), '', () => editeurSecteur(id, s, ici), [Number(lire(s, 'approche', 0)) ? F.approcheN(Number(lire(s, 'approche', 0))) : '', lire(s, 'orientation', '') ? F.orientations[/** @type {'N'} */ (lire(s, 'orientation', ''))] : ''].filter(Boolean).join(' · '))),
        h('button.ligne', { on: { click: () => editeurSecteur(id, undefined, ici) } }, h('span.lib', { style: 'font-weight:800' }, F.plusSecteur)))),
      h('div.groupe', h('span.titre', F.partageArchives), h('div.lignes',
        ligne(F.partager, '', partager, F.partagerAide),
        ligne(lire(site, 'archive', false) ? F.desarchiver : F.archiver, '', async () => { const a = !lire(site, 'archive', false); await sauver({ archive: a }); message(a ? F.archive : F.ressorti); }),
        h('button.ligne', { on: { click: retirer } }, h('span.lib', { style: 'color:var(--echec-texte)' }, F.retirer)))))));
}

/** Un topo reçu s'ajoute, par fusion ; rien n'est effacé. @param {string} texte @returns {Promise<boolean>} */
export async function importerTopo(texte) {
  try {
    const els = lireTopo(texte);
    await coffre.toutOuvrir();
    await coffre.enUneFois(async () => {
      for (const e of els) {
        const deja = coffre.trouver(e.id);
        if (deja && deja.type !== e.type) continue;   // un fichier ne change jamais autre chose qu'un topo
        await coffre.enregistrer(deja ? fusionnerElement(deja, e) : { ...e, carnet: monCarnet(), auteur: monCarnet() });
      }
    });
    message(F.recu(nomDe(els.find(e => e.type === 'site'))));
    return true;
  } catch { message(F.refuse); return false; }
}

// ---------- Une voie ou un bloc ----------

/**
 * Créer ou modifier une ligne : nom et cote d'abord ; le reste est replié (Q256 : « voie sur place » en deux gestes).
 * @param {{site: string, sorte: Sorte, secteur?: string, ligne?: Element, surPlace?: boolean}} o @param {(l: Element) => void} fini
 */
export function panneauLigne(o, fini) {
  const l = o.ligne, d = o.sorte;
  const n = (/** @type {string} */ k) => l ? Number(lire(l, k, 0)) : 0;
  const v = { niveau: l ? String(lire(l, 'niveau', '')) : '', longueur: n('longueur'), degaines: n('degaines'), inclinaison: l ? String(lire(l, 'inclinaison', '')) : '', mouvements: n('mouvements'), secteur: l ? String(lire(l, 'secteur', '')) : o.secteur ?? '' };
  const secteurs = secteursDuSite(o.site);
  if (!secteurs.some(s => s.id === v.secteur)) v.secteur = '';
  // 1.5 (Q429) : une voie notée d'un seul tenant ne devient pas une grande voie, et l'inverse non plus
  const longueurs = longueursDe(l).map(x => ({ ...x })), notees = l ? derniereNotee(l.id) : 0, permis = d === 'voie' && (longueurs.length > 0 || (affiche('grandesVoies') && !(l && passagesLigne(l.id).length)));
  let grande = longueurs.length > 0;
  let ouvert = !!l;
  const nom = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 80, autocomplete: 'off', value: l ? nomDe(l) : '' }));
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  /** @param {string} lib @param {string} val @param {() => void} f @param {string} [aide] */
  const ligne = (lib, val, f, aide) => h('button.ligne', { on: { click: f } }, h('span.lib', lib, aide ? h('span.petit', aide) : null), h('span.val', val), h('span.val', '›'));
  const cotes = COTES_TOPO[d];
  const dessiner = () => {
    const eq = v.niveau ? coteTopo(d, v.niveau) : '';
    zone.replaceChildren(...[
      permis && h('div.lignes.creuses', h('button.ligne', { role: 'switch', 'aria-checked': String(grande), 'data-nom': 'grande-voie', disabled: notees > 0, on: { click: () => { grande = !grande; if (grande && !longueurs.length) longueurs.push({ cote: v.niveau, longueur: 0 }, { cote: '', longueur: 0 }); dessiner(); } } }, h('span.lib', T.grandeVoie.interrupteur, h('span.petit', T.grandeVoie.interrupteurAide)), h('span.interrupteur', { 'aria-hidden': 'true' }))),
      grande && editeurLongueurs(longueurs, notees, dessiner),
      !grande && h('div.lignes.creuses', { 'data-nom': 'cote' }, ligne(F.cote, v.niveau || F.nonDit, () => roue(F.cote, [{ valeurs: [{ v: '', t: F.nonDit }, ...(v.niveau && !cotes.includes(v.niveau) ? [{ v: v.niveau, t: v.niveau }] : []), ...cotes.map(c => ({ v: c, t: c }))], choix: v.niveau || (d === 'bloc' ? '6A' : '6a') }], ([x]) => { v.niveau = String(x); err.textContent = ''; dessiner(); }), eq && eq !== v.niveau ? F.compteComme(eq) : F.coteAide)),
      secteurs.length > 0 && h('div.filtres', { role: 'group', 'aria-label': F.secteur }, ...[...secteurs.map(s => ({ id: s.id, t: nomDe(s) })), { id: '', t: F.sansSecteur }].map(s => h('button.puce', { 'aria-pressed': String(v.secteur === s.id), on: { click: () => { v.secteur = s.id; dessiner(); } } }, s.t))),
      h('section.repli.creux', ouvert ? { 'open-repli': '' } : {}, h('button.tete', { 'aria-expanded': String(ouvert), on: { click: () => { ouvert = !ouvert; dessiner(); } } }, h('span', { 'aria-hidden': 'true', style: 'width:14px' }, ouvert ? '▾' : '▸'), h('span', { style: 'flex:1' }, F.details)),
        ouvert && h('div.corps-repli', { style: 'display:flex;flex-direction:column;gap:10px' },
          h('div.boites', { role: 'group', 'aria-label': F.inclinaison, style: 'grid-template-columns:repeat(4,1fr)' }, ...Object.entries(INCLINAISONS).map(([k, i]) => h('button.boite', { 'aria-pressed': String(v.inclinaison === k), on: { click: () => { v.inclinaison = v.inclinaison === k ? '' : k; dessiner(); } } }, i.nom))),
          d === 'bloc' && h('div.lignes.creuses', { 'data-nom': 'mouvements' }, ligne(T.projet.mouvements, v.mouvements ? String(v.mouvements) : F.nonDit, () => roue(T.projet.mouvements, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(1, 60)], choix: v.mouvements || 8 }], ([x]) => { v.mouvements = Number(x); dessiner(); }), T.projet.mouvementsAide)),
          d === 'voie' && !grande && h('div.lignes.creuses',
            ligne(F.longueur, v.longueur ? F.metres(v.longueur) : F.nonDit, () => roue(F.longueur, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(5, 60, 1, F.metres)], choix: v.longueur || 20 }], ([x]) => { v.longueur = Number(x); dessiner(); })),
            ligne(F.degaines, v.degaines ? String(v.degaines) : F.nonDit, () => roue(F.degaines, [{ valeurs: [{ v: 0, t: F.nonDit }, ...nombres(1, 30)], choix: v.degaines || 10 }], ([x]) => { v.degaines = Number(x); dessiner(); })))))
    ].filter(x => x instanceof Node));
  };
  dessiner();
  const garder = async () => {
    if (grande) Object.assign(v, { niveau: coteMax(longueurs), longueur: 0, degaines: 0 });
    if (!nom.value.trim() && !v.niveau) { err.textContent = F.ligneManque; return null; }
    const { mouvements, ...reste } = v, val = { ...reste, ...(mouvements || n('mouvements') ? { mouvements } : {}), nom: nom.value.trim(), ...(grande || longueursDe(l).length ? { longueurs: grande ? longueurs : [] } : {}) };
    return l ? changer(l, val) : ajouter('ligne', { salle: o.site, discipline: d, ordre: Math.max(0, ...coffre.liste('ligne').filter(x => lire(x, 'salle', '') === o.site).map(x => Number(lire(x, 'ordre', 0)))) + 1, ...val });
  };
  panneau(l ? F.modifier[d] : o.surPlace ? F.surPlace[d] : F.nouvelle[d], fermer => [h('label.champ', F.nom, nom), zone, err,
    h('button.btn.principal', { on: { click: async () => { const el = await garder(); if (el) { fermer(); fini(el); } } } }, l ? T.enregistrer : F.creer),
    !l && !o.surPlace && h('button.btn.tonal', { on: { click: async () => { const el = await garder(); if (el) { fermer(); fini(el); message(F.creee); panneauLigne({ ...o, secteur: v.secteur }, fini); } } } }, F.creerEtAutre)]);
}

/** La fiche d'une voie ou d'un bloc : état, projet, ★, tous mes essais. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function ficheLigne(racine, id, retour) {
  const l = coffre.trouver(id);
  if (!l || lire(l, 'supprime', false)) { retour(); return; }
  const ici = () => ficheLigne(racine, id, retour);
  if (!avecTout(racine, ici)) return;
  const d = sorteDe(l), site = coffre.trouver(String(lire(l, 'salle', '')));
  const ps = passagesLigne(id).sort((a, b) => Number(lire(b, 'heure', 0)) - Number(lire(a, 'heure', 0)));
  const b = bilanLigne(l, ps);
  const retiree = Boolean(lire(l, 'archive', false));
  const eq = coteTopo(d, String(lire(l, 'niveau', '')));
  const options = () => panneau(nomLigne(l), fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); panneauLigne({ site: String(lire(l, 'salle', '')), sorte: d, ligne: l }, ici); } } }, h('span.lib', F.modifier[d]), h('span.val', '›')),
    h('button.ligne', { on: { click: async () => { fermer(); if (!ps.length && !retiree) { const r = await supprimer([l, ...(projetDe(id) ? [/** @type {Element} */ (projetDe(id))] : [])]); retour(); message(F.ligneRetiree, { annuler: async () => { await r(); retour(); } }); return; } await changer(l, { archive: !retiree }); message(retiree ? F.ligneRemise : F.ligneRetiree); retour(); } } }, h('span.lib', retiree ? F.remettre : F.retirerLigne, h('span.petit', F.retirerLigneAide)), h('span.val', '›')))]);
  /** @param {string} lib @param {string} aide @param {'actif'|'etoile'} k */
  const interr = (lib, aide, k) => { const on = marque(id, k); return h('button.carte-lien', { role: 'switch', 'aria-checked': String(on), on: { click: async () => { await basculerMarque(id, k); ici(); } } }, h('span.corps', { style: 'gap:2px' }, h('b', lib), h('span.petit', aide)), h('span.interrupteur', { 'aria-hidden': 'true', 'aria-checked': String(on) })); };
  afficher(racine, h('section.ecran', { 'data-ecran': `ligne:${id}` },
    h('header.entete.falaise', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', F.titreLigne[d]), h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')),
    h('div.contenu',
      h('section.entete-act.falaise', h('span.ligne-titre', { style: 'gap:12px' }, h('b.cote-grande', String(lire(l, 'niveau', '')) || '?'), h('b.titre-act', nomLigne(l))),
        h('span.petit', [nomDe(site), nomDe(coffre.trouver(String(lire(l, 'secteur', ''))))].filter(Boolean).join(' · ')), details(l) && h('span.petit', details(l)), eq && eq !== lire(l, 'niveau', '') && h('span.petit', F.compteComme(eq))),
      retiree && h('p.aide', F.estRetiree),
      b.essais > 0 && h('section.carte', h('div.ligne-titre-carte', h('b', F.nEssais(b.essais, b.jours)), badge(l, b)),
        h('span', b.enEssais ? F.reussieEn(b.enEssais, jma(b.quand)) : phraseHaut(l, b)), b.style === 'moulinette' && h('span.petit', F.horsNiveau)),
      carteMethode(id, ici),
      interr(F.projet, F.projetAide, 'actif'), interr(F.etoile, F.etoileAide, 'etoile'),
      h('section.carte.liste-essais', h('div.ligne-titre-carte', h('b', F.mesEssais), h('button.btn.ajout.petit-btn', { 'aria-label': F.plusEssai, on: { click: () => panneauEssai(l, {}, ici) } }, '+')),
        ...(!ps.length ? [h('span.petit', F.aucunEssai)] : estGrandeVoie(l) ? ps.map(p => ligneEssai(p, l, jma(Number(lire(p, 'heure', 0))), () => panneauEssai(l, { passage: p }, ici)))
          // 1.9 (PR5) : un jour par ligne ; un toucher ouvre ses essais
          : lignesJours(l, ps, (p, fermer) => ligneEssai(p, l, new Date(Number(lire(p, 'heure', 0))).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }), () => { fermer(); panneauEssai(l, { passage: p }, ici); })))),
      !estGrandeVoie(l) && carteCourbe(l, ps))));
}

/** Ce qu'un passage dit de plus : style, point haut, assurage, ressenti ou cause. @param {Element} p @param {Element} l */
export function notesEssai(p, l) {
  if (numeroDe(p)) return notesLongueur(p, l);
  const r = String(lire(p, 'resultat', '')), haut = lire(p, 'pointHaut', /** @type {number|string} */ (0));
  const st = auPremierEssai(p, passagesLigne(l.id), sorteDe(l)) ? String(lire(p, 'style', '')) : '';
  return [st === 'a-vue' ? F.aVue.toLowerCase() : st === 'flash' ? F.flash.toLowerCase() : '', r === 'echec' && haut ? haut === 'top' ? F.enHaut.toLowerCase() : direPointHaut(Number(haut), l) : '',
    sorteDe(l) === 'voie' ? F.assurages[/** @type {'tete'} */ (lire(p, 'assurage', ''))]?.toLowerCase() ?? '' : '',
    r === 'echec' ? T.bilan.causes[/** @type {'bras'} */ (lire(p, 'cause', ''))] ?? '' : X.ressentis[/** @type {'facile'} */ (lire(p, 'ressenti', ''))] ?? ''].filter(Boolean).join(' · ');
}
/** Une ligne d'essai (fiche d'une voie, séance passée). @param {Element} p @param {Element} l @param {string} titre @param {() => void} f */
export function ligneEssai(p, l, titre, f) {
  const r = String(lire(p, 'resultat', ''));
  return h('button.ligne', { on: { click: f } }, h('span.lib', titre, h('span.petit', notesEssai(p, l)), lire(p, 'phrase', '') && h('span.phrase-essai', String(lire(p, 'phrase', '')))), h('span.marque-ligne', { class: r === 'ok' ? 'ok' : r === 'echec' ? 'echec' : 'sec' }, r === 'ok' ? '✓' : r === 'sec' ? 's' : '✗'));
}

/** La rangée du point haut : une pastille par dégaine, puis « top ». @param {Element} l @param {number|string} choisi @param {(v: number|string) => void} f */
function rangeePoint(l, choisi, f) {
  if (sorteDe(l) === 'bloc') return rangeeMouvements(l, choisi, f, bilanLigne(l, passagesLigne(l.id)).pointHaut || 0);   // 1.9 (PR5)
  const n = Number(lire(l, 'degaines', 0)) || 15;
  const el = h('div.point-haut', { role: 'group', 'aria-label': F.pointHaut }, ...[...Array.from({ length: n }, (_, i) => i + 1), 'top'].map(k => h('button', { 'aria-pressed': String(choisi === k), 'aria-label': k === 'top' ? F.enHaut : F.degaineN(Number(k)), 'data-k': String(k), on: { click: () => f(k) } }, String(k))));
  // la rangée s'ouvre près du dernier point haut
  const b = bilanLigne(l, passagesLigne(l.id)).pointHaut;
  const vers = choisi || (b === 'top' ? n : b);
  requestAnimationFrame(() => { const c = /** @type {HTMLElement|null} */ (el.querySelector(`[data-k="${vers}"]`)); if (c) el.scrollLeft = c.offsetLeft - el.offsetLeft - el.clientWidth / 2 + 20; });
  return el;
}
/** Tête ou moulinette. @param {string} choisi @param {(v: 'tete'|'moulinette') => void} f */
const segAssurage = (choisi, f) => h('div.segments', { role: 'group', 'aria-label': F.assurage }, ...(/** @type {const} */ (['tete', 'moulinette'])).map(k => h('button', { 'aria-pressed': String(choisi === k), on: { click: () => f(k) } }, F.assurages[k])));

/**
 * Noter un essai après coup, ou le corriger. Un nouvel essai rejoint la séance de ce jour-là sur ce site, s'il y en a une.
 * @param {Element} l @param {{passage?: Element, seance?: Element}} o @param {() => void} apres
 */
export function panneauEssai(l, o, apres) {
  if (estGrandeVoie(l) && (!o.passage || numeroDe(o.passage))) { panneauCordee(l, o, apres); return; }   // 1.5
  const p = o.passage, d = sorteDe(l);
  const v = { assurage: p ? String(lire(p, 'assurage', '')) : 'tete', pointHaut: p ? lire(p, 'pointHaut', /** @type {number|string} */ (0)) : /** @type {number|string} */ (0), style: p ? String(lire(p, 'style', '')) : '' };
  const auj = iso(Date.now());
  const jour = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: auj, max: auj }));
  panneau(nomLigne(l), fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    const garder = async (/** @type {Resultat} */ r) => {
      const val = { resultat: r, assurage: d === 'voie' ? v.assurage : '', pointHaut: seNote(l) && r !== 'ok' ? v.pointHaut || (r === 'sec' ? 'top' : 0) : 0 };
      if (p) { await changer(p, { ...val, style: r === 'ok' ? v.style : '' }); fermer(); apres(); return; }
      let s = o.seance, heure = s ? Number(lire(s, 'fin', 0)) || Date.now() : Date.now();
      if (!s) {
        if (jour.value && jour.value !== auj) { const [a, m, j] = jour.value.split('-').map(Number); heure = new Date(a, m - 1, j, 12).getTime(); }
        s = coffre.liste('seance').find(x => x.carnet === monCarnet() && lire(x, 'salle', '') === lire(l, 'salle', '') && iso(Number(lire(x, 'debut', 0))) === iso(heure));
        if (s && iso(heure) !== auj) heure = Number(lire(s, 'fin', 0)) || heure;
      }
      const n = await ajouter('passage', { seance: s?.id ?? '', bloc: l.id, salle: String(lire(l, 'salle', '')), falaise: true, discipline: d, heure, ...val });
      fermer(); apres(); message(F.essaiNote);
      if (auPremierEssai(n, passagesLigne(l.id), d)) panneauStyle(n, apres);
    };
    const res = p ? String(lire(p, 'resultat', '')) : '';
    const dessiner = () => zone.replaceChildren(...[
      d === 'voie' && segAssurage(v.assurage, k => { v.assurage = k; dessiner(); }),
      seNote(l) && h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', F.pointHautAide), rangeePoint(l, v.pointHaut, k => { v.pointHaut = v.pointHaut === k ? 0 : k; dessiner(); })),
      p && auPremierEssai(p, passagesLigne(l.id), d) && h('div.segments', { role: 'group', 'aria-label': F.vueOuFlash }, ...(/** @type {const} */ ([['a-vue', F.aVue], ['flash', F.flash]])).map(([k, t]) => h('button', { 'aria-pressed': String(v.style === k), on: { click: () => { v.style = v.style === k ? '' : k; dessiner(); } } }, t))),
      h('div.rangee', { style: 'flex-wrap:nowrap' }, ...boutonsResultat(d, garder, res))
    ].filter(x => x instanceof Node));
    dessiner();
    return [!p && !o.seance && h('label.champ', F.quand, jour), zone, p && h('div.lignes', lignePhrase(p, () => { fermer(); apres(); })),
      p && h('button.btn.principal', { on: { click: () => garder(/** @type {Resultat} */ (res)) } }, T.enregistrer),
      p && h('button.btn.danger.moyen', { on: { click: async () => { const r = await supprimer([p]); fermer(); apres(); message(T.journal.passageSupprime, { annuler: async () => { await r(); apres(); } }); } } }, T.journal.supprimerPassage)];
  });
}
/** ✓ · sec · ✗ (« sec » en voie seulement, R23). @param {Sorte} d @param {(r: Resultat) => void} f @param {string} [choisi] */
const boutonsResultat = (d, f, choisi) => (/** @type {Array<[Resultat, string, string]>} */ ([['ok', '✓', X.reussi], ...(d === 'voie' ? [['sec', 'sec', X.sec]] : []), ['echec', '✗', X.echoue]])).map(([k, sym, lib]) =>
  h('button.btn.resultat', { class: k === 'sec' ? 'a-contour' : k, 'aria-label': lib, 'aria-pressed': choisi ? String(choisi === k) : undefined, on: { click: () => f(k) } }, sym));

/** « À vue ou flash ? » en panneau, après coup (Q353). @param {Element} p @param {() => void} apres */
function panneauStyle(p, apres) {
  const f = (/** @type {'a-vue'|'flash'} */ k, /** @type {() => void} */ fermer) => async () => { await changer(coffre.trouver(p.id) ?? p, { style: k }); fermer(); apres(); };
  panneau(F.vueOuFlash, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, F.vueOuFlashAide), h('div.rangee', { style: 'flex-wrap:nowrap' }, h('button.btn', { style: 'flex:1', on: { click: f('a-vue', fermer) } }, F.aVue), h('button.btn', { style: 'flex:1', on: { click: f('flash', fermer) } }, F.flash)), h('button.btn.moyen', { on: { click: fermer } }, F.plusTard)]);
}

/** Choisir une ligne du site (passage oublié d'une séance passée), ou l'ajouter. @param {string} site @param {Sorte} d @param {(l: Element) => void} fini */
export function choisirLigne(site, d, fini) {
  const parLigne = passagesParLigne();
  const lignes = lignesDuSite(site).filter(l => sorteDe(l) === d);
  const sect = secteursDuSite(site);
  panneau(F.titreLigne[d], fermer => [
    ...[...sect, null].map(s => ({ s, l: lignes.filter(l => s ? lire(l, 'secteur', '') === s.id : !sect.some(x => x.id === lire(l, 'secteur', ''))) })).filter(x => x.l.length)
      .flatMap(({ s, l }) => [(s || sect.length > 0) && h('span.etiquette', s ? nomDe(s) : F.sansSecteur), h('div.lignes', ...l.map(x => boutonLigne(x, parLigne.get(x.id) ?? [], () => { fermer(); fini(x); })))]),
    h('button.btn.ajout', { on: { click: () => { fermer(); panneauLigne({ site, sorte: d, surPlace: true }, fini); } } }, F.plusLigne[d])]);
}

// ---------- La séance en falaise (S4) ----------

/**
 * @param {HTMLElement} racine @param {string} id @param {{retour: () => void, bilan: (id: string) => void}} nav
 * @param {{choisi?: string, point?: number|string, style?: string, ressenti?: string, jusquou?: string}} [vue]
 */
export function ecranSeanceFalaise(racine, id, nav, vue = {}) {
  const seance = coffre.trouver(id);
  if (!seance || lire(seance, 'fin', 0)) { nav.retour(); return; }
  const site = coffre.trouver(String(lire(seance, 'salle', '')));
  const ici = (/** @type {typeof vue} */ v = {}) => ecranSeanceFalaise(racine, id, nav, v);
  if (!avecTout(racine, () => ici(vue))) return;
  garderEveille(true);
  /** @type {Sorte} */
  const act = String(lire(seance, 'activite', '')) === 'bloc' ? 'bloc' : 'voie';
  const idSite = site?.id ?? '';
  const ps = passagesDe(id), unParUn = ps.filter(p => !lire(p, 'enGros', false));
  const parLigne = passagesParLigne();
  const psDe = (/** @type {Element} */ l) => parLigne.get(l.id) ?? [];
  const lignes = lignesDuSite(idSite).filter(l => sorteDe(l) === act);
  const secteurs = secteursDuSite(idSite);
  // le secteur : celui qu'on a choisi, sinon celui du dernier essai ici, sinon le premier
  const cle = 'secteur-' + id;
  const sansSecteur = lignes.some(l => !secteurs.some(s => s.id === lire(l, 'secteur', '')));
  const dernierIci = coffre.liste('passage').filter(p => p.carnet === monCarnet() && lire(p, 'salle', '') === idSite).sort((x, y) => Number(lire(y, 'heure', 0)) - Number(lire(x, 'heure', 0)))[0];
  const garde = sessionStorage.getItem(cle) ?? String(lire(/** @type {any} */ (coffre.trouver(String(dernierIci ? lire(dernierIci, 'bloc', '') : '')) ?? { champs: {} }), 'secteur', ''));
  const secteur = secteurs.some(s => s.id === garde) ? garde : garde === '' && sansSecteur && sessionStorage.getItem(cle) !== null ? '' : secteurs[0]?.id ?? '';
  const choisirSecteur = (/** @type {string} */ s) => { sessionStorage.setItem(cle, s); ici({}); };
  const estProjet = (/** @type {Element} */ l) => marque(l.id, 'actif') && !bilanLigne(l, psDe(l)).fait;
  const projets = lignes.filter(estProjet);
  const duSecteur = lignes.filter(l => !estProjet(l) && (secteurs.length ? (secteur ? lire(l, 'secteur', '') === secteur : !secteurs.some(s => s.id === lire(l, 'secteur', ''))) : true));
  const nomSecteur = (/** @type {Element} */ l) => secteurs.length > 1 && lire(l, 'secteur', '') !== secteur ? nomDe(secteurs.find(s => s.id === lire(l, 'secteur', ''))) : '';
  const assurage = String(lire(seance, 'assurage', '')) || 'tete';

  /** @param {Element} l @param {Resultat} r */
  const noter = async (l, r) => {
    const haut = seNote(l) && r !== 'ok' ? vue.point || (r === 'sec' ? 'top' : 0) : 0;
    const p = await ajouter('passage', { seance: id, resultat: r, heure: Date.now(), discipline: act, salle: idSite, falaise: true, bloc: l.id, assurage: act === 'voie' ? assurage : '', pointHaut: haut });
    if (reposAuto()) { preparerSon(); b.lancer(reposParDefaut(act) * 60_000); }
    if (r === 'ok') ici(auPremierEssai(p, passagesLigne(l.id), act) ? { style: p.id } : { ressenti: p.id });
    else ici(r === 'echec' && seNote(l) && !haut ? { jusquou: p.id } : {});
  };
  const annulerDernier = async () => { const d = unParUn[unParUn.length - 1]; if (d) { const r = await supprimer([d]); ici({}); message(X.passageRetire, { annuler: async () => { await r(); ici({}); } }); } };
  const grimper = (/** @type {Element} */ l) => { b.arreterTic(); ecranGrandeVoie(racine, id, l.id, () => ici({})); };
  const choisir = (/** @type {Element} */ l) => () => estGrandeVoie(l) ? grimper(l) : ici(vue.choisi === l.id ? {} : { choisi: l.id });
  const nouvelle = () => panneauLigne({ site: idSite, sorte: act, secteur, surPlace: true }, l => { sessionStorage.setItem(cle, String(lire(l, 'secteur', ''))); if (estGrandeVoie(l)) grimper(l); else ici({ choisi: l.id }); });

  const autres = mesSites().filter(s => s.id !== idSite);
  const menu = () => panneau(X.laSeance, fermer => [h('div.lignes',
    site && h('button.ligne', { on: { click: () => { fermer(); b.arreterTic(); ficheSite(racine, idSite, () => ici({})); } } }, h('span.lib', F.ficheSite), h('span.val', '›')),
    autres.length > 0 && !ps.length && h('button.ligne', { on: { click: () => { fermer(); panneau(F.changerSite, f2 => [h('div.lignes', ...autres.map(s => h('button.ligne', { on: { click: async () => { await changer(seance, { salle: s.id }); sessionStorage.removeItem(cle); f2(); ici({}); } } }, h('span.lib', nomDe(s)), h('span.val', '›'))))]); } } }, h('span.lib', F.changerSite), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); panneau(X.abandonner, f2 => [h('p', { style: 'margin:0;line-height:1.45' }, X.abandonnerAide),
      h('button.btn.danger', { on: { click: async () => { b.arreter(); await ensemble(async () => { for (const e of avecSeance(seance, ps, coffre.liste('douleur'))) await changer(e, { supprime: true }); }); f2(); nav.retour(); } } }, X.abandonnerOui)]); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, X.abandonner)))]);

  const b = bande(racine, seance, act, { titre: `${X.activites[act]} · ${nomDe(site)}`, sous: ps.length ? X.nbPassages(ps.length, ps.filter(p => lire(p, 'resultat') === 'ok').length) : '', quitter: () => nav.retour(), menu, classe: 'falaise', sousTemps: X.sortieLibre }, () => ici({}));

  /** Un panneau facultatif se ferme seul après 5 s ; la barre le montre. */
  const barre5s = () => { const el = h('div.barre', h('span')); setTimeout(() => { if (el.isConnected) ici({}); }, 5000); return el; };
  /** @returns {HTMLElement} */
  const bas = () => {
    const l = vue.choisi ? coffre.trouver(vue.choisi) : undefined;
    if (l) {
      const bl = bilanLigne(l, psDe(l)), pr = marque(l.id, 'actif');
      return h('div.bas.panneau-noter', { role: 'region', 'aria-label': X.noter }, b.repos,
        h('div.tete-panneau', pastilleCote(l), h('span', { style: 'flex:1;display:flex;flex-direction:column;line-height:1.2;min-width:0' }, h('b', nomLigne(l)), h('span.petit', [F.essaisAvant(bl.essais), phraseHaut(l, bl)].filter(Boolean).join(' · '))),
          h('button.btn.petit-btn', { 'aria-pressed': String(pr), class: pr ? 'projet-oui' : '', on: { click: async () => { await basculerMarque(l.id, 'actif'); ici(vue); } } }, F.projet),
          fermerRond(() => ici({}))),
        h('div.rangee', { style: 'flex-wrap:nowrap' }, ...boutonsResultat(act, r => noter(l, r))),
        methodeEnSeance(l.id),
        seNote(l) && h('span.petit', F.pointHautAide),
        seNote(l) && rangeePoint(l, vue.point ?? 0, k => ici({ ...vue, point: vue.point === k ? 0 : k })),
        act === 'voie' && segAssurage(assurage, async k => { await changer(coffre.trouver(id) ?? seance, { assurage: k }); ici(vue); }));
    }
    const p = coffre.trouver(vue.style ?? vue.jusquou ?? vue.ressenti ?? '');
    if (p && vue.style) {   // Q353 : la question attend une réponse, « Plus tard » la laisse au bilan
      const f = (/** @type {string} */ k) => async () => { await changer(p, { style: k }); ici({ ressenti: p.id }); };
      return h('div.bas.panneau-noter', { role: 'region', 'aria-label': F.vueOuFlash }, b.repos, h('div.tete-panneau', h('b', { style: 'flex:1' }, F.vueOuFlash), h('button.btn.petit-btn', { on: { click: () => ici({ ressenti: p.id }) } }, F.plusTard)),
        h('span.petit', F.vueOuFlashAide), h('div.rangee', { style: 'flex-wrap:nowrap' }, h('button.btn', { style: 'flex:1', on: { click: f('a-vue') } }, F.aVue), h('button.btn', { style: 'flex:1', on: { click: f('flash') } }, F.flash)));
    }
    if (p && vue.jusquou) {
      const li = coffre.trouver(String(lire(p, 'bloc', '')));
      if (li) return h('div.bas.panneau-noter', { role: 'region', 'aria-label': F.jusquOu }, b.repos, h('div.tete-panneau', h('b', F.jusquOu), h('span.petit', sorteDe(li) === 'bloc' ? T.projet.dernierMouvement : F.jusquOuAide)), rangeePoint(li, 0, async k => { await changer(p, { pointHaut: k }); ici({}); }), barre5s());
    }
    if (p && vue.ressenti) return h('div.bas.panneau-noter', { role: 'region', 'aria-label': X.ressenti }, b.repos, h('div.tete-panneau', h('b', X.commentCetait), h('span.petit', X.facultatif)),
      h('div.rangee', { style: 'flex-wrap:nowrap' }, ...Object.entries(X.ressentis).map(([k, lib]) => h('button.btn.moyen', { on: { click: async () => { await changer(p, { ressenti: k }); ici({}); } } }, lib))), barre5s());
    return h('div.bas.rangee.bas-seance', b.repos, h('button.btn.douleur', { on: { click: () => panneauDouleur(id) } }, picto(ICO.eclair, { taille: 16, plein: true, trait: 1.5 }), X.douleur),
      h('button.btn', { 'data-nom': 'en-gros', on: { click: () => panneauEnGros(coffre.trouver(id) ?? seance, () => ici({})) } }, T.enGros.titre),
      h('button.btn.principal', { on: { click: async () => { b.arreter(); await arreterComptes(id); const s = coffre.trouver(id) ?? seance; await changer(s, finDe(s)); nav.bilan(id); } } }, X.fin));
  };

  const liste = (/** @type {Element[]} */ l) => l.map(x => boutonLigne(x, psDe(x), choisir(x), { choisie: vue.choisi === x.id, secteur: nomSecteur(x) }));
  afficher(racine, h('section.ecran.seance', { 'data-ecran': `en-cours:${id}` },
    b.el,
    h('div.contenu', { style: 'gap:10px' },
      carteAuProgramme(seance, false, () => ici(vue)),
      unParUn.length > 0 && h('div.fil', { 'aria-label': X.fil },
        ...unParUn.slice(-7).reverse().map(p => { const l = coffre.trouver(String(lire(p, 'bloc', ''))), r = String(lire(p, 'resultat', '')); return h('span.mini.falaise', { title: l ? nomLigne(l) : '' }, String(l ? longueursDe(l)[numeroDe(p) - 1]?.cote ?? lire(l, 'niveau', '') : '') || '?', h('span.point', { class: r }, r === 'ok' ? '✓' : r === 'sec' ? 's' : '✗')); }),
        h('span', { style: 'flex:1' }), h('button.btn.petit-btn', { 'aria-label': T.projet.phraseDernier, 'data-nom': 'phrase-dernier', on: { click: () => ecrirePhrase(unParUn[unParUn.length - 1].id, () => ici({})) } }, '✎'), h('button.btn.petit-btn', { 'aria-label': X.annulerDernier, on: { click: annulerDernier } }, '↶')),
      h('div.filtres.une-ligne', { role: 'group', 'aria-label': F.secteurs }, ...secteurs.map(s => h('button.puce', { 'aria-pressed': String(secteur === s.id), on: { click: () => choisirSecteur(s.id) } }, nomDe(s))),
        secteurs.length > 0 && sansSecteur && h('button.puce', { 'aria-pressed': String(secteur === ''), on: { click: () => choisirSecteur('') } }, F.sansSecteur),
        h('button.puce.plus-secteur', { on: { click: () => editeurSecteur(idSite, undefined, s => { if (s) sessionStorage.setItem(cle, s.id); ici({}); }) } }, F.plusSecteur)),
      projets.length > 0 && h('section.carte', { 'data-nom': 'projets', style: 'gap:4px' }, h('div.ligne-titre-carte', h('b', F.projetsIci), h('span.petit', String(projets.length))), h('div.lignes.lignes-plates', ...liste(projets))),
      h('section.carte', { 'data-nom': 'lignes', style: 'gap:4px' }, h('div.ligne-titre-carte', h('b', (secteurs.length ? F.lignesDuSecteur : F.lignesDuSite)[act]), h('span.petit', String(duSecteur.length))),
        !duSecteur.length && !projets.length && h('p.petit', { style: 'margin:0' }, F.secteurVide),
        h('div.lignes.lignes-plates', ...liste(duSecteur), h('button.ligne.ligne-topo', { on: { click: nouvelle } }, h('span.cote-ligne.vide', '+'), h('span.lib', F.surPlace[act], h('span.petit', F.surPlaceAide)))))),
    bas()));
}

// ---------- Le bilan de la journée (Q358) ----------

/** @typedef {{meteo: string[], temperature: number|null, humidite: number|null, rocher: string, avec: string[], confiance: number, peau: string}} Journee   1.9 (PR6) : null = pas dit */
/** @param {Element} s @returns {Journee} */
export const journeeDe = (s) => ({ meteo: [...lire(s, 'meteo', /** @type {string[]} */ ([]))], temperature: lire(s, 'temperature', /** @type {number|null} */ (null)), humidite: lire(s, 'humidite', /** @type {number|null} */ (null)), rocher: String(lire(s, 'rocher', '')), avec: [...lire(s, 'avec', /** @type {string[]} */ ([]))], confiance: Number(lire(s, 'confiance', 0)), peau: String(lire(s, 'peau', '')) });

/** « Soleil, vent · rocher sec · avec Sam ». @param {Element} s @returns {string[]} */
export function phrasesJournee(s) {
  const j = journeeDe(s);
  return [[...j.meteo.map(m => F.meteos[/** @type {'vent'} */ (m)]), j.temperature === null ? '' : F.degres(j.temperature), j.humidite === null ? '' : F.humide(j.humidite), j.rocher ? `${F.rocher.toLowerCase()} ${F.rochers[/** @type {'sec'} */ (j.rocher)]?.toLowerCase()}` : ''].filter(Boolean).join(', '),
    j.avec.length ? `${F.avec} : ${j.avec.join(', ')}` : '', j.confiance ? `${F.confiance} : ${j.confiance} / 5` : '', j.peau ? `${F.peau} : ${F.peaux[/** @type {'usee'} */ (j.peau)]?.toLowerCase()}` : ''].filter(Boolean);
}

/** La carte « La journée » du bilan ; ce qu'on y choisit est écrit dans `j`, gardé avec le bilan. @param {Journee} j @param {Sorte} act */
export function carteJournee(j, act) {
  /** @param {string} lib @param {Record<string, string>} choix @param {(k: string) => boolean} oui @param {(k: string) => void} f */
  const puces = (lib, choix, oui, f) => h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', lib), h('div.filtres', { role: 'group', 'aria-label': lib }, ...Object.entries(choix).map(([k, t]) => h('button.puce', { 'aria-pressed': String(oui(k)), on: { click: () => { f(k); dessiner(); } } }, t))));
  /** Les partenaires déjà notés, les plus fréquents d'abord. @type {Map<string, number>} */
  const vus = new Map();
  for (const s of coffre.liste('seance')) if (s.carnet === monCarnet()) for (const n of lire(s, 'avec', /** @type {string[]} */ ([]))) vus.set(n, (vus.get(n) ?? 0) + 1);
  const carte = h('section.carte', { 'data-nom': 'journee', style: 'gap:12px' });
  const parmi = (/** @type {readonly string[]} */ l, /** @type {Record<string, string>} */ t) => Object.fromEntries(l.map(k => [k, t[k]]));
  const dessiner = () => {
    const noms = [...new Set([...j.avec, ...[...vus].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n]) => n)])];
    const champ = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 40, autocomplete: 'off', placeholder: F.avecAide, 'aria-label': F.avec, style: 'flex:1;min-width:0' }));
    const plus = () => { const n = champ.value.trim(); if (n && !j.avec.some(x => x.toLowerCase() === n.toLowerCase())) j.avec.push(n); dessiner(); };
    carte.replaceChildren(...[
      h('h2', F.journee, h('span.petit', T.bilan.facultatif)),
      puces(F.meteo, parmi(METEOS, F.meteos), k => j.meteo.includes(k), k => { j.meteo = j.meteo.includes(k) ? j.meteo.filter(x => x !== k) : [...j.meteo, k]; }),
      h('div.lignes', ...(/** @type {const} */ ([['temperature', -20, 45, F.degres, 15], ['humidite', 5, 100, F.pourcent, 50]])).map(([k, de, a, dire, depart]) => h('button.ligne', { 'data-nom': k, on: { click: () => roue(F[k], [{ valeurs: nombres(de, a, k === 'humidite' ? 5 : 1, dire), choix: j[k] ?? depart }], ([v]) => { j[k] = Number(v); dessiner(); }, { effacer: () => { j[k] = null; dessiner(); } }) } }, h('span.lib', F[k]), h('span.val', j[k] === null ? F.nonDit : dire(Number(j[k]))), h('span.val', '›')))),
      puces(F.rocher, parmi(ROCHERS, F.rochers), k => j.rocher === k, k => { j.rocher = j.rocher === k ? '' : k; }),
      noms.length ? puces(F.avec, Object.fromEntries(noms.map(n => [n, n])), k => j.avec.includes(k), k => { j.avec = j.avec.includes(k) ? j.avec.filter(x => x !== k) : [...j.avec, k]; }) : h('span.etiquette', F.avec),
      h('div', { style: 'display:flex;gap:8px' }, champ, h('button.btn.ajout.petit-btn', { 'aria-label': F.ajouterPrenom, style: 'min-height:48px', on: { click: plus } }, '+')),
      act === 'voie' && h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', F.confiance), h('div.boites', { role: 'group', 'aria-label': F.confiance, style: 'grid-template-columns:repeat(5,1fr)' }, ...[1, 2, 3, 4, 5].map(n => h('button.boite', { 'aria-pressed': String(j.confiance === n), 'aria-label': F.confianceN(n), style: 'min-height:44px', on: { click: () => { j.confiance = j.confiance === n ? 0 : n; dessiner(); } } }, String(n)))), h('div.petit', { style: 'display:flex;justify-content:space-between' }, h('span', F.peu), h('span', F.beaucoup))),
      puces(F.peau, parmi(PEAUX, F.peaux), k => j.peau === k, k => { j.peau = j.peau === k ? '' : k; }),
      h('span.petit', { style: 'display:flex;align-items:center;gap:4px' }, picto(PICTOS.cadenas, { taille: 12 }), F.prive)
    ].filter(x => x instanceof Node));
  };
  dessiner();
  return carte;
}

/** Bilan : les réussites au premier essai dont le style n'a pas été dit (Q353). @param {Element[]} ps passages de la séance @param {Record<string, string>} styles ce qu'on choisit, gardé avec le bilan */
export function carteStyles(ps, styles) {
  const l = ps.flatMap(p => { const li = coffre.trouver(String(lire(p, 'bloc', ''))); return li?.type === 'ligne' && !lire(p, 'style', '') && auPremierEssai(p, passagesLigne(li.id), sorteDe(li)) ? [{ p, li }] : []; });
  if (!l.length) return null;
  return h('section.carte', { 'data-nom': 'styles', style: 'gap:10px' }, h('h2', F.stylesAPreciser), h('p.petit', { style: 'margin:0' }, F.vueOuFlashAide), ...l.map(({ p, li }) => {
    const seg = h('div.segments', { role: 'group', 'aria-label': `${F.vueOuFlash} ${nomLigne(li)}` });
    const d = () => seg.replaceChildren(...(/** @type {const} */ ([['a-vue', F.aVue], ['flash', F.flash]])).map(([k, t]) => h('button', { 'aria-pressed': String(styles[p.id] === k), on: { click: () => { styles[p.id] = styles[p.id] === k ? '' : k; d(); } } }, t)));
    d();
    return h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span', { style: 'display:flex;align-items:center;gap:10px;font-weight:600' }, pastilleCote(li), nomLigne(li)), seg);
  }));
}

/** Les cotes proposées dans un critère, avec une cote de départ raisonnable. @param {Sorte} d @param {string} cote */
export const coteDepart = (d, cote) => COMMUNE[d].find(c => c === cote) ?? COMMUNE[d].find(c => c.toLowerCase() === cote.toLowerCase()) ?? (d === 'bloc' ? '6A' : '6a');
/** En salle ou en falaise (critère de Cap, feu vert ; Q352). @param {'salle'|'falaise'} lieu @param {(l: 'salle'|'falaise') => void} f */
export const segLieu = (lieu, f) => lieu !== 'falaise' && !affiche('falaise') ? h('span', { hidden: true }) : h('div.segments', { role: 'group', 'aria-label': F.ou }, ...(/** @type {const} */ ([['salle', F.enSalle], ['falaise', F.enFalaise]])).map(([k, t]) => h('button', { 'aria-pressed': String(lieu === k), on: { click: () => f(k) } }, t)));

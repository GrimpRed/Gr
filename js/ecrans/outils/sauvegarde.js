// Sauvegarde (D5 modifiée), restauration (Q13, Q16) et export CSV (Q17).
// L'état (dernière sauvegarde, fréquence du rappel, clé présente) est lu une
// fois à l'ouverture et tenu à jour ici, pour que l'écran Aujourd'hui reste simple.

import * as fichiers from '../../adaptateurs/fichiers.js';
import * as theme from '../../adaptateurs/theme.js';
import { ecrire } from '../../noyau/capacites.js';
import { date, JOUR } from '../../noyau/dates.js';
import { lireMesures } from '../../noyau/mesurescsv.js';
import { completer, decouper, depuisMots, reconnaitre } from '../../noyau/mots.js';
import { chiffrerSauvegarde, dechiffrerSauvegarde, lireEntete, resumeContenu } from '../../noyau/sauvegarde.js';
import { ajouter, ensemble, fixerCarnet, proprietaire } from '../../session.js';
import { exporterCsv } from '../../sorties/csv.js';
import { ecrireMeta, lireMeta } from '../../stockage/base.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/sauvegarde.js').Contenu} Contenu */

const S = T.sauvegarde;

const R = T.restaurer;

export const RAPPEL_DEFAUT = 7;

/** @type {{derniere: number, rappel: number, cle: boolean}} */
export const etat = { derniere: 0, rappel: RAPPEL_DEFAUT, cle: false };

export async function chargerEtat() {
  etat.derniere = Number((await lireMeta('derniereSauvegarde')) ?? 0);
  const r = await lireMeta('rappelSauvegarde');
  etat.rappel = r === undefined ? RAPPEL_DEFAUT : Number(r);
  etat.cle = !!(await coffre.metaSecours());
}

/** Nombre d'éléments modifiés depuis la dernière sauvegarde. */
export function changementsDepuis() {
  return coffre.tous().filter(e => Object.values(e.champs).some(c => c.t > etat.derniere)).length;
}

/**
 * Faut-il afficher la ligne de rappel ? Seulement si quelque chose a changé et
 * que le délai choisi est passé (jamais sauvegardé : dès la première séance).
 * @param {number} [maintenant]
 */
export function rappelDu(maintenant = Date.now()) {
  if (etat.rappel === 0) return false;
  if (!etat.derniere) return coffre.liste('seance').some(s => s.carnet === proprietaire());
  return maintenant - etat.derniere >= etat.rappel * JOUR && changementsDepuis() > 0;
}

/** @param {number} n */
export async function fixerRappel(n) {
  etat.rappel = n;
  await ecrireMeta('rappelSauvegarde', n);
}

const deux = (/** @type {number} */ n) => String(n).padStart(2, '0');

const isoJour = (/** @type {Date} */ d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

/**
 * Sauvegarder : sans clé, on la crée d'abord ; puis le fichier part par la
 * feuille de partage.
 * @param {HTMLElement} racine
 * @param {() => void} apres
 */
export async function sauvegarder(racine, apres) {
  const entropie = await coffre.lireSecours();
  if (!entropie) {
    ecrans.creerCle(racine, {
      retour: apres,
      fini: async () => {
        etat.cle = true;
        await sauvegarder(racine, apres);
      }
    });
    return;
  }
  await coffre.toutOuvrir(); // Q246 : toutes les années vont dans la sauvegarde
  /** @type {Contenu} */
  const contenu = {
    carnet: proprietaire(),
    elements: coffre.tous(),
    reglages: { theme: await theme.lire(), rappelSauvegarde: etat.rappel }
  };
  const texte = await chiffrerSauvegarde(entropie, contenu);
  const r = await envoyer(S.nomFichier(isoJour(new Date())), texte, 'application/octet-stream', S.prete2);
  if (r === 'annule') {
    message(S.annulee);
    return;
  }
  etat.derniere = Date.now();
  await ecrireMeta('derniereSauvegarde', etat.derniere);
  message(S.prete);
  apres();
}

/**
 * Envoie par la feuille de partage. Si le navigateur la refuse parce que la
 * préparation a pris trop de temps après le toucher, un bouton la rouvre.
 * @param {string} nom
 * @param {string|Uint8Array<ArrayBuffer>} contenu
 * @param {string} type
 * @param {string} titre
 * @returns {Promise<'partage'|'telecharge'|'annule'>}
 */
export async function envoyer(nom, contenu, type, titre) {
  const r = await fichiers.partager(nom, contenu, type);
  if (r !== 'refuse') return r;
  return new Promise(ok => {
    let fini = false;
    panneau(titre, f => [
      h('p', { style: 'margin:0' }, nom),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              const r2 = await fichiers.partager(nom, contenu, type);
              if (r2 !== 'refuse') {
                fini = true;
                f();
                ok(r2 === 'annule' ? 'annule' : r2);
              }
            }
          }
        },
        S.envoyer
      )
    ]);
    // fermé sans envoyer
    const obs = new MutationObserver(() => {
      if (!document.body.contains(document.querySelector('.panneau'))) {
        obs.disconnect();
        if (!fini) ok('annule');
      }
    });
    obs.observe(document.body, { childList: true });
  });
}

/**
 * Panneau d'export en clair (CSV et JSON).
 */
export async function panneauCsv() {
  await coffre.toutOuvrir();
  const x = exporterCsv(coffre.tous(), proprietaire());
  panneau(T.csv.titre, fermer => [
    h(
      'p',
      { style: 'margin:0;font-size:calc(15px*var(--t));line-height:1.45;color:var(--gris)' },
      T.csv.aide1,
      h('b', { style: 'color:var(--encre)' }, x.nom),
      T.csv.aide2
    ),
    h('div.lignes-csv', ...Object.entries(x.lignes).map(([nom, n]) => h('span', `✓ ${nom} `, h('span.petit', `· ${T.csv.lignes(n)}`)))),
    h(
      'div.rappel',
      { style: 'display:block;font-size:calc(13px*var(--t));line-height:1.45;padding:10px 12px' },
      T.csv.attention1,
      h('b', T.csv.attention2),
      T.csv.attention3
    ),
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            fermer();
            const r = await envoyer(x.nom, x.zip, 'application/zip', T.csv.titre);
            if (r !== 'annule') message(T.csv.pret);
          }
        }
      },
      T.csv.exporter
    )
  ]);
}

/** Relire « mesures.csv » (1.9, PR21) : un aperçu, puis rien sans accord. @param {() => void} apres */
export async function importerMesures(apres) {
  const f = await fichiers.choisirFichier();
  if (!f) return;
  await coffre.toutOuvrir();
  const M = T.importMesures,
    r = lireMesures(
      f.texte,
      coffre.liste('mesure').filter(m => m.carnet === proprietaire())
    );
  if (!r) {
    message(M.pas, { long: true });
    return;
  }
  const jour = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
  panneau(M.titre, fermer => [
    h(
      'p',
      { style: 'margin:0;line-height:1.45' },
      h('b', M.neuves(r.neuves.length)),
      r.deja ? ` ${M.deja(r.deja)}` : '',
      r.incomprises.length ? ` ${M.incomprises(r.incomprises)}` : ''
    ),
    r.neuves.length > 0 &&
      h(
        'div',
        { 'data-nom': 'apercu-mesures' },
        ...r.neuves
          .slice(0, 12)
          .map(m =>
            h(
              'div.ligne-resultat',
              h(
                'span',
                `${jour(m.date)} · ${m.test}${m.cote ? ` · ${T.seance.cotes[m.cote === 'g' ? 'gauche' : 'droite'].toLowerCase()}` : ''}`
              ),
              h('b', ecrire(m.valeur, m.unite))
            )
          ),
        r.neuves.length > 12 && h('span.petit', M.autres(r.neuves.length - 12))
      ),
    r.neuves.length > 0
      ? h(
          'button.btn.principal',
          {
            'data-nom': 'ajouter-mesures',
            on: {
              click: async () => {
                fermer();
                await ensemble(async () => {
                  for (const m of r.neuves) await ajouter('mesure', { ...m });
                });
                message(M.fait(r.neuves.length));
                apres();
              }
            }
          },
          M.ajouter(r.neuves.length)
        )
      : h('button.btn', { on: { click: fermer } }, T.fermer)
  ]);
}

/**
 * Restaurer : choisir le fichier, taper les 12 mots, déchiffrer.
 * @param {HTMLElement} racine
 * @param {{titre: string, retour: () => void, ouvert: (c: Contenu, entropie: Uint8Array<ArrayBuffer>) => void}} o
 * @param {{nom: string, texte: string}} [deja] fichier déjà choisi (« Ouvrir un fichier »)
 */
export async function ouvrirSauvegarde(racine, o, deja) {
  const f = deja ?? (await fichiers.choisirFichier());
  if (!f) return;
  const ent = lireEntete(f.texte);
  if (!ent.ok) {
    message(R.pasSauvegarde);
    return;
  }
  saisirMots(racine, f, ent.cree, o);
}

/**
 * @param {HTMLElement} racine
 * @param {{nom: string, texte: string}} f
 * @param {number} cree
 * @param {{titre: string, retour: () => void, ouvert: (c: Contenu, entropie: Uint8Array<ArrayBuffer>) => void}} o
 */
function saisirMots(racine, f, cree, o) {
  const err = h('p.erreur', { role: 'alert' });
  const suggestions = h('div.suggestions');
  /** @type {HTMLInputElement[]} */
  const champs = [];
  /** @type {HTMLElement[]} */
  const cases = [];
  for (let i = 0; i < 12; i++) {
    const c = /** @type {HTMLInputElement} */ (
      h('input', { type: 'text', autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', 'aria-label': T.secours.motN(i + 1) })
    );
    champs.push(c);
    cases.push(h('label', h('span', String(i + 1)), c));
  }
  /** @param {number} i */
  const etatCase = i => {
    const v = champs[i].value.trim();
    cases[i].classList.toggle('bon', !!reconnaitre(v));
    cases[i].classList.remove('faux');
  };
  /** @param {number} i */
  const fixer = i => {
    const m = reconnaitre(champs[i].value);
    if (m) champs[i].value = m;
    etatCase(i);
  };
  champs.forEach((c, i) => {
    c.addEventListener('input', () => {
      err.textContent = '';
      const morceaux = decouper(c.value);
      if (morceaux.length > 1) {
        // plusieurs mots collés : on les répartit
        morceaux.slice(0, 12 - i).forEach((m, k) => {
          champs[i + k].value = m;
          fixer(i + k);
        });
        suggestions.replaceChildren();
        champs[Math.min(11, i + morceaux.length)].focus();
        return;
      }
      const prop = c.value.trim() ? completer(c.value).slice(0, 4) : [];
      suggestions.replaceChildren(
        ...prop.map(m =>
          h(
            'button.puce',
            {
              type: 'button',
              on: {
                click: () => {
                  c.value = m;
                  etatCase(i);
                  suggestions.replaceChildren();
                  (champs[i + 1] ?? btn).focus();
                }
              }
            },
            m
          )
        )
      );
      etatCase(i);
    });
    c.addEventListener('blur', () => fixer(i));
    c.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fixer(i);
        suggestions.replaceChildren();
        (champs[i + 1] ?? btn).focus();
      }
    });
  });
  const btn = /** @type {HTMLButtonElement} */ (
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            champs.forEach((_, i) => fixer(i));
            const tapes = champs.map(c => c.value.trim()).filter(Boolean);
            if (tapes.length < 12) {
              err.textContent = R.manque(tapes.length);
              return;
            }
            const r = await depuisMots(champs.map(c => c.value));
            if (!r.ok) {
              if (r.raison === 'inconnu' && r.position !== undefined) {
                err.textContent = R.motInconnu(r.position + 1);
                cases[r.position].classList.add('faux');
                champs[r.position].focus();
              } else err.textContent = R.controle;
              return;
            }
            btn.disabled = true;
            btn.textContent = R.attente;
            try {
              const contenu = await dechiffrerSauvegarde(r.entropie, f.texte);
              o.ouvert(contenu, r.entropie);
            } catch (e) {
              err.textContent = /** @type {Error} */ (e).message === 'cle' ? R.pasCesMots : R.illisible;
              btn.disabled = false;
              btn.textContent = R.ouvrir;
            }
          }
        }
      },
      R.ouvrir
    )
  );
  const ko = Math.max(1, Math.round(f.texte.length / 1024));
  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: o.retour } }, '‹'), h('h1', o.titre)),
      h(
        'div.contenu',
        h(
          'section.carte.fichier-carte',
          { style: 'padding:12px 14px' },
          h('span.ico', picto(PICTOS.cadenas, { taille: 20, trait: 2.2 })),
          h(
            'span',
            { style: 'flex:1;display:flex;flex-direction:column;gap:2px;min-width:0' },
            h('b', { style: 'overflow-wrap:anywhere' }, f.nom),
            h('span.petit', R.duJour(date(cree, { day: 'numeric', month: 'short', year: 'numeric' }), `${ko}\u00a0Ko`))
          ),
          h('button.btn.petit-btn', { on: { click: () => ouvrirSauvegarde(racine, o) } }, R.changer)
        ),
        h('p', { style: 'margin:0;line-height:1.45' }, R.tape1, h('b', R.tape2), R.tape3),
        h('div.saisie-mots', ...cases),
        suggestions,
        h('p.petit', R.controleAide),
        err
      ),
      h('div.bas', btn)
    )
  );
  champs[0].focus();
}

/**
 * Écran « Tout est revenu » (résumé d'une sauvegarde ouverte).
 * @param {HTMLElement} racine
 * @param {Contenu} c
 * @param {{titre: string, texte?: string, bouton: string, suite: () => void, retour?: () => void}} o
 */
export function ecranResume(racine, c, o) {
  const r = resumeContenu(c);
  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', o.retour && h('button.icone', { 'aria-label': T.retour, on: { click: o.retour } }, '‹'), h('h1', o.titre)),
      h(
        'div.contenu',
        h(
          'section.carte',
          { style: 'gap:8px' },
          h('h2', R.revenu),
          ...R.resume(r).map(x => h('span', { style: 'font-size:calc(15px*var(--t))' }, x)),
          r.derniere ? h('span.petit', R.derniere(date(r.derniere, { weekday: 'long', day: 'numeric', month: 'short' }))) : null
        ),
        c.ignores ? h('div.rappel', { style: 'padding:10px 12px', 'data-nom': 'ignores' }, h('span', R.ignores(c.ignores))) : null,
        o.texte && h('p', { style: 'margin:0;line-height:1.45' }, o.texte)
      ),
      h('div.bas', h('button.btn.principal', { on: { click: o.suite } }, o.bouton))
    )
  );
}

/**
 * Ajoute une sauvegarde au téléphone (Q16) : rien n'est effacé, fusion champ
 * par champ. Le carnet de la sauvegarde devient le mien ; ce que j'avais noté
 * ici sous un autre carnet le rejoint.
 * @param {Contenu} c
 * @param {Uint8Array<ArrayBuffer>} entropie
 * @param {{neuf: boolean}} o  neuf : téléphone qui vient d'être configuré
 */
export async function integrer(c, entropie, o) {
  await coffre.toutOuvrir();
  const ancien = proprietaire();
  // 1.7.2 (AC11) : le carnet, ce qui le rejoint et la sauvegarde s'écrivent ensemble ; interrompu, tout reste comme avant
  await coffre.enUneFois(async () => {
    if (ancien && ancien !== c.carnet) {
      const profilRecu = c.elements.some(e => e.type === 'profil' && e.carnet === c.carnet && e.champs.supprime?.v !== true);
      for (const e of coffre.tous().filter(x => x.carnet === ancien)) {
        const deplace = { ...e, carnet: c.carnet };
        if (e.type === 'profil' && profilRecu) deplace.champs = { ...e.champs, supprime: { v: true, t: Date.now(), a: c.carnet } };
        await coffre.enregistrer(deplace);
      }
    }
    await coffre.ecrireMetaAvec('carnet', c.carnet);
    await coffre.importer(c.elements);
  });
  fixerCarnet(c.carnet);
  if (!(await coffre.metaSecours())) await coffre.garderSecours(entropie, { verifiee: Date.now() });
  if (o.neuf) {
    const t = c.reglages.theme;
    if (t === 'auto' || t === 'clair' || t === 'sombre') await theme.choisir(t);
    if (typeof c.reglages.rappelSauvegarde === 'number') await ecrireMeta('rappelSauvegarde', c.reglages.rappelSauvegarde);
    // la sauvegarde qu'on vient d'ouvrir compte comme la dernière
    await ecrireMeta('derniereSauvegarde', Date.now());
  }
  await chargerEtat();
}

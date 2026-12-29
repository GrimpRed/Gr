// La séance en falaise : secteur, projets en tête, ✓ · sec · ✗, voie ajoutée sur place.

import { tuilesDuFil } from '../seance/fil.js';
import { garderEveille } from '../../adaptateurs/eveil.js';
import { preparerSon } from '../../adaptateurs/son.js';
import { auPremierEssai, bilanLigne, estGrandeVoie, longueursDe, numeroDe } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { seNote } from '../../noyau/projet.js';
import { ajouter, monCarnet, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message } from '../commun/dom.js';
import { listeUn } from '../commun/filtres.js';
import { ecrans } from '../registre.js';
import { carteAuProgramme } from '../seance/auprogramme.js';
import { bande } from '../seance/bande.js';
import { passagesDe } from '../seance/passages.js';
import { reposAuto, reposParDefaut } from '../seance/repos.js';
import { bas, menu } from './basfalaise.js';
import { panneauLigne } from './editeurligne.js';
import {
  avecTout,
  boutonLigne,
  lignesDuSite,
  marque,
  mesSites,
  nomDe,
  nomLigne,
  passagesLigne,
  passagesParLigne,
  secteursDuSite,
  sorteDe
} from './falaisecommun.js';
import { editeurSecteur } from './modifiersite.js';
import { ecrirePhrase } from './projet.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./falaisecommun.js').Sorte} Sorte */
/** @typedef {import('./falaisecommun.js').Resultat} Resultat */

const F = T.falaise;
const X = T.seance;

// ---------- La séance en falaise (S4) ----------
/**
 * @param {HTMLElement} racine @param {string} id @param {{retour: () => void, bilan: (id: string) => void}} nav
 * @param {{choisi?: string, point?: number|string, style?: string, ressenti?: string, jusquou?: string}} [vue]
 */
export function ecranSeanceFalaise(racine, id, nav, vue = {}) {
  const seance = coffre.trouver(id);
  if (!seance || lire(seance, 'fin', 0)) {
    nav.retour();
    return;
  }
  const site = coffre.trouver(String(lire(seance, 'salle', '')));
  const ici = (/** @type {typeof vue} */ v = {}) => ecranSeanceFalaise(racine, id, nav, v);
  if (!avecTout(racine, () => ici(vue))) return;
  garderEveille(true);
  /** @type {Sorte} */
  const act = String(lire(seance, 'activite', '')) === 'bloc' ? 'bloc' : 'voie';
  const idSite = site?.id ?? '';
  const ps = passagesDe(id),
    unParUn = ps.filter(p => !lire(p, 'enGros', false));
  const parLigne = passagesParLigne();
  const psDe = (/** @type {Element} */ l) => parLigne.get(l.id) ?? [];
  const lignes = lignesDuSite(idSite).filter(l => sorteDe(l) === act);
  const secteurs = secteursDuSite(idSite);
  // le secteur : celui qu'on a choisi, sinon celui du dernier essai ici, sinon le premier
  const cle = 'secteur-' + id;
  const sansSecteur = lignes.some(l => !secteurs.some(s => s.id === lire(l, 'secteur', '')));
  const dernierIci = coffre
    .liste('passage')
    .filter(p => p.carnet === monCarnet() && lire(p, 'salle', '') === idSite)
    .sort((x, y) => Number(lire(y, 'heure', 0)) - Number(lire(x, 'heure', 0)))[0];
  const garde =
    sessionStorage.getItem(cle) ??
    String(
      lire(/** @type {any} */ (coffre.trouver(String(dernierIci ? lire(dernierIci, 'bloc', '') : '')) ?? { champs: {} }), 'secteur', '')
    );
  const secteur = secteurs.some(s => s.id === garde)
    ? garde
    : garde === '' && sansSecteur && sessionStorage.getItem(cle) !== null
      ? ''
      : (secteurs[0]?.id ?? '');
  const choisirSecteur = (/** @type {string} */ s) => {
    sessionStorage.setItem(cle, s);
    ici({});
  };
  const estProjet = (/** @type {Element} */ l) => marque(l.id, 'actif') && !bilanLigne(l, psDe(l)).fait;
  const projets = lignes.filter(estProjet);
  const duSecteur = lignes.filter(
    l =>
      !estProjet(l) &&
      (secteurs.length ? (secteur ? lire(l, 'secteur', '') === secteur : !secteurs.some(s => s.id === lire(l, 'secteur', ''))) : true)
  );
  const nomSecteur = (/** @type {Element} */ l) =>
    secteurs.length > 1 && lire(l, 'secteur', '') !== secteur ? nomDe(secteurs.find(s => s.id === lire(l, 'secteur', ''))) : '';
  const assurage = String(lire(seance, 'assurage', '')) || 'tete';

  /** @param {Element} l @param {Resultat} r */
  const noter = async (l, r) => {
    const haut = seNote(l) && r !== 'ok' ? vue.point || (r === 'sec' ? 'top' : 0) : 0;
    const p = await ajouter('passage', {
      seance: id,
      resultat: r,
      heure: Date.now(),
      discipline: act,
      salle: idSite,
      falaise: true,
      bloc: l.id,
      assurage: act === 'voie' ? assurage : '',
      pointHaut: haut
    });
    if (reposAuto()) {
      preparerSon();
      b.lancer(reposParDefaut(act) * 60_000);
    }
    if (r === 'ok') ici(auPremierEssai(p, passagesLigne(l.id), act) ? { style: p.id } : { ressenti: p.id });
    else ici(r === 'echec' && seNote(l) && !haut ? { jusquou: p.id } : {});
  };
  const annulerDernier = async () => {
    const d = unParUn[unParUn.length - 1];
    if (d) {
      const r = await supprimer([d]);
      ici({});
      message(X.passageRetire, {
        annuler: async () => {
          await r();
          ici({});
        }
      });
    }
  };
  const grimper = (/** @type {Element} */ l) => {
    b.arreterTic();
    ecrans.ecranGrandeVoie(racine, id, l.id, () => ici({}));
  };
  const choisir = (/** @type {Element} */ l) => () => (estGrandeVoie(l) ? grimper(l) : ici(vue.choisi === l.id ? {} : { choisi: l.id }));
  const nouvelle = () =>
    panneauLigne({ site: idSite, sorte: act, secteur, surPlace: true }, l => {
      sessionStorage.setItem(cle, String(lire(l, 'secteur', '')));
      if (estGrandeVoie(l)) grimper(l);
      else ici({ choisi: l.id });
    });

  const autres = mesSites().filter(s => s.id !== idSite);

  /** @type {JourneeOuverte} */
  const O = {
    racine,
    id,
    nav,
    get vue() {
      return vue;
    },
    seance,
    site,
    ici,
    act,
    idSite,
    ps,
    psDe,
    cle,
    assurage,
    noter,
    autres,
    get b() {
      return b;
    },
    get barre5s() {
      return barre5s;
    }
  };
  const b = bande(
    racine,
    seance,
    act,
    {
      titre: `${X.activites[act]} · ${nomDe(site)}`,
      sous: ps.length ? X.nbPassages(ps.length, ps.filter(p => lire(p, 'resultat') === 'ok').length) : '',
      quitter: () => nav.retour(),
      menu: () => menu(O),
      classe: 'falaise',
      sousTemps: X.sortieLibre
    },
    () => ici({})
  );

  /** Un panneau facultatif se ferme seul après 5 s ; la barre le montre. */
  const barre5s = () => {
    const el = h('div.barre', h('span'));
    setTimeout(() => {
      if (el.isConnected) ici({});
    }, 5000);
    return el;
  };

  const liste = (/** @type {Element[]} */ l) =>
    l.map(x => boutonLigne(x, psDe(x), choisir(x), { choisie: vue.choisi === x.id, secteur: nomSecteur(x) }));
  afficher(
    racine,
    h(
      'section.ecran.seance',
      { 'data-ecran': `en-cours:${id}` },
      b.el,
      h(
        'div.contenu',
        { style: 'gap:10px' },
        carteAuProgramme(seance, false, () => ici(vue)),
        // 1.11 (RS23) : sa place est gardée dès le début
        h(
          'div.fil',
          { 'aria-label': X.fil },
          !ps.length && h('span.petit', X.filVide),
          ...tuilesDuFil(
            ps,
            id,
            p => {
              const l = coffre.trouver(String(lire(p, 'bloc', ''))),
                r = String(lire(p, 'resultat', ''));
              return h(
                'span.mini.falaise',
                { title: l ? nomLigne(l) : '' },
                String(l ? (longueursDe(l)[numeroDe(p) - 1]?.cote ?? lire(l, 'niveau', '')) : '') || '?',
                h('span.point', { class: r }, r === 'ok' ? '✓' : r === 'sec' ? 's' : '✗')
              );
            },
            () => ici({})
          ),
          unParUn.length > 0 && h('span', { style: 'flex:1' }),
          unParUn.length > 0 &&
            h(
              'button.btn.petit-btn',
              {
                'aria-label': T.projet.phraseDernier,
                'data-nom': 'phrase-dernier',
                on: { click: () => ecrirePhrase(unParUn[unParUn.length - 1].id, () => ici({})) }
              },
              '✎'
            ),
          unParUn.length > 0 && h('button.btn.petit-btn', { 'aria-label': X.annulerDernier, on: { click: annulerDernier } }, '↶')
        ),
        // 1.11 (RS40) : les secteurs d'un site dans une liste, quel que soit leur nombre
        h(
          'div.barre-filtres',
          secteurs.length > 0 &&
            listeUn({
              nom: 'secteur',
              aria: F.secteurs,
              choix: [...secteurs.map(s => ({ k: s.id, lib: nomDe(s) })), ...(sansSecteur ? [{ k: '', lib: F.sansSecteur }] : [])],
              choisi: secteur,
              choisir: choisirSecteur
            }),
          h(
            'button.btn.insecable',
            {
              on: {
                click: () =>
                  editeurSecteur(idSite, undefined, s => {
                    if (s) sessionStorage.setItem(cle, s.id);
                    ici({});
                  })
              }
            },
            F.plusSecteur
          )
        ),
        projets.length > 0 &&
          h(
            'section.carte',
            { 'data-nom': 'projets', style: 'gap:4px' },
            h('div.ligne-titre-carte', h('b', F.projetsIci), h('span.petit', String(projets.length))),
            h('div.lignes.lignes-plates', ...liste(projets))
          ),
        h(
          'section.carte',
          { 'data-nom': 'lignes', style: 'gap:4px' },
          h(
            'div.ligne-titre-carte',
            h('b', (secteurs.length ? F.lignesDuSecteur : F.lignesDuSite)[act]),
            h('span.petit', String(duSecteur.length))
          ),
          !duSecteur.length && !projets.length && h('p.petit', { style: 'margin:0' }, F.secteurVide),
          h(
            'div.lignes.lignes-plates',
            ...liste(duSecteur),
            h(
              'button.ligne.ligne-topo',
              { on: { click: nouvelle } },
              h('span.cote-ligne.vide', '+'),
              h('span.lib', F.surPlace[act], h('span.petit', F.surPlaceAide))
            )
          )
        )
      ),
      bas(O)
    )
  );
}

/**
 * Une journée de falaise ouverte : le site, ses lignes, les passages, et les gestes de l'écran.
 * @typedef {{
 *   racine: HTMLElement,
 *   id: string,
 *   nav: { retour: () => void; bilan: (id: string) => void; },
 *   vue: {choisi?: string, point?: number|string, style?: string, ressenti?: string, jusquou?: string},
 *   seance: Element,
 *   site: Element|undefined,
 * ici: (v?: { choisi?: string | undefined; point?: string | number | undefined; style?: string | undefined; ressenti?: string |
 * undefined; jusquou?: string | undefined; }) => void,
 *   act: "voie" | "bloc",
 *   idSite: string,
 *   ps: import('../../noyau/modele.js').Element[],
 *   psDe: (l: import('../../noyau/modele.js').Element) => import('../../noyau/modele.js').Element[],
 *   cle: string,
 *   assurage: string,
 *   noter: (l: import('../../noyau/modele.js').Element, r: import('./falaisecommun.js').Resultat) => Promise<void>,
 *   autres: import('../../noyau/modele.js').Element[],
 *   b: { el: HTMLElement; repos: HTMLElement; lancer: (ms: number) => void; arreter: () => void; arreterTic: () => void; },
 *   barre5s: () => HTMLElement,
 * }} JourneeOuverte
 */

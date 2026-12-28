// La fiche d'un site et son topo ; le recevoir ou le partager en clair (jamais les essais).

import { COTES_TOPO } from '../../noyau/echelles.js';
import { bilanLigne, lireTopo } from '../../noyau/falaise.js';
import { fusionnerElement } from '../../noyau/fusion.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau, picto } from '../commun/dom.js';
import { crayon, ICO, section } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { panneauLigne } from './editeurligne.js';
import { avecTout, boutonLigne, lignesDuSite, marque, nomDe, passagesParLigne, secteursDuSite, sorteDe } from './falaisecommun.js';
import { editeurSecteur } from './modifiersite.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./falaisecommun.js').Sorte} Sorte */

const F = T.falaise;

// ---------- Les sites ----------
/**
 * Un site en une ligne (Outils › Mes lieux).
 * @param {HTMLElement} racine
 * @param {Element} s
 * @param {() => void} ici
 */
export const ligneSite = (racine, s, ici) =>
  h(
    'div.carte-salle.carte-site',
    { class: lire(s, 'archive', false) ? 'archive' : '' },
    h(
      'button.corps-salle',
      { on: { click: () => ficheSite(racine, s.id, ici) } },
      h('b', nomDe(s)),
      h('span', resumeTopo(s, lignesDuSite(s.id)))
    ),
    crayon(T.salles.modifierSalle(nomDe(s)), () => ecrans.modifierSite(racine, s.id, ici))
  );

/** « calcaire · 3 secteurs · 41 voies ». @param {Element} s @param {Element[]} l */
function resumeTopo(s, l) {
  const n = secteursDuSite(s.id).length;
  return [
    lire(s, 'roche', '') ? F.roches[/** @type {'gres'} */ (lire(s, 'roche', ''))]?.toLowerCase() : '',
    n ? F.nSecteurs(n) : '',
    F.nLignes(l.filter(x => sorteDe(x) === 'voie').length, l.filter(x => sorteDe(x) === 'bloc').length)
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Un nouveau site : son nom, rien d'autre (aussi depuis ▶, sur place). @param {(site: Element) => void} fini */
export function nouveauSite(fini) {
  panneau(F.nouveauSite, fermer => {
    const nom = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 60, autocomplete: 'off' }));
    const err = h('p.erreur', { role: 'alert' });
    return [
      h('label.champ', F.nomSite, nom),
      err,
      h('p.petit', { style: 'margin:0' }, F.ajouterIci),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              if (!nom.value.trim()) {
                err.textContent = F.nomManque;
                return;
              }
              const s = await ajouter('site', { nom: nom.value.trim() });
              fermer();
              fini(s);
            }
          }
        },
        F.creer
      )
    ];
  });
}

/** Groupes repliés d'un site, gardés tant que l'app tourne. */
const REPLIES = new Set();

/** @type {Map<string, 'secteur'|'cote'|'miennes'>} */
const VUES = new Map();

/**
 * La fiche d'un site : son topo (Out4).
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function ficheSite(racine, id, retour) {
  const site = coffre.trouver(id);
  if (!site || lire(site, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheSite(racine, id, retour);
  if (!avecTout(racine, ici)) return;
  const lignes = lignesDuSite(id),
    retirees = lignesDuSite(id, true),
    secteurs = secteursDuSite(id);
  const parLigne = passagesParLigne();
  const psDe = (/** @type {Element} */ l) => parLigne.get(l.id) ?? [];
  const sorties = coffre.liste('seance').filter(s => s.carnet === monCarnet() && lire(s, 'salle', '') === id).length;
  const bilans = new Map([...lignes, ...retirees].map(l => [l.id, bilanLigne(l, psDe(l))]));
  const faites = [...bilans.values()].filter(b => b.fait).length;
  const projets = lignes.filter(l => marque(l.id, 'actif') && !bilans.get(l.id)?.fait).length;
  const vue = VUES.get(id) ?? 'secteur';
  const nomSecteur = (/** @type {Element} */ l) => nomDe(coffre.trouver(String(lire(l, 'secteur', ''))));
  const ouvrir = (/** @type {Element} */ l) => () => ecrans.ficheLigne(racine, l.id, ici);
  /**
   * @param {string} cle
   * @param {string} titre
   * @param {string} sous
   * @param {Element[]} l
   * @param {boolean} [avecSecteur]
   */
  const groupe = (cle, titre, sous, l, avecSecteur) => {
    const k = `${id}:${cle}`,
      ouvert = !REPLIES.has(k);
    return h(
      'section.groupe-blocs',
      h(
        'button.tete-groupe',
        {
          'aria-expanded': String(ouvert),
          on: {
            click: () => {
              if (ouvert) REPLIES.add(k);
              else REPLIES.delete(k);
              ici();
            }
          }
        },
        h('span', { style: 'flex:1;text-align:left;display:flex;flex-direction:column' }, h('b', titre), sous && h('span.petit', sous)),
        h('span.petit', F.nLignes(l.filter(x => sorteDe(x) === 'voie').length, l.filter(x => sorteDe(x) === 'bloc').length)),
        h('span', { 'aria-hidden': 'true', style: 'width:14px' }, ouvert ? '▾' : '▸')
      ),
      ouvert &&
        l.length > 0 &&
        h('div.lignes', ...l.map(x => boutonLigne(x, psDe(x), ouvrir(x), { secteur: avecSecteur ? nomSecteur(x) : '' })))
    );
  };
  /** @returns {Array<HTMLElement|null>} */
  const corps = () => {
    if (vue === 'secteur') {
      const sans = lignes.filter(l => !secteurs.some(s => s.id === lire(l, 'secteur', '')));
      return [
        ...secteurs.map(s =>
          groupe(
            s.id,
            nomDe(s),
            [
              Number(lire(s, 'approche', 0)) ? F.approcheN(Number(lire(s, 'approche', 0))) : '',
              lire(s, 'orientation', '') ? F.orientations[/** @type {'N'} */ (lire(s, 'orientation', ''))] : ''
            ]
              .filter(Boolean)
              .join(' · '),
            lignes.filter(l => lire(l, 'secteur', '') === s.id)
          )
        ),
        sans.length
          ? secteurs.length
            ? groupe('-', F.sansSecteur, '', sans)
            : h('div.lignes', ...sans.map(x => boutonLigne(x, psDe(x), ouvrir(x))))
          : null
      ];
    }
    if (vue === 'cote') {
      const cotes = [...new Set(lignes.map(l => `${sorteDe(l)}|${lire(l, 'niveau', '')}`))].sort((a, b) => {
        const [da, ca] = a.split('|'),
          [db, cb] = b.split('|');
        const i = (/** @type {string} */ d, /** @type {string} */ c) =>
          (d === 'bloc' ? 1000 : 0) + (c ? COTES_TOPO[/** @type {Sorte} */ (d)].indexOf(c) : 900);
        return i(da, ca) - i(db, cb);
      });
      const deux = new Set(lignes.map(sorteDe)).size > 1;
      return cotes.map(k => {
        const [d, c] = k.split('|');
        return groupe(
          `cote:${k}`,
          `${deux ? `${F.titreLigne[/** @type {Sorte} */ (d)]} ` : ''}${c || F.sansCote}`,
          '',
          lignes.filter(l => sorteDe(l) === d && lire(l, 'niveau', '') === c),
          true
        );
      });
    }
    const m = lignes.filter(l => psDe(l).length || marque(l.id, 'actif') || marque(l.id, 'etoile'));
    const rang = (/** @type {Element} */ l) =>
      marque(l.id, 'actif') && !bilans.get(l.id)?.fait ? 0 : marque(l.id, 'etoile') && !psDe(l).length ? 1 : 2;
    m.sort((a, b) => rang(a) - rang(b) || (bilans.get(b.id)?.dernier ?? 0) - (bilans.get(a.id)?.dernier ?? 0));
    return [
      m.length
        ? h('div.lignes', ...m.map(l => boutonLigne(l, psDe(l), ouvrir(l), { secteur: nomSecteur(l) })))
        : h('p.aide', F.aucuneMienne)
    ];
  };
  const infos = [
    Number(lire(site, 'approche', 0)) ? F.approcheN(Number(lire(site, 'approche', 0))) : '',
    lire(site, 'orientation', '') ? F.orientations[/** @type {'N'} */ (lire(site, 'orientation', ''))] : '',
    Number(lire(site, 'corde', 0)) ? F.cordeN(Number(lire(site, 'corde', 0))) : ''
  ]
    .filter(Boolean)
    .join(' · ');
  const acces = String(lire(site, 'acces', ''));
  const plus = (/** @type {Sorte} */ d) =>
    h(
      'button.btn.ajout',
      { on: { click: () => panneauLigne({ site: id, sorte: d, secteur: secteurs.at(-1)?.id ?? '' }, ici) } },
      F.plusLigne[d]
    );
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `site:${id}|${vue}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', nomDe(site)),
        h(
          'button.icone',
          { 'aria-label': T.salles.modifierSalle(nomDe(site)), on: { click: () => ecrans.modifierSite(racine, id, ici) } },
          '⋯'
        )
      ),
      h(
        'div.contenu',
        h(
          'section.entete-salle.avec-graphe.carte-site',
          h('b', resumeTopo(site, lignes)),
          h('span', [F.sorties(sorties), F.nFaites(faites), F.nProjets(projets)].join(' · ')),
          infos && h('span', infos)
        ),
        acces &&
          h('div.rappel', { style: 'padding:10px 12px;gap:2px' }, h('b', F.acces), h('span', { style: 'white-space:pre-line' }, acces)),
        lignes.length > 0 &&
          h(
            'div.segments',
            { role: 'group', 'aria-label': F.ranger },
            .../** @type {const} */ (['secteur', 'cote', 'miennes']).map(k =>
              h(
                'button',
                {
                  'aria-pressed': String(vue === k),
                  on: {
                    click: () => {
                      VUES.set(id, k);
                      ici();
                    }
                  }
                },
                F.vues[k]
              )
            )
          ),
        !lignes.length &&
          !secteurs.length &&
          h('div.vide', picto(ICO.falaise, { taille: 28 }), h('strong', F.aucuneLigne), h('span', F.topoAide)),
        ...(lignes.length || secteurs.length ? corps() : []),
        vue === 'secteur' && h('button.btn.ajout.moyen', { on: { click: () => editeurSecteur(id, undefined, ici) } }, F.plusSecteur),
        retirees.length > 0 &&
          section(`site:${id}:retirees`, F.retirees, T.salles.historiqueGarde(retirees.length), () =>
            retirees.map(l => boutonLigne(l, psDe(l), ouvrir(l)))
          )
      ),
      h('div.bas.rangee', plus('voie'), plus('bloc'))
    )
  );
}

/**
 * Un topo reçu s'ajoute, par fusion ; rien n'est effacé.
 * @param {string} texte
 * @returns {Promise<boolean>}
 */
export async function importerTopo(texte) {
  try {
    const els = lireTopo(texte);
    await coffre.toutOuvrir();
    await coffre.enUneFois(async () => {
      for (const e of els) {
        const deja = coffre.trouver(e.id);
        if (deja && deja.type !== e.type) continue; // un fichier ne change jamais autre chose qu'un topo
        await coffre.enregistrer(deja ? fusionnerElement(deja, e) : { ...e, carnet: monCarnet(), auteur: monCarnet() });
      }
    });
    message(F.recu(nomDe(els.find(e => e.type === 'site'))));
    return true;
  } catch {
    message(F.refuse);
    return false;
  }
}

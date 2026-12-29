// Outils › Mes activités (Gᴿ 1.4.1, Q410, Q411, Q413, toile page 28, Ac1 et Ac2) : les quatre de base et celles à soi,
// ce qu'on y note, et celles qu'on masque. Rien d'une séance n'est jamais effacé ici.

import { activites } from '../../mots/activites.js';
import { COULEURS_ACT, formeInitiale, nomNormal, usages } from '../../noyau/activites.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesActivites, mesCycles, mesModeles, mesObjectifs, mesPrevues, mesSeances, touteLaCarriere } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/activites.js').Activite} Activite */

const A = T.activites;

/** Où une activité sert encore. @param {string} cle */
const usagesDe = cle =>
  usages(cle, { seances: mesSeances(), prevues: mesPrevues(), cycles: mesCycles(), modeles: mesModeles(), objectifs: mesObjectifs() });

/** Ce qu'une activité note, en une ligne. @param {Activite} a */
function resume(a) {
  if (!a.amoi) return A.base[/** @type {'bloc'} */ (a.cle)];
  const l = [
    a.distance && A.note.distance,
    a.denivele && A.note.denivele,
    a.etapes && A.note.etapes,
    a.nombre && a.nombre.toLowerCase()
  ].filter(Boolean);
  return `${l.length ? l.join(', ') : A.dureeSeule} · ${A.aMoi}`;
}

/**
 * Masquer ou remettre ; une activité de base n'a un élément que pour ça.
 * @param {Activite} a
 * @param {boolean} masquee
 */
async function masquer(a, masquee) {
  if (masquee && mesActivites().filter(x => !x.masquee).length <= 1) {
    message(A.derniere);
    return false;
  }
  const e = a.id ? coffre.trouver(a.id) : undefined;
  if (e) await changer(e, { masquee });
  else await ajouter('activite', { base: a.cle, masquee });
  message(masquee ? A.masquee(a.nom) : A.remise(a.nom));
  return true;
}

/** Ranger à la main : gardé tant que l'app tourne. */
let ranger = false;

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranActivites(racine, retour) {
  const ici = () => ecranActivites(racine, retour);
  touteLaCarriere('[data-ecran="activites"]', ici);
  /**
   * Monter ou descendre : toute la liste reçoit sa place (Q433).
   * @param {number} i
   * @param {number} j
   */
  const deplacer = async (i, j) => {
    const ordre = [...visibles.map(a => a.cle), ...masquees.map(a => a.cle)];
    [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
    await ensemble(async () => {
      for (const [k, cle] of ordre.entries()) {
        const a = l.find(x => x.cle === cle),
          e = a?.id ? coffre.trouver(a.id) : undefined;
        if (!e) await ajouter('activite', { base: cle, masquee: false, rang: k + 1 });
        else if (Number(lire(e, 'rang', 0)) !== k + 1) await changer(e, { rang: k + 1 });
      }
    });
    ici();
  };
  const l = mesActivites(),
    visibles = l.filter(a => !a.masquee),
    masquees = l.filter(a => a.masquee);
  const ouvrir = (/** @type {Activite} */ a) =>
    a.amoi
      ? editeur(racine, ici, a)
      : panneau(a.nom, fermer => [
          h('p.petit', { style: 'margin:0' }, resume(a)),
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                'data-nom': 'masquer',
                on: {
                  click: async () => {
                    fermer();
                    await masquer(a, true);
                    ici();
                  }
                }
              },
              h('span.lib', A.masquer, h('span.petit', A.masquerAide))
            )
          )
        ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'activites' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', A.titre)),
        h('button.icone', { 'aria-label': A.nouvelle, 'data-nom': 'nouvelle-activite', on: { click: () => editeur(racine, ici) } }, '+')
      ),
      h(
        'div.contenu',
        visibles.length > 1 &&
          h(
            'div.ligne-titre-carte',
            h('span.petit', ranger ? A.rangerAide : ''),
            h(
              'button.btn.petit-btn',
              {
                'data-nom': 'ranger',
                'aria-pressed': String(ranger),
                on: {
                  click: () => {
                    ranger = !ranger;
                    ici();
                  }
                }
              },
              ranger ? A.rangerFini : A.ranger
            )
          ),
        ranger
          ? h(
              'div.lignes',
              { 'data-nom': 'mes-activites' },
              ...visibles.map((a, i) =>
                h(
                  'div.ligne',
                  { 'data-activite': a.nom },
                  lettreAct(a.cle),
                  h('span.lib', a.nom),
                  h('button.pas', { 'aria-label': A.monter(a.nom), disabled: i === 0, on: { click: () => deplacer(i, i - 1) } }, '↑'),
                  h(
                    'button.pas',
                    { 'aria-label': A.descendre(a.nom), disabled: i === visibles.length - 1, on: { click: () => deplacer(i, i + 1) } },
                    '↓'
                  )
                )
              )
            )
          : h(
              'div.lignes',
              { 'data-nom': 'mes-activites' },
              ...visibles.map(a =>
                h(
                  'button.ligne',
                  { 'data-activite': a.nom, on: { click: () => ouvrir(a) } },
                  lettreAct(a.cle),
                  h('span.lib', a.nom, h('span.petit', resume(a))),
                  h('span.mot-charge', { class: a.charge ? '' : 'hors' }, a.charge ? A.charge : A.horsCharge),
                  h('span.fleche', { 'aria-hidden': 'true' }, '›')
                )
              )
            ),
        masquees.length > 0 &&
          h(
            'section.carte',
            { 'data-nom': 'masquees', style: 'gap:6px' },
            h('h2', A.masquees, h('span.petit', String(masquees.length))),
            ...masquees.map(a =>
              h(
                'div.ligne-initiale',
                { 'data-activite': a.nom },
                lettreAct(a.cle),
                h(
                  'span',
                  { style: 'flex:1;display:flex;flex-direction:column' },
                  h('b', a.nom),
                  h('span.petit', A.gardees(usagesDe(a.cle).seances))
                ),
                a.amoi &&
                  h(
                    'button.btn.petit-btn',
                    { 'aria-label': `${A.modifier} : ${a.nom}`, on: { click: () => editeur(racine, ici, a) } },
                    '✎'
                  ),
                h(
                  'button.btn.petit-btn',
                  {
                    'aria-label': `${A.remettre} : ${a.nom}`,
                    on: {
                      click: async () => {
                        await masquer(a, false);
                        ici();
                      }
                    }
                  },
                  A.remettre
                )
              )
            ),
            h('span.petit', A.masqueesAide)
          )
      )
    )
  );
}

/**
 * Créer une activité, ou changer une des siennes (Ac2).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {Activite} [a]
 */
function editeur(racine, retour, a) {
  const l = mesActivites();
  // d'office, la première couleur pas encore prise
  const libre = COULEURS_ACT.find(c => !l.some(x => x.amoi && x.couleur === c)) ?? COULEURS_ACT[l.length % COULEURS_ACT.length];
  const v = {
    nom: a?.nom ?? '',
    couleur: a?.couleur ?? libre,
    distance: a?.distance ?? false,
    denivele: a?.denivele ?? false,
    etapes: a?.etapes ?? false,
    avecNombre: Boolean(a?.nombre),
    nombre: a?.nombre ?? '',
    unite: a?.unite ?? '',
    charge: a?.charge ?? true,
    initiale: a ? String(lire(/** @type {any} */ (coffre.trouver(a.id) ?? { champs: {} }), 'initiale', '')) : ''
  };
  const err = h('p.erreur', { role: 'alert' });
  const zoneCouleur = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }),
    zoneNote = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }),
    zoneCharge = h('div.lignes.lignes-plates');
  const champ = (
    /** @type {'nom'|'nombre'|'unite'|'initiale'} */ k,
    /** @type {string} */ lib,
    /** @type {number} */ max,
    aide = '',
    apres = () => {}
  ) =>
    h(
      'label.champ',
      { style: 'flex:1;min-width:0' },
      lib,
      h('input.texte', {
        type: 'text',
        maxlength: max,
        value: v[k],
        placeholder: aide,
        autocomplete: 'off',
        on: {
          input: (/** @type {Event} */ e) => {
            v[k] = /** @type {HTMLInputElement} */ (e.target).value;
            err.textContent = '';
            apres();
          }
        }
      })
    );
  /** L'initiale telle qu'elle sera, parmi les autres. */
  const initiale = () => {
    const el = /** @type {any} */ ({ id: a?.id ?? '~', type: 'activite', champs: { nom: { v: v.nom }, initiale: { v: v.initiale } } });
    const autres = coffre.liste('activite').filter(x => x.id !== a?.id && l.some(y => y.id === x.id));
    return v.nom.trim() ? (activites([...autres, el]).find(x => x.cle === el.id)?.initiale ?? '') : '';
  };
  const dessinerCouleur = () => {
    const i = initiale();
    zoneCouleur.replaceChildren(
      h('span.etiquette', A.couleur),
      h(
        'div.couleurs-act',
        { role: 'group', 'aria-label': A.couleur },
        ...COULEURS_ACT.map(c =>
          h('button', {
            class: `c-${c}`,
            'aria-label': A.couleurs[c],
            'aria-pressed': String(v.couleur === c),
            on: {
              click: () => {
                v.couleur = c;
                dessinerCouleur();
              }
            }
          })
        )
      ),
      h(
        'div.ligne-initiale',
        h('span.lettre-act.perso', { class: `c-${v.couleur}${i.length > 1 ? ' deux' : ''}`, 'data-nom': 'initiale' }, i),
        h('span.petit', A.initialeAide)
      ),
      aideInitiale()
    );
  };
  // 1.5 (Q435) : l'athlète la choisit ; si elle est déjà prise, l'app le dit sans bloquer
  const aideInitiale = () => {
    const c = formeInitiale(v.initiale),
      autre = c && l.find(x => x.cle !== a?.cle && x.initiale === c);
    return h(
      'span.petit',
      { 'data-nom': 'aide-initiale', role: 'status' },
      autre ? A.initialePrise(c, autre.nom) : !c && v.nom.trim() ? A.initialeProposee(initiale()) : ''
    );
  };
  const inter = (
    /** @type {'distance'|'denivele'|'etapes'|'avecNombre'|'charge'} */ k,
    /** @type {string} */ lib,
    /** @type {string} */ aide,
    /** @type {() => void} */ apres
  ) =>
    h(
      'button.ligne',
      {
        role: 'switch',
        'aria-checked': String(v[k]),
        on: {
          click: () => {
            v[k] = !v[k];
            err.textContent = '';
            apres();
          }
        }
      },
      h('span.lib', lib, h('span.petit', aide)),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    );
  const dessinerNote = () =>
    zoneNote.replaceChildren(
      h(
        'div.lignes.lignes-plates',
        inter('distance', A.distance, A.distanceAide, dessinerNote),
        inter('denivele', A.denivele, A.deniveleAide, dessinerNote),
        inter('etapes', A.etapes, A.etapesAide, dessinerNote),
        inter('avecNombre', A.nombre, A.nombreAide, dessinerNote)
      ),
      ...(v.avecNombre
        ? [
            h(
              'div.rangee',
              { style: 'flex-wrap:nowrap;align-items:flex-end' },
              champ('nombre', A.sonNom, 30, A.sonNomExemple),
              champ('unite', A.unite, 10)
            )
          ]
        : [])
    );
  const dessinerCharge = () => zoneCharge.replaceChildren(inter('charge', A.compteCharge, A.compteChargeAide, dessinerCharge));
  dessinerCouleur();
  dessinerNote();
  dessinerCharge();

  const enregistrer = async () => {
    const nom = v.nom.trim(),
      nombre = v.avecNombre ? v.nombre.trim() : '';
    if (!nom) {
      err.textContent = A.nomManque;
      return;
    }
    if (
      [...l.filter(x => x.cle !== a?.cle).map(x => x.nom), T.seance.activites.tests, T.seance.activites.competition].some(
        n => nomNormal(n) === nomNormal(nom)
      )
    ) {
      err.textContent = A.nomPris;
      return;
    }
    if (v.avecNombre && !nombre) {
      err.textContent = A.nombreManque;
      return;
    }
    const champs = {
      nom,
      couleur: v.couleur,
      distance: v.distance,
      denivele: v.denivele,
      etapes: v.etapes,
      nombre,
      unite: nombre ? v.unite.trim() : '',
      charge: v.charge,
      initiale: formeInitiale(v.initiale)
    };
    const e = a ? coffre.trouver(a.id) : undefined;
    if (e) await changer(e, champs);
    else await ajouter('activite', { base: '', ...champs, masquee: false });
    retour();
    message(e ? A.enregistree : A.creee(nom));
  };
  const oter = async () => {
    const e = a && coffre.trouver(a.id);
    if (!a || !e) return;
    // les autres années comptent aussi avant de dire qu'elle n'a aucune séance
    if (!coffre.estToutOuvert()) await coffre.toutOuvrir();
    const u = usagesDe(a.cle);
    if (u.seances || u.ailleurs) {
      message(A.pasSupprimer(u.seances));
      return;
    }
    const r = await supprimer([e]);
    retour();
    message(A.supprimee, {
      annuler: async () => {
        await r();
        retour();
      }
    });
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'activite' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', a ? A.modifier : A.nouvelle), a && h('span.sous-titre', a.nom))
      ),
      h(
        'div.contenu',
        h(
          'section.carte',
          { style: 'gap:10px' },
          champ('nom', A.nom, 30, '', dessinerCouleur),
          champ('initiale', A.initiale, 2, '', dessinerCouleur),
          zoneCouleur
        ),
        h('section.carte', { style: 'gap:8px' }, h('h2', A.ceQuOnNote), h('span.petit', A.ceQuOnNoteAide), zoneNote),
        h('section.carte', { style: 'gap:6px' }, zoneCharge, h('span.petit', A.chargePasse)),
        a &&
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                'data-nom': 'masquer',
                on: {
                  click: async () => {
                    if (await masquer(a, !a.masquee)) retour();
                  }
                }
              },
              h('span.lib', a.masquee ? A.remettre : A.masquer, !a.masquee && h('span.petit', A.masquerAide))
            ),
            h(
              'button.ligne',
              { 'data-nom': 'supprimer-activite', on: { click: oter } },
              h('span.lib', { style: 'color:var(--echec-texte)' }, A.supprimer)
            )
          )
      ),
      h(
        'div.bas',
        err,
        h('button.btn.principal', { 'data-nom': 'enregistrer-activite', on: { click: enregistrer } }, a ? T.enregistrer : A.creer)
      )
    )
  );
}

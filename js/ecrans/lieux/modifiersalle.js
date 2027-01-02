// « ⋯ » d'une salle (1.17, R90) : son nom, sa couleur, ce qu'on y trouve, l'archiver, la retirer. Ses cotes, ses secteurs et son
// partage ont chacun leur page, ouverte depuis la fiche de la salle.

import * as fichiers from '../../adaptateurs/fichiers.js';
import { LIEUX, niveauxDuModele } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { exporterSalle } from '../../noyau/partageSalle.js';
import { avecSalle } from '../../noyau/retirer.js';
import { changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { blocsDe, classeSalle, disciplinesDe, nomPris } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */

const S = T.salles;

/** @param {string} id @param {() => void} apres ce qui se redessine @param {() => void} parti la salle n'est plus là */
export function panneauSalle(id, apres, parti) {
  const salle = /** @type {Element} */ (coffre.trouver(id)),
    avant = disciplinesDe(salle),
    archivee = Boolean(lire(salle, 'archive', false)),
    etat = { disciplines: [...avant], couleur: Number(classeSalle(salle).slice(2)), pan: Boolean(lire(salle, 'pan', false)) };
  const nom = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 40, value: String(lire(salle, 'nom', '')) })),
    err = h('p.erreur', { role: 'alert' }),
    prevenu = h('p.petit', { role: 'status', style: 'margin:0', hidden: true, 'data-nom': 'blocs-caches' });
  let insiste = '';
  // B58 : des blocs qu'on ne verra plus se disent avant d'enregistrer
  const prevenir = () => {
    const l = avant
      .filter(d => !etat.disciplines.includes(d))
      .map(d => ({ d, n: blocsDe(id).filter(b => lire(b, 'discipline', 'bloc') === d && !lire(b, 'archive', false)).length }))
      .filter(x => x.n);
    prevenu.hidden = !l.length;
    prevenu.textContent = l.map(x => S.plusMontres(x.n, x.d === 'voie')).join(' ');
  };
  const enregistrer = async (/** @type {() => void} */ fermer) => {
    const v = nom.value.trim();
    if (!v) {
      err.textContent = S.nomManquant;
      return;
    }
    if (nomPris(v, id) && insiste !== v) {
      insiste = v;
      err.textContent = S.nomDeja;
      return;
    }
    /** @type {Record<string, Niveau[]>} */
    const echelles = { ...lire(salle, 'echelles', {}) };
    for (const x of etat.disciplines)
      if (!echelles[x]?.length) echelles[x] = niveauxDuModele(x === 'bloc' ? 'fontainebleau' : 'francaise', x);
    await changer(salle, {
      nom: v,
      disciplines: /** @type {Discipline[]} */ (['bloc', 'voie']).filter(x => etat.disciplines.includes(x)),
      echelles,
      couleurCarte: LIEUX[etat.couleur - 1],
      pan: etat.pan
    });
    fermer();
    apres();
  };
  panneau(S.modifierTitre, fermer => [
    h('label.champ', S.nom, nom),
    err,
    h(
      'div.groupe',
      h('span.titre', S.couleurCarte),
      h(
        'div.rangee-pleine.couleurs-salle',
        ...LIEUX.map((_, i) =>
          h('button.rond-couleur', {
            class: `l-${i + 1}`,
            'aria-label': S.couleurN(i + 1),
            'aria-pressed': String(i + 1 === etat.couleur),
            on: {
              click: (/** @type {Event} */ e) => {
                etat.couleur = i + 1;
                const b = /** @type {HTMLElement} */ (e.currentTarget);
                b.parentElement?.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
              }
            }
          })
        )
      )
    ),
    h(
      'div.groupe',
      h('span.titre', S.onYTrouve),
      h(
        'div.boites',
        { style: 'grid-template-columns:1fr 1fr' },
        .../** @type {Discipline[]} */ (['bloc', 'voie']).map(d =>
          h(
            'button.boite',
            {
              'aria-pressed': String(etat.disciplines.includes(d)),
              on: {
                click: (/** @type {Event} */ e) => {
                  if (!etat.disciplines.includes(d)) etat.disciplines.push(d);
                  else if (etat.disciplines.length > 1) etat.disciplines = etat.disciplines.filter(x => x !== d);
                  /** @type {HTMLElement} */ (e.currentTarget).setAttribute('aria-pressed', String(etat.disciplines.includes(d)));
                  prevenir();
                }
              }
            },
            d === 'bloc' ? S.blocsTitre : S.voiesTitre
          )
        )
      ),
      prevenu
    ),
    ligneInclinaison(etat),
    h(
      'button.ligne-signe.ligne-archiver',
      {
        'data-nom': 'archiver-salle',
        on: {
          click: async () => {
            // B54 : elle quitte les listes, et le message dit ce qui vient d'être fait
            await changer(salle, { archive: !archivee });
            fermer();
            apres();
            message(archivee ? S.desarchivee : S.archivee, {
              annuler: async () => {
                await changer(salle, { archive: archivee });
                apres();
              }
            });
          }
        }
      },
      h('span.lib', h('b', archivee ? S.desarchiver : S.archiver), h('span.petit', archivee ? S.desarchiverAide : S.archiverAide)),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    ),
    h(
      'button.btn.danger',
      {
        on: {
          click: () => {
            fermer();
            panneauRetirer(salle, parti, apres);
          }
        }
      },
      S.retirer
    ),
    h('button.btn.principal', { on: { click: () => enregistrer(fermer) } }, T.enregistrer)
  ]);
}

/** Un mur dont l'inclinaison se règle (1.9, PR14), à la création et dans « ⋯ ». @param {{pan: boolean}} etat */
export const ligneInclinaison = etat =>
  h(
    'div.lignes',
    h(
      'button.ligne',
      {
        role: 'switch',
        'aria-checked': String(etat.pan),
        'data-nom': 'salle-pan',
        on: {
          click: (/** @type {Event} */ e) => {
            etat.pan = !etat.pan;
            /** @type {HTMLElement} */ (e.currentTarget).setAttribute('aria-checked', String(etat.pan));
          }
        }
      },
      h('span.lib', T.pan.titre, h('span.petit', T.pan.titreAide)),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    )
  );

/** @param {Element} salle @param {() => void} parti @param {() => void} revenue */
const panneauRetirer = (salle, parti, revenue) =>
  panneau(S.retirer, fermer => [
    h('p', { style: 'margin:0' }, S.retirerAide),
    h(
      'button.btn.danger',
      {
        on: {
          click: async () => {
            const a = avecSalle(salle, coffre.liste('secteur'), coffre.liste('bloc'), coffre.liste('passage'), coffre.liste('projet'));
            const r = await supprimer(a.retirer);
            fermer();
            parti();
            message(a.gardes ? S.salleRetireeGardes(a.gardes) : S.salleRetiree, {
              annuler: async () => {
                await r();
                revenue();
              }
            });
          }
        }
      },
      S.retirerOui
    ),
    h('button.btn', { on: { click: () => fermer() } }, S.rienChanger)
  ]);

/** Partager une salle : ce que contient le fichier, puis la feuille de partage. @param {string} id */
export const panneauPartager = id =>
  panneau(S.partagerTitre, fermer => [
    h('p', { style: 'margin:0' }, S.partageAide),
    h(
      'button.btn.principal',
      {
        'data-nom': 'partager-salle',
        on: {
          click: async () => {
            const salle = /** @type {Element} */ (coffre.trouver(id)),
              t = exporterSalle(
                salle,
                coffre.liste('secteur').filter(x => lire(x, 'salle') === id),
                blocsDe(id).filter(b => !lire(b, 'archive', false))
              );
            const f =
              String(lire(salle, 'nom', ''))
                .normalize('NFD')
                .replace(/[^\w -]/g, '')
                .trim()
                .replace(/\s+/g, '-') || 'salle';
            const r = await fichiers.partager(`${f}.gr-salle.json`, t);
            fermer();
            if (r === 'telecharge') message(S.fichierPret);
          }
        }
      },
      S.partager
    )
  ]);

// Changer le code (R14) et activer ou retirer Face ID (R18) depuis Réglages.
// Le code actuel est toujours redemandé : il sert à rouvrir l'enveloppe de la clé.

import * as passkey from '../../adaptateurs/passkey.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { pave } from '../commun/pave.js';

const K = T.code;

/**
 * Un écran avec le pavé.
 * @param {HTMLElement} racine @param {() => void} retour
 * @param {{titre: string, aide?: string, erreur?: string, fini: (c: string) => void}} o
 */
function ecranPave(racine, retour, o) {
  const p = pave(o);
  // V8 (0.6.5) : le code se choisit sur fond nuit, comme l'ouverture et le verrou
  afficher(
    racine,
    h(
      'section.ecran.nuit',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', o.titre)),
      h('div.contenu', { style: 'align-items:center;padding-top:24px' }, p.el)
    )
  );
  p.el.focus();
}

const attente = (/** @type {HTMLElement} */ racine) =>
  afficher(racine, h('section.ecran.nuit', h('div.verrou', h('p.aide', { role: 'status' }, T.attente))));

/**
 * Changer le code : code actuel, nouveau code, confirmation.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export function changerCode(racine, retour) {
  /** @param {string} [erreur] */
  const actuel = erreur => ecranPave(racine, retour, { titre: K.actuel, erreur, fini: a => nouveau(a) });
  /** @param {string} a @param {string} [premier] @param {string} [erreur] */
  const nouveau = (a, premier, erreur) =>
    ecranPave(racine, retour, {
      titre: premier ? K.confirmer : K.nouveau,
      aide: premier ? undefined : K.aide,
      erreur,
      fini: async c => {
        if (!premier) return nouveau(a, c);
        if (c !== premier) return nouveau(a, undefined, K.differents);
        attente(racine);
        if (await coffre.changerCode(a, c)) {
          message(K.change);
          retour();
        } else actuel(K.faux);
      }
    });
  actuel();
}

/**
 * Activer Face ID sur un téléphone ouvert par code.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export function activerFaceId(racine, retour) {
  /** @param {string} [erreur] */
  const etape = erreur =>
    ecranPave(racine, retour, {
      titre: K.actuel,
      aide: K.pourFaceId,
      erreur,
      fini: async c => {
        attente(racine);
        /** @type {Awaited<ReturnType<typeof passkey.creer>>} */
        let prf = null;
        try {
          prf = await passkey.creer();
        } catch {
          prf = null;
        }
        if (!prf) {
          message(K.faceIdImpossible);
          retour();
          return;
        }
        if (await coffre.ajouterFaceId(c, prf)) {
          message(K.faceIdActive);
          retour();
        } else etape(K.faux);
      }
    });
  etape();
}

/**
 * B25 (1.0.3) : passer de « Sans code » à un code (choisi deux fois), puis proposer Face ID.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export function mettreCode(racine, retour) {
  /** @param {string} [premier] @param {string} [erreur] */
  const etape = (premier, erreur) =>
    ecranPave(racine, retour, {
      titre: premier ? K.confirmer : K.choisir,
      aide: premier ? undefined : K.aide,
      erreur,
      fini: async c => {
        if (!premier) return etape(c);
        if (c !== premier) return etape(undefined, K.differents);
        attente(racine);
        if (!(await coffre.mettreCode(c))) {
          retour();
          return;
        }
        message(K.mis);
        await retour();
        if (await passkey.disponible()) proposerFaceId(c, retour);
      }
    });
  etape();
}

/**
 * Le code vient d'être tapé : Face ID peut s'activer sans le redemander.
 * @param {string} code
 * @param {() => void} retour
 */
function proposerFaceId(code, retour) {
  panneau(K.aussiFaceId, fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, K.aussiFaceIdAide),
    h(
      'button.btn.principal',
      {
        'data-nom': 'activer-faceid',
        on: {
          click: async () => {
            /** @type {Awaited<ReturnType<typeof passkey.creer>>} */
            let prf = null;
            try {
              prf = await passkey.creer();
            } catch {
              prf = null;
            }
            fermer();
            const ok = !!prf && (await coffre.ajouterFaceId(code, prf));
            message(ok ? K.faceIdActive : K.faceIdImpossible);
            retour();
          }
        }
      },
      T.reglages.activerFaceId
    ),
    h('button.btn.moyen', { on: { click: fermer } }, T.secours.plusTard)
  ]);
}

/**
 * Q336 (1.2) : revenir à « Sans code » : l'avertissement de D2, puis le code actuel.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export function retirerCode(racine, retour) {
  /** @param {string} [erreur] */
  const demander = erreur =>
    ecranPave(racine, retour, {
      titre: K.actuel,
      aide: K.pourSansCode,
      erreur,
      fini: async c => {
        const avaitFaceId = Boolean((await coffre.meta())?.enveloppes.prf);
        attente(racine);
        if (await coffre.retirerCode(c)) {
          message(avaitFaceId ? K.retirePasskey : K.retire);
          retour();
        } else demander(K.faux);
      }
    });
  panneau(T.sans.titre, fermer => [
    h(
      'div.rappel',
      h('b', T.sans.quoi),
      h('p', { style: 'margin:0;line-height:1.45' }, T.sans.texte1, h('b', T.sans.texte2), T.sans.texte3)
    ),
    h('p', { style: 'margin:0;line-height:1.45' }, K.sansCodeSuite),
    h('button.btn.principal', { on: { click: fermer } }, K.garderCode),
    h(
      'button.btn.danger',
      {
        'data-nom': 'retirer-code',
        on: {
          click: () => {
            fermer();
            demander();
          }
        }
      },
      K.sansCodeOui
    )
  ]);
}

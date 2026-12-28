// Écran de déverrouillage : pavé de 6 chiffres, et Face ID si le coffre en a
// une enveloppe. Le prénom n'est pas affiché : il est dans le coffre fermé.

import * as passkey from '../../adaptateurs/passkey.js';
import { resteAttendre, unFaux } from '../../noyau/attente.js';
import { ecrireMeta, lireMeta } from '../../stockage/base.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, picto, PICTOS } from '../commun/dom.js';
import { pave } from '../commun/pave.js';

/** A8 : compteur des codes faux, gardé à côté du coffre (rien du carnet). */
const ESSAIS = 'essaisCode';

/**
 * @param {HTMLElement} racine
 * @param {() => void} ouvert
 * @param {(e: unknown) => void} panne 1.7.2 (AC10) : la base ne répond pas ; ce n'est pas un code faux
 */
export async function afficherVerrou(racine, ouvert, panne) {
  const m = await coffre.meta();
  const prf = m?.enveloppes.prf;

  /** @type {import('../../noyau/attente.js').Essais|undefined} */
  let essais = await lireMeta(ESSAIS);
  let minuterie = 0;
  /** A8 : tant qu'il faut attendre, le pavé dit combien de temps ; le code tapé n'est pas essayé. */
  const montrerAttente = () => {
    clearTimeout(minuterie);
    const s = resteAttendre(essais);
    if (!s) {
      p.vider('');
      return;
    }
    p.vider(T.verrou.attendre(s));
    minuterie = window.setTimeout(montrerAttente, 1000);
  };
  const p = pave({
    titre: T.verrou.entreCode,
    fini: async code => {
      if (resteAttendre(essais)) {
        montrerAttente();
        return;
      }
      try {
        if (await coffre.ouvrirCode(code)) {
          clearTimeout(minuterie);
          if (essais?.faux) await ecrireMeta(ESSAIS, { faux: 0, jusqua: 0 });
          ouvert();
          return;
        }
        essais = unFaux(essais);
        await ecrireMeta(ESSAIS, essais);
      } catch (e) {
        clearTimeout(minuterie);
        panne(e);
        return;
      }
      if (resteAttendre(essais)) montrerAttente();
      else p.vider(T.verrou.faux);
    }
  });

  const parFaceId = async (/** @type {boolean} */ auto = false) => {
    if (!prf) return;
    /** @type {ArrayBuffer|null|undefined} */
    let s;
    try {
      s = await passkey.lire(prf.credId, prf.selPrf);
    } catch {
      /* refus ou annulation : on reste sur le code */
    }
    try {
      if (s && (await coffre.ouvrirPrf(s))) {
        clearTimeout(minuterie);
        if (essais?.faux) await ecrireMeta(ESSAIS, { faux: 0, jusqua: 0 });
        ouvert();
        return;
      }
    } catch (e) {
      clearTimeout(minuterie);
      panne(e);
      return;
    }
    if (!auto) p.vider(T.verrou.faceidEchec);
  };

  // Q124, H8 : fond nuit sur toute la hauteur, pavé agrandi. 0.7.1 (R1) : tout regroupé au centre, « Entre ton code » une seule fois.
  afficher(
    racine,
    h(
      'section.ecran.nuit',
      h(
        'div.verrou',
        h('div.nom', T.app),
        p.el,
        prf &&
          h('button.btn.contour-ocre', { on: { click: () => parFaceId(false) } }, picto(PICTOS.faceid, { taille: 22 }), T.verrou.faceid)
      )
    )
  );
  if (resteAttendre(essais)) montrerAttente();
  if (!prf) p.el.focus();
  // Q126 : Face ID se lance tout seul ; si le navigateur demande un geste, le bouton reste là, sans message.
  else void parFaceId(true);
}

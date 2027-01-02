// La page d'un essai (Gᴿ 1.16, R84) : toucher une petite tuile du fil, ou une ligne de passage, ouvre cet essai et lui seul : ce que
// c'était, réussi ou raté, comment, une phrase, le supprimer. Un compte « En gros » ouvre ses essais à cette cote.

import { coteCommune } from '../../noyau/calculs.js';
import { heureCourte } from '../../noyau/dates.js';
import { INCLINAISONS, priseConfondue } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { angleDe } from '../../noyau/pan.js';
import { totalDe } from '../../noyau/projet.js';
import { changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { couleurDe, court } from '../commun/tuile.js';
import { panneauEssai } from '../lieux/essai.js';
import { rangeeMouvements } from '../lieux/projet.js';
import { choixAssurage } from './assurage.js';
import { compteur, panneauEnGros } from './engros.js';
import { peutEtreNouveau, puceNouveau } from './nouveau.js';
import { resultatsPour } from './passage.js';
import { passagesDe } from './passages.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const X = T.pageEssai;

/** Le champ de la phrase d'un essai. @param {string} v @param {string} aide */
const champPhrase = (v, aide) => {
  const c = /** @type {HTMLTextAreaElement} */ (
    h('textarea.texte.phrase-courte', { rows: 2, maxlength: 300, placeholder: aide, 'aria-label': T.projet.phrase, 'data-nom': 'phrase' })
  );
  c.value = v;
  return c;
};

/** Supprimer, et pouvoir y revenir. @param {Element[]} l @param {() => void} fermer @param {() => void} apres */
const boutonSupprimer = (l, fermer, apres) =>
  h(
    'button.btn.danger',
    {
      'data-nom': 'supprimer-essai',
      on: {
        click: async () => {
          const r = await supprimer(l);
          fermer();
          apres();
          message(T.journal.passageSupprime, {
            annuler: async () => {
              await r();
              apres();
            }
          });
        }
      }
    },
    X.supprimer
  );

/**
 * Un essai noté un par un.
 * @param {string} id
 * @param {() => void} apres
 */
export function pageEssai(id, apres) {
  const p = coffre.trouver(id);
  if (!p) return;
  const b = coffre.trouver(String(lire(p, 'bloc', '')));
  if (b?.type === 'ligne') {
    panneauEssai(b, { passage: p }, apres);
    return;
  }
  const d = String(lire(p, 'discipline', 'bloc')),
    cote = String(b ? lire(b, 'niveau', '') : lire(p, 'cote', '')),
    c = couleurDe(b),
    angle = angleDe(p),
    eq = b ? (coteCommune(p, coffre.trouver)?.eq ?? '') : '',
    incl = b ? (INCLINAISONS[/** @type {'dalle'} */ (lire(b, 'inclinaison', ''))]?.nom.toLowerCase() ?? '') : '';
  const v = {
    resultat: String(lire(p, 'resultat', '')),
    ressenti: String(lire(p, 'ressenti', '')),
    cause: String(lire(p, 'cause', '')),
    pointHaut: lire(p, 'pointHaut', /** @type {any} */ (0)),
    assurage: String(lire(p, 'assurage', '')),
    nouveau: Boolean(lire(p, 'nouveau', false))
  };
  const phrase = champPhrase(String(lire(p, 'phrase', '')), T.projet.phraseAide),
    zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
  const mettre = (/** @type {Partial<typeof v>} */ x) => () => {
    Object.assign(v, x);
    dessiner();
  };
  const dessiner = () =>
    zone.replaceChildren(
      ...[
        h(
          'div.rangee',
          { style: 'flex-wrap:nowrap', role: 'group', 'aria-label': X.resultat },
          ...resultatsPour(d).map(([k, sym]) =>
            h(
              'button.btn.choix-resultat',
              { class: k, 'aria-pressed': String(v.resultat === k), on: { click: mettre({ resultat: k }) } },
              k === 'sec' ? T.seance.sec : `${sym} ${X.resultats[k]}`
            )
          )
        ),
        v.resultat === 'echec'
          ? h(
              'div.boites.trois-par-ligne',
              { role: 'group', 'aria-label': T.bilan.pourquoi },
              ...Object.entries(T.bilan.causes)
                .filter(([k]) => !['bras', 'technique', 'tete'].includes(k) || v.cause === k)
                .map(([k, lib]) =>
                  h(
                    'button.boite',
                    { 'aria-pressed': String(v.cause === k), on: { click: mettre({ cause: v.cause === k ? '' : k }) } },
                    lib
                  )
                )
            )
          : h(
              'div.boites.trois-par-ligne',
              { role: 'group', 'aria-label': T.seance.ressenti },
              ...Object.entries(T.seance.ressentis).map(([k, lib]) =>
                h(
                  'button.boite',
                  { 'aria-pressed': String(v.ressenti === k), on: { click: mettre({ ressenti: v.ressenti === k ? '' : k }) } },
                  lib
                )
              )
            ),
        b && totalDe(b) > 0 && v.resultat !== 'ok' && h('span.etiquette', T.projet.jusquOu),
        b &&
          totalDe(b) > 0 &&
          v.resultat !== 'ok' &&
          rangeeMouvements(b, Number(v.pointHaut) || 0, k => mettre({ pointHaut: Number(v.pointHaut) === k ? 0 : k })()),
        d === 'voie' && choixAssurage(v.assurage, k => mettre({ assurage: k })()),
        v.resultat === 'ok' && peutEtreNouveau(p) && puceNouveau(v.nouveau, d, mettre({ nouveau: !v.nouveau }))
      ].filter(x => x instanceof Node)
    );
  dessiner();
  panneau(
    b
      ? `${X.sorte[d === 'voie' ? 'voie' : 'bloc']} ${'nom' in c ? c.nom.toLowerCase() : ''}, ${cote}${eq && eq !== cote ? ` ≈ ${eq}` : ''}`
      : T.seance.sansBloc(cote),
    fermer => [
      zone,
      phrase,
      boutonSupprimer([p], fermer, apres),
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-essai',
          on: {
            click: async () => {
              const la = coffre.trouver(id) ?? p,
                ok = v.resultat === 'ok',
                voulu = /** @type {Record<string, unknown>} */ ({
                  resultat: v.resultat,
                  ressenti: v.resultat === 'echec' ? '' : v.ressenti,
                  cause: v.resultat === 'echec' ? v.cause : '',
                  pointHaut: ok ? 0 : v.pointHaut,
                  assurage: v.assurage,
                  nouveau: ok && v.nouveau,
                  phrase: phrase.value.trim()
                });
              // seulement ce qui a changé : les dates de modification restent justes
              const change = Object.fromEntries(
                Object.entries(voulu).filter(
                  ([k, x]) => x !== lire(la, k, /** @type {any} */ (typeof x === 'number' ? 0 : typeof x === 'boolean' ? false : ''))
                )
              );
              if (Object.keys(change).length) await changer(la, change);
              fermer();
              apres();
            }
          }
        },
        T.enregistrer
      )
    ],
    {
      signe: h('span.mini.grand', { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` }, court(cote)),
      sous: [angle !== null ? T.pan.degres(Number(angle)) : incl, X.essaiDe(heureCourte(Number(lire(p, 'heure', 0))))]
        .filter(Boolean)
        .join(' · ')
    }
  );
}

/**
 * Les essais comptés « En gros » à une cote : les mêmes trois nombres, et une phrase.
 * @param {string} seance
 * @param {string} cote
 * @param {() => void} apres
 */
export function pageEssaisGros(seance, cote, apres) {
  const s = coffre.trouver(seance);
  if (!s) return;
  const c = compteur(s, null, cote),
    siens = () => passagesDe(seance).filter(p => lire(p, 'enGros', false) && String(lire(p, 'cote', '')) === cote),
    avec = siens().find(p => lire(p, 'phrase', '')),
    phrase = champPhrase(avec ? String(lire(avec, 'phrase', '')) : '', X.phraseGros);
  const garder = async () => {
    await c.enregistrer();
    const l = siens(),
      cible = l.find(p => lire(p, 'phrase', '')) ?? l[0],
      t = phrase.value.trim();
    if (cible && t !== String(lire(cible, 'phrase', ''))) await changer(cible, { phrase: t });
  };
  panneau(
    X.enGros(cote),
    fermer => [
      c.zone,
      phrase,
      h(
        'button.btn',
        {
          'data-nom': 'toutes-les-cotes',
          on: {
            click: async () => {
              await garder();
              fermer();
              panneauEnGros(coffre.trouver(seance) ?? s, apres);
            }
          }
        },
        X.toutes
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-essai',
          on: {
            click: async () => {
              await garder();
              fermer();
              apres();
            }
          }
        },
        T.enregistrer
      )
    ],
    { signe: h('span.mini.grand.mini-gros', court(cote)), sous: X.enGrosAide }
  );
}

// Écrire ou modifier un objectif.

import * as K from '../../noyau/cap.js';
import { minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { sousObjectif } from '../commun/activite.js';
import { afficher, h, message } from '../commun/dom.js';
import { affiche, bornesCap, mesObjectifs } from '../commun/mesdonnees.js';
import { roue } from '../commun/roue.js';
import { choixImportance } from '../plan/rendezvous.js';
import { nomGroupe, phraseCritere, titreDe } from './capcommun.js';
import { choisirFenetre, editeurCritere, fenetreDeBase } from './critere.js';
import { deuxDates } from './datesobjectif.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/cap.js').Critere} Critere */
/** @typedef {import('../../noyau/cap.js').Sorte} Sorte */

const K_ = T.cap;
const CR = T.cap.c;

// ---- Nouvel objectif, modifier (Cap3) ----
/**
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {Element} [existant]
 * @param {{echeance?: number, titre?: string, criteres?: Critere[], apres?: () => Promise<void>}} [o] 1.5 : une recommandation prépare
 * une nouvelle date ; 1.6 : « Construire mon programme » le remplit
 */
export function editeurObjectif(racine, retour, existant, o = {}) {
  const v = {
    titre: existant ? String(lire(existant, 'titre', '')) : (o.titre ?? ''),
    sorte: /** @type {Sorte} */ (existant ? lire(existant, 'sorte', 'resultat') : 'resultat'),
    criteres: /** @type {Critere[]} */ (structuredClone(existant ? lire(existant, 'criteres', []) : (o.criteres ?? []))),
    echeance: o.echeance ?? (existant ? Number(lire(existant, 'echeance', 0)) : 0),
    horizon: existant ? String(lire(existant, 'horizon', '')) : '',
    debut: existant ? Number(lire(existant, 'debut', 0)) : minuit(Date.now()),
    sert: /** @type {string[]} */ ([...(existant ? lire(existant, 'sert', []) : [])]),
    note: existant ? String(lire(existant, 'note', '')) : '',
    importance: existant ? String(lire(existant, 'importance', '')) : ''
  };
  const autres = mesObjectifs().filter(x => x.id !== existant?.id && !lire(x, 'abandonne', false));
  const zone = h('div.contenu');
  const titreEl = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 80,
      placeholder: K_.enMotsAide,
      'aria-label': K_.enMots,
      'data-nom': 'titre-objectif',
      on: {
        input: (/** @type {Event} */ ev) => {
          v.titre = /** @type {HTMLInputElement} */ (ev.target).value;
        }
      }
    })
  );
  titreEl.value = v.titre;
  const noteEl = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 200,
      placeholder: K_.noteAide,
      'aria-label': K_.note,
      on: {
        input: (/** @type {Event} */ ev) => {
          v.note = /** @type {HTMLInputElement} */ (ev.target).value;
        }
      }
    })
  );
  noteEl.value = v.note;
  const err = h('p.erreur', { role: 'alert' });
  // 1.5.3 (R33) : les dates ne se redessinent jamais ; ce qui en dépend (horizon, avertissement, critères) se redessine à côté
  const carteQuand = h('section.carte', { style: 'gap:8px', 'data-nom': 'quand' });
  /** Les critères dont la fenêtre n'a pas été choisie à la main : elle suit l'échéance. @type {Set<Critere>} */
  const deBase = new Set();
  const changerDates = () => {
    for (const c of deBase) if (c.type === 'cote') c.semaines = fenetreDeBase(v.echeance);
    dessinerQuand();
    if (deBase.size) dessinerCriteres();
  };
  const dates = deuxDates(v, changerDates),
    suiteQuand = h('div', { style: 'display:flex;flex-direction:column;gap:8px' });
  carteQuand.append(h('h2', K_.quand), dates, suiteQuand);
  const dessinerQuand = () => {
    const hz = /** @type {K.Horizon} */ (
      K.HORIZONS.includes(/** @type {any} */ (v.horizon)) ? v.horizon : K.horizonDeduit(v.echeance, Date.now(), bornesCap())
    );
    suiteQuand.replaceChildren(
      h(
        'div.lignes.lignes-plates',
        h(
          'button.ligne',
          {
            'data-nom': 'horizon',
            on: {
              click: () =>
                roue(
                  K_.horizon,
                  [{ valeurs: [{ v: '', t: K_.horizonAuto }, ...K.HORIZONS.map(x => ({ v: x, t: nomGroupe(x) }))], choix: v.horizon }],
                  ([x]) => {
                    v.horizon = String(x);
                    dessinerQuand();
                  }
                )
            }
          },
          h('span.lib', K_.horizon),
          h('span.val', v.horizon ? K_.horizonChoisi(nomGroupe(hz)) : K_.horizonDeduit(nomGroupe(hz))),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      ),
      h('p.petit', { style: 'margin:0' }, K_.horizonAide),
      v.echeance
        ? choixImportance(v.importance, k => {
            v.importance = k;
            dessinerQuand();
          })
        : ''
    );
  };
  const zoneCriteres = h('section.carte', { style: 'gap:8px', 'data-nom': 'criteres-editeur' });

  const dessinerCriteres = () => {
    const permis = /** @type {readonly string[]} */ (K.CRITERES_DE[v.sorte]);
    zoneCriteres.replaceChildren(
      h('h2', `${K_.critere} · ${K_.sorteCourt[v.sorte]}`),
      v.criteres.length
        ? h(
            'div.lignes.lignes-plates',
            ...v.criteres.map((c, i) =>
              h(
                'div.ligne',
                h('span.lib', phraseCritere(c)),
                c.type === 'cote' &&
                  h(
                    'button.btn.petit-btn',
                    {
                      'data-nom': 'fenetre-critere',
                      'aria-label': `${CR.fenetre} : ${CR.fenetreVal(K.semainesCote(c))}`,
                      on: {
                        click: () =>
                          choisirFenetre(K.semainesCote(c), n => {
                            deBase.delete(c);
                            v.criteres[i] = { ...c, semaines: n };
                            dessinerCriteres();
                          })
                      }
                    },
                    CR.fenetreCourt(K.semainesCote(c))
                  ),
                h(
                  'button.btn.petit-btn',
                  {
                    on: {
                      click: () => {
                        deBase.delete(c);
                        v.criteres.splice(i, 1);
                        dessinerCriteres();
                      }
                    }
                  },
                  K_.retirer
                )
              )
            )
          )
        : '',
      h(
        'div.rangee',
        { style: 'flex-wrap:wrap' },
        ...permis
          .filter(t => t !== 'classement' || affiche('competition'))
          .map(t =>
            h(
              'button.btn.tonal',
              {
                'data-critere': t,
                on: {
                  click: () =>
                    editeurCritere(
                      /** @type {Critere['type']} */ (t),
                      (c, deLApp) => {
                        v.criteres.push(c);
                        if (deLApp) deBase.add(c);
                        dessinerCriteres();
                      },
                      v.debut,
                      v.echeance
                    )
                }
              },
              `+ ${/** @type {Record<string, string>} */ (/** @type {unknown} */ (CR))[t === 'cote' ? 'typeCote' : t]}`
            )
          )
      )
    );
  };
  const dessiner = () => {
    dessinerCriteres();
    dessinerQuand();
    zone.replaceChildren(
      h('label.champ', K_.enMots, titreEl),
      h(
        'section.carte',
        { style: 'gap:8px' },
        h('h2', K_.sorte),
        h(
          'div.boites.sortes',
          { role: 'group', 'aria-label': K_.sorte, style: 'grid-template-columns:1fr 1fr' },
          ...K.SORTES.map(s =>
            h(
              'button.boite.sorte',
              {
                'aria-pressed': String(v.sorte === s),
                'data-sorte': s,
                on: {
                  click: () => {
                    v.sorte = s;
                    v.criteres = v.criteres.filter(c => /** @type {readonly string[]} */ (K.CRITERES_DE[s]).includes(c.type));
                    dessiner();
                  }
                }
              },
              h('b', K_.sortes[s][0]),
              h('span.petit', K_.sortes[s][1])
            )
          )
        )
      ),
      zoneCriteres,
      carteQuand,
      h(
        'section.carte',
        { style: 'gap:6px' },
        h('h2', K_.ilSert),
        autres.length
          ? h(
              'div.lignes.lignes-plates',
              ...autres.map(x => {
                const lie = v.sert.includes(x.id);
                const boucle = !lie && existant ? K.feraitBoucle(existant.id, x.id, mesObjectifs()) : false;
                return h(
                  'button.ligne',
                  {
                    role: 'switch',
                    'aria-checked': String(lie),
                    disabled: boucle,
                    on: {
                      click: () => {
                        v.sert = lie ? v.sert.filter(i => i !== x.id) : [...v.sert, x.id];
                        dessiner();
                      }
                    }
                  },
                  h('span.lib', titreDe(x), h('span.petit', boucle ? K_.relierBoucle : sousObjectif(x))),
                  h('span.interrupteur', { 'aria-hidden': 'true' })
                );
              })
            )
          : h('p.aide', K_.rien)
      ),
      h('label.champ', K_.note, noteEl),
      err
    );
  };
  dessiner();

  const enregistrer = async () => {
    if (!v.titre.trim()) {
      err.textContent = K_.titreManque;
      titreEl.focus();
      return;
    }
    if (v.echeance && v.echeance < v.debut) {
      carteQuand.scrollIntoView({ block: 'center' });
      return;
    }
    const champs = {
      titre: v.titre.trim(),
      sorte: v.sorte,
      criteres: v.criteres,
      echeance: v.echeance,
      horizon: v.horizon,
      debut: v.debut,
      sert: v.sert,
      note: v.note.trim(),
      ...(v.importance ? { importance: v.importance } : {})
    };
    if (existant) await changer(coffre.trouver(existant.id) ?? existant, champs);
    else await ajouter('objectif', { ...champs, atteintLe: 0, abandonne: false, auto: 0, acquis: false });
    await o.apres?.();
    message(K_.enregistre);
    retour();
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'editeur-objectif' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', existant ? K_.modifierTitre : K_.nouvelTitre))
      ),
      zone,
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, K_.annuler),
        h('button.btn.principal', { 'data-nom': 'enregistrer-objectif', on: { click: enregistrer } }, T.enregistrer)
      )
    )
  );
}

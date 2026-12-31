// Prévoir, commencer ou noter après coup une compétition.

import { preparerSon } from '../../adaptateurs/son.js';
import { etatObjectif } from '../../noyau/cap.js';
import * as K from '../../noyau/competition.js';
import { depuisIso, iso, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, seanceEnCours } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { contexte } from '../cap/capcommun.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesObjectifs } from '../commun/mesdonnees.js';
import { nombres, roueEnLigne } from '../commun/roue.js';
import { choixImportance } from '../plan/rendezvous.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/competition.js').Format} Format */

const X = T.competition;

/**
 * Nom, format, lieu, catégorie, objectif servi : un seul formulaire pour prévoir, commencer, noter après coup ou modifier.
 * @param {'prevoir'|'direct'|'apres'|'infos'} mode
 * @param {{existante?: Element, jour?: number}} o existante : la prévue ou la compétition à modifier
 * @param {(e: Element) => void} fini
 */
export function panneauCompetition(mode, o, fini) {
  const e = o.existante;
  const txt = (/** @type {string} */ k) => (e ? String(lire(e, k, '')) : '');
  const v = {
    format: e ? K.formatDe(e) : /** @type {Format} */ ('bloc'),
    objectifs: [...(e ? lire(e, 'objectifs', /** @type {string[]} */ ([])) : [])],
    bareme: e ? K.baremeDe(e) : /** @type {K.Bareme} */ ({ type: 'simple', top: 0, zone: 0, essai: 0 }),
    importance: txt('importance')
  };
  const depart = v.format;
  const avecDate = mode === 'prevoir' || mode === 'apres';
  const champ = (/** @type {string} */ lib, /** @type {string} */ val, /** @type {string} */ aide, max = 80) =>
    /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'text', maxlength: max, value: val, placeholder: aide, autocomplete: 'off', 'aria-label': lib })
    );
  const nom = champ(X.nom, txt('titre'), X.nomAide),
    lieu = champ(X.lieu, txt('lieu'), ''),
    cat = champ(X.categorie, txt('categorie'), X.categorieAide);
  const jour = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'date',
      value: iso(o.jour ?? (e && mode === 'prevoir' ? Number(lire(e, 'jour', Date.now())) : Date.now())),
      'aria-label': X.date,
      max: mode === 'apres' ? iso(Date.now()) : undefined
    })
  );
  const consigne = /** @type {HTMLTextAreaElement} */ (
    h('textarea.texte', { rows: 2, maxlength: 1000, placeholder: X.consigneAide, 'aria-label': X.consigne, style: 'min-height:64px' })
  );
  consigne.value = txt('consigne');
  const err = h('p.erreur', { role: 'alert' });
  const x = contexte();
  const objs = mesObjectifs().filter(
    k => v.objectifs.includes(k.id) || ['encours', 'avenir', 'nonevalue', 'aconfirmer'].includes(etatObjectif(k, x))
  );
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const dessiner = () =>
    zone.replaceChildren(
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px' },
        h('span.etiquette', X.format),
        h(
          'div.segments',
          { role: 'group', 'aria-label': X.format },
          ...K.FORMATS.map(f =>
            h(
              'button',
              {
                'aria-pressed': String(v.format === f),
                on: {
                  click: () => {
                    if (
                      mode === 'infos' &&
                      e &&
                      f !== depart &&
                      K.toursDe(e).some(t => t.lignes.some(l => !K.ligneVide(l)) || (t.texte ?? '').trim())
                    ) {
                      err.textContent = X.changerFormat;
                      return;
                    }
                    v.format = f;
                    dessiner();
                  }
                }
              },
              X.formats[f]
            )
          )
        ),
        h('span.petit', X.formatsAide[v.format])
      ),
      v.format === 'bloc'
        ? h(
            'div',
            { style: 'display:flex;flex-direction:column;gap:6px', 'data-nom': 'bareme' },
            h('span.etiquette', X.bareme),
            h(
              'div.segments.quatre',
              { role: 'group', 'aria-label': X.bareme },
              ...K.BAREMES.map(b =>
                h(
                  'button',
                  {
                    'aria-pressed': String(v.bareme.type === b),
                    'data-bareme': b,
                    on: {
                      click: () => {
                        v.bareme = b === 'simple' ? { type: b, top: 0, zone: 0, essai: 0 } : { ...K.MONDE, type: b };
                        dessiner();
                      }
                    }
                  },
                  X.baremes[b]
                )
              )
            ),
            h('span.petit', v.bareme.type === 'moi' ? X.baremeAMoi : X.baremesAide[v.bareme.type]),
            v.bareme.type === 'moi' &&
              roueEnLigne(
                X.bareme,
                [
                  { valeurs: nombres(0, 100), choix: v.bareme.top },
                  { valeurs: nombres(0, 100), choix: v.bareme.zone },
                  { valeurs: [0, 0.1, 0.2, 0.5, 1, 2, 5].map(n => ({ v: n, t: String(n).replace('.', ',') })), choix: v.bareme.essai }
                ],
                x => {
                  v.bareme = { type: 'moi', top: Number(x[0]), zone: Number(x[1]), essai: Number(x[2]) };
                },
                { entetes: [X.top, X.zone, X.parEssai], nom: 'mon-bareme' }
              )
          )
        : '',
      mode === 'prevoir'
        ? choixImportance(v.importance, k => {
            v.importance = k;
            dessiner();
          })
        : '',
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px' },
        h('span.etiquette', X.sert),
        objs.length
          ? h(
              'div.lignes',
              ...objs.map(k =>
                h(
                  'button.ligne',
                  {
                    role: 'checkbox',
                    'aria-checked': String(v.objectifs.includes(k.id)),
                    on: {
                      click: () => {
                        v.objectifs = v.objectifs.includes(k.id) ? v.objectifs.filter(i => i !== k.id) : [...v.objectifs, k.id];
                        dessiner();
                      }
                    }
                  },
                  h(
                    'span.case-cochee',
                    { class: v.objectifs.includes(k.id) ? 'oui' : '', 'aria-hidden': 'true' },
                    v.objectifs.includes(k.id) ? '✓' : ''
                  ),
                  h('span.lib', String(lire(k, 'titre', '')))
                )
              )
            )
          : h('span.petit', X.sertAucun)
      )
    );
  dessiner();
  const titre = { prevoir: e ? X.modifierPrevue : X.prevoirTitre, direct: X.nouvelle, apres: X.apresCoup, infos: X.infos }[mode];
  panneau(titre, fermer => [
    h('label.champ', X.nom, nom),
    avecDate && h('label.champ', X.date, jour),
    err,
    zone,
    h('label.champ', X.lieu, lieu),
    h('label.champ', X.categorie, cat),
    mode === 'prevoir' && h('label.champ', X.consigne, consigne),
    h(
      'button.btn.principal',
      {
        'data-nom': 'ok-competition',
        on: {
          click: async () => {
            if (avecDate && !jour.value) {
              err.textContent = X.dateManque;
              return;
            }
            const base = {
              titre: nom.value.trim(),
              lieu: lieu.value.trim(),
              categorie: cat.value.trim(),
              format: v.format,
              objectifs: v.objectifs,
              ...(v.format === 'bloc' && (v.bareme.type !== 'simple' || (e && lire(e, 'bareme', null))) ? { bareme: v.bareme } : {})
            };
            /** @type {Element} */
            let r;
            if (mode === 'prevoir') {
              const champs = {
                ...base,
                ...(v.importance ? { importance: v.importance } : {}),
                consigne: consigne.value.trim(),
                jour: depuisIso(jour.value)
              };
              r = e
                ? await changer(coffre.trouver(e.id) ?? e, champs)
                : await ajouter('prevue', {
                    ...champs,
                    activite: 'competition',
                    source: 'moi',
                    etapes: [],
                    planB: '',
                    duree: 0,
                    salle: ''
                  });
              message(X.prevue);
            } else if (mode === 'infos' && e)
              r = await changer(coffre.trouver(e.id) ?? e, {
                ...base,
                ...(v.format !== depart ? { tours: [K.tourNeuf(v.format, 'qualif')] } : {})
              });
            else r = mode === 'direct' ? await creerCompetition(base) : await creerApresCoup(base, depuisIso(jour.value));
            fermer();
            fini(r);
          }
        }
      },
      mode === 'prevoir' ? (e ? T.enregistrer : X.prevoir) : mode === 'direct' ? X.commencer : mode === 'apres' ? X.creer : T.enregistrer
    )
  ]);
}

/** @param {Record<string, unknown>} base */
async function creerCompetition(base) {
  // 1.15 (trouvé par le robot) : une seule séance ouverte à la fois, comme pour les tests ; on revient à celle qui court
  const ouverte = seanceEnCours();
  if (ouverte) {
    message(T.dejaEnCours);
    return ouverte;
  }
  preparerSon();
  const t = Date.now();
  return ajouter('seance', {
    activite: 'competition',
    salle: '',
    ...base,
    debut: t,
    dernier: t,
    pauses: [],
    bilanFait: false,
    tours: [{ ...K.tourNeuf(/** @type {Format} */ (base.format), 'qualif'), debut: t }]
  });
}

/** @param {Record<string, unknown>} base @param {number} jour minuit */
async function creerApresCoup(base, jour) {
  const midi = jour + 12 * 3_600_000;
  return ajouter('seance', {
    activite: 'competition',
    salle: '',
    ...base,
    debut: midi,
    fin: midi,
    pauses: [],
    bilanFait: false,
    ajoutee: true,
    tours: [K.tourNeuf(/** @type {Format} */ (base.format), 'qualif')]
  });
}

/** Ce que la compétition reprend d'une compétition prévue. @param {Element} p */
const depuisPrevue = p => ({
  prevue: p.id,
  titre: String(lire(p, 'titre', '')),
  lieu: String(lire(p, 'lieu', '')),
  categorie: String(lire(p, 'categorie', '')),
  format: K.formatDe(p),
  objectifs: lire(p, 'objectifs', /** @type {string[]} */ ([])),
  ...(lire(p, 'bareme', null) ? { bareme: K.baremeDe(p) } : {})
});

/** ▶ depuis une compétition prévue. @param {Element} p */
export const commencerPrevue = p => creerCompetition(depuisPrevue(p));

/** Une compétition prévue, passée, dont on note les résultats après coup. @param {Element} p */
export const noterPrevue = p => creerApresCoup(depuisPrevue(p), minuit(Number(lire(p, 'jour', 0))));

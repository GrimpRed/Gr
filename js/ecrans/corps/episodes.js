// L'histoire d'une blessure : la fiche d'un épisode, et l'écrire.

import { depuisIso, iso, JOUR, jourMoisAn, minuit } from '../../noyau/dates.js';
import { isoJour } from '../../noyau/fiches.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesExercices } from '../commun/mesdonnees.js';
import { choisirExercice } from '../outils/choisirexercice.js';
import { ecrans } from '../registre.js';
import { lieu } from './signal.js';
import { aDeuxCotes, choixZone, nomPrecis } from './zones.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./sante.js').Sorte} Sorte */
/** @typedef {import('./sante.js').Ligne} Ligne */

const S = T.sante;

/**
 * Ouvrir ou modifier un épisode.
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {{douleur?: Element, episode?: Element, jour?: number}} [o]
 */
export function editeurEpisode(racine, retour, o = {}) {
  const e = o.episode,
    src = e ?? o.douleur;
  const v = {
    zone: src ? String(lire(src, 'zone', '')) : '',
    detail: src ? String(lire(src, 'detail', '')) : '',
    cote: src ? String(lire(src, 'cote', '')) : ''
  };
  const titre = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 60,
      value: e ? String(lire(e, 'titre', '')) : o.douleur ? lieu(o.douleur) : '',
      placeholder: S.titreAide,
      'aria-label': S.titreEpisode
    })
  );
  const deb = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'date',
      max: iso(Date.now()),
      value: iso(e ? Number(lire(e, 'debut', 0)) : o.douleur ? Number(lire(o.douleur, 'heure', 0)) : (o.jour ?? Date.now())),
      'aria-label': S.debut
    })
  );
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const d = () =>
    zone.replaceChildren(
      h('div.groupe', h('span.titre', S.zone), choixZone(v)),
      h(
        'div.segments',
        { role: 'group', 'aria-label': S.cote },
        ...Object.entries(T.seance.cotes).map(([k, l]) =>
          h(
            'button',
            {
              'aria-pressed': String(v.cote === k),
              on: {
                click: () => {
                  v.cote = k;
                  d();
                }
              }
            },
            l
          )
        )
      )
    );
  d();
  const err = h('p.erreur', { role: 'alert' });
  const enregistrer = async () => {
    // 1.11 (RS22)
    if (!v.cote && !src && aDeuxCotes(v.zone)) {
      err.textContent = T.seance.coteManque;
      return;
    }
    const val = {
      zone: v.zone || 'autre',
      ...(v.detail || (e && lire(e, 'detail', '')) ? { detail: v.detail } : {}),
      cote: v.cote,
      debut: deb.value ? depuisIso(deb.value) : minuit(Date.now()),
      titre: titre.value.trim() || nomPrecis(v.zone || 'autre', v.detail)
    };
    if (e) {
      await changer(coffre.trouver(e.id) ?? e, val);
      retour();
      return;
    }
    const n = await ajouter('episode', { ...val, fin: 0, douleur: o.douleur?.id ?? '', lignes: [], exercices: [] });
    ficheEpisode(racine, n.id, retour);
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'editeur-episode' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', e ? S.modifierEpisode : S.nouvelEpisode)
      ),
      h(
        'div.contenu',
        h('label.champ', S.titreEpisode, titre),
        zone,
        err,
        h('label.champ', S.debut, deb),
        h('p.petit.prive', picto(PICTOS.cadenas, { taille: 13 }), S.prive)
      ),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, T.cycle.annuler),
        h('button.btn.principal', { on: { click: enregistrer } }, e ? T.enregistrer : S.creer)
      )
    )
  );
}

/**
 * Un épisode en ligne du temps.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function ficheEpisode(racine, id, retour) {
  const e = coffre.trouver(id);
  if (!e || lire(e, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheEpisode(racine, id, retour);
  /** @type {Ligne[]} */
  const lignes = lire(e, 'lignes', []);
  const deb = Number(lire(e, 'debut', 0)),
    fin = Number(lire(e, 'fin', 0));
  /** @type {string[]} */
  const exos = lire(e, 'exercices', []);
  const fiches = mesExercices().filter(f => exos.includes(f.id));
  const d0 = coffre.trouver(String(lire(e, 'douleur', '')));
  /** Écrire ou changer une étape. @param {number} [i] */
  const etape = i => {
    const l = i === undefined ? undefined : lignes[i];
    const v = { sorte: /** @type {Sorte} */ (l?.sorte ?? 'avis') };
    const t = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 4, maxlength: 1000, 'aria-label': S.texte }));
    t.value = l?.texte ?? '';
    const q = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(l?.date ?? Date.now()), 'aria-label': S.date }));
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:8px' });
    const d = () =>
      zone.replaceChildren(
        h(
          'div.boites',
          { style: 'grid-template-columns:1fr 1fr', role: 'group', 'aria-label': S.plusEtape },
          .../** @type {Sorte[]} */ (['avis', 'reeducation', 'retour', 'rechute', 'note']).map(k =>
            h(
              'button.boite',
              {
                'aria-pressed': String(v.sorte === k),
                style: 'min-height:44px',
                on: {
                  click: () => {
                    v.sorte = k;
                    d();
                  }
                }
              },
              S.sortes[k]
            )
          )
        ),
        h('span.petit', S.sortesAide[v.sorte])
      );
    d();
    const garder = async (/** @type {Ligne[]} */ n) => {
      await changer(coffre.trouver(id) ?? e, { lignes: n.sort((a, b) => a.date - b.date) });
      ici();
    };
    panneau(l ? S.sortes[l.sorte] : S.plusEtape, fermer => [
      zone,
      h('label.champ', S.date, q),
      h('label.champ', S.texte, t),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              const n = { date: q.value ? depuisIso(q.value) : minuit(Date.now()), sorte: v.sorte, texte: t.value.trim() };
              fermer();
              await garder(l ? lignes.map((x, j) => (j === i ? n : x)) : [...lignes, n]);
            }
          }
        },
        T.enregistrer
      ),
      l &&
        h(
          'button.btn.danger',
          {
            on: {
              click: async () => {
                fermer();
                await garder(lignes.filter((_, j) => j !== i));
                message(S.etapeSupprimee, {
                  annuler: async () => {
                    await garder(lignes);
                  }
                });
              }
            }
          },
          S.supprimerEtape
        )
    ]);
  };
  const point = (/** @type {string} */ titre, /** @type {string} */ sous, /** @type {(() => void)|null} */ f) =>
    h(
      f ? 'button.point-episode' : 'div.point-episode',
      f ? { on: { click: f } } : {},
      h('span.rond-episode', { 'aria-hidden': 'true' }),
      h('span', h('b', titre), h('span.petit', sous))
    );
  const options = () =>
    panneau(S.episode, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                editeurEpisode(racine, ici, { episode: e });
              }
            }
          },
          h('span.lib', S.modifierEpisode),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        fin > 0 &&
          h(
            'button.ligne',
            {
              on: {
                click: async () => {
                  fermer();
                  await changer(e, { fin: 0 });
                  ici();
                }
              }
            },
            h('span.lib', S.rouvrir),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                const r = await supprimer([e]);
                retour();
                message(S.supprime, {
                  annuler: async () => {
                    await r();
                    retour();
                  }
                });
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, S.supprimer)
        )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'episode', 'data-ecran': `episode:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', S.episode),
        h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.carte',
          h(
            'div.ligne-titre-carte',
            h('b.titre-episode', String(lire(e, 'titre', ''))),
            h('span.mot', { class: fin ? 'stable' : 'surveiller' }, fin ? S.termine : S.enCoursMot)
          ),
          h('span.petit', lieu(e)),
          h(
            'div.fil-episode',
            point(
              S.debut,
              [jourMoisAn(deb), d0 ? `${T.seance.douleur.toLowerCase()} ${lire(d0, 'intensite', 0)}/10` : ''].filter(Boolean).join(' · '),
              null
            ),
            ...lignes.map((l, i) =>
              point(S.sortes[l.sorte] ?? l.sorte, [jourMoisAn(l.date), l.texte].filter(Boolean).join(' · '), () => etape(i))
            ),
            fin > 0 && point(S.fin, [jourMoisAn(fin), S.dureeJours(Math.max(1, Math.round((fin - deb) / JOUR)))].join(' · '), null)
          ),
          h('button.btn.tonal', { 'data-nom': 'plus-etape', on: { click: () => etape() } }, S.plusEtape)
        ),
        h(
          'section.carte',
          { style: 'gap:4px' },
          h('h2', S.exercices),
          h('span.petit', S.exercicesAide),
          h(
            'div.lignes.lignes-plates',
            ...fiches.map(f =>
              h(
                'div.ligne-batterie',
                h(
                  'button.ligne',
                  { on: { click: () => ecrans.ecranFiche(racine, f.id, ici) } },
                  h(
                    'span.lib',
                    f.nom,
                    h('span.petit', S.fois(f.dates.filter(x => x >= isoJour(deb) && (!fin || x <= isoJour(fin))).length))
                  ),
                  h('span.fleche', { 'aria-hidden': 'true' }, '›')
                ),
                h(
                  'button.btn.petit-btn.discret',
                  {
                    'aria-label': S.retirerExercice(f.nom),
                    on: {
                      click: async () => {
                        await changer(coffre.trouver(id) ?? e, { exercices: exos.filter(x => x !== f.id) });
                        ici();
                      }
                    }
                  },
                  '✕'
                )
              )
            )
          ),
          h(
            'button.btn.ajout.petit-btn',
            {
              style: 'align-self:flex-start',
              on: {
                click: () =>
                  choisirExercice(async (_, idf) => {
                    await changer(coffre.trouver(id) ?? e, { exercices: [...new Set([...exos, idf])] });
                    ici();
                  })
              }
            },
            S.plusExercice
          )
        ),
        h('p.petit.prive', picto(PICTOS.cadenas, { taille: 13 }), `${S.prive} ${S.diagnostic}`)
      ),
      !fin &&
        h(
          'div.bas',
          h(
            'button.btn.principal',
            {
              'data-nom': 'finir-episode',
              on: {
                click: () =>
                  panneau(S.finir, fermer => {
                    const q = /** @type {HTMLInputElement} */ (
                      h('input.texte', { type: 'date', value: iso(Date.now()), max: iso(Date.now()), min: iso(deb), 'aria-label': S.date })
                    );
                    return [
                      h('span.petit', S.finirAide),
                      h('label.champ', S.date, q),
                      h(
                        'button.btn.principal',
                        {
                          on: {
                            click: async () => {
                              fermer();
                              await changer(coffre.trouver(id) ?? e, {
                                fin: Math.max(deb, q.value ? depuisIso(q.value) : minuit(Date.now()))
                              });
                              ici();
                            }
                          }
                        },
                        S.finir
                      )
                    ];
                  })
              }
            },
            S.finir
          )
        )
    )
  );
}

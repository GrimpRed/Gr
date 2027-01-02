// Appliquer une recommandation : un écran déjà rempli ; rien ne change sans « Enregistrer » (D13).

import { allegee } from '../../mots/alleger.js';
import { dateCourte, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { ajouter, changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { sourceDe, titrePrevue } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesActivites, mesExercices, mesPrevues, mesSeances, nomAct } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { jourDe, long, noter, phrases } from './recoscommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/recos.js').Reco} Reco */

const X = T.recos;

/**
 * « Appliquer… » (Rec2) : la séance déjà remplie, ce qui change à côté de ce qui était prévu ; tout se corrige.
 * @param {HTMLElement} racine @param {() => void} retour @param {Reco} r
 */
export function ecranAppliquer(racine, retour, r) {
  const t = phrases(r),
    P = T.plan,
    auj = minuit(Date.now());
  const fiche = r.fiche ? mesExercices().find(f => f.id === r.fiche) : undefined;
  /**
   * @typedef {{p: Element|null, act: string, titre: string, duree: {avant: number, apres: number}, effort: {avant: number, apres: number}, jour: {avant: number, apres: number}, etapes: Array<{avant: string, texte: string}>}} Etat
   */
  /** @returns {Etat[]} */
  const depart = () => {
    if (!r.prevues?.length && fiche) {
      const pris = new Set(
          mesPrevues()
            .filter(p => PL.statut(p, mesSeances()) !== 'sautee')
            .map(p => minuit(jourDe(p)))
        ),
        act = mesActivites().find(a => a.cle === 'maison' && !a.masquee)?.cle ?? mesActivites().find(a => !a.masquee)?.cle ?? 'maison';
      const jour = [1, 2, 3, 4, 5, 6, 7].map(k => plusJours(auj, k)).find(j => !pris.has(j)) ?? plusJours(auj, 1);
      return [
        {
          p: null,
          act,
          titre: fiche.nom,
          duree: { avant: 0, apres: Math.max(15, Math.ceil(fiche.minutes / 5) * 5) },
          effort: { avant: 0, apres: 0 },
          jour: { avant: 0, apres: jour },
          etapes: [{ avant: '', texte: `« ${fiche.nom} »` }]
        }
      ];
    }
    return (r.prevues ?? []).map(p => {
      const act = String(lire(p, 'activite', '')),
        d = Number(lire(p, 'duree', 0)),
        e = Number(lire(p, 'effort', 0)),
        memes = PL.etapesDe(p).map(x => ({ avant: x, texte: x }));
      const a =
        r.code === 'alleger' || r.code === 'reprise'
          ? allegee(p, r.code, Math.round((PL.dureeHabituelle(mesSeances(), act) ?? 0) / 60_000 / 5) * 5)
          : null;
      return {
        p,
        act,
        titre: titrePrevue(p),
        duree: a?.duree ?? { avant: d, apres: d },
        effort: a?.effort ?? { avant: e, apres: e },
        jour: { avant: jourDe(p), apres: r.vers || jourDe(p) },
        etapes: a?.etapes ?? (fiche ? [...memes, { avant: '', texte: `« ${fiche.nom} »` }] : memes)
      };
    });
  };
  const etats = depart(),
    neuve = !etats[0]?.p,
    zone = h('div.contenu');
  const src = etats[0]?.p ? sourceDe(etats[0].p) : null;
  /**
   * Une valeur : celle d'avant barrée, la nouvelle à toucher.
   * @param {string} lib
   * @param {string} avant
   * @param {string} apres
   * @param {() => void} f
   */
  const valeur = (lib, avant, apres, f) =>
    h(
      'div.ligne-change',
      h('b', lib),
      avant && avant !== apres ? h('s.petit', avant) : null,
      h('button.val-change', { 'aria-label': X.changerValeur(lib, apres), on: { click: f } }, `${apres} ✎`)
    );
  /** @param {Etat} x @param {number} i */
  const changerEtape = (x, i) =>
    panneau(X.textEtape, fermer => {
      const e = x.etapes[i],
        el = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 200, 'aria-label': X.textEtape }));
      el.value = e.texte;
      return [
        h('label.champ', X.textEtape, el),
        e.avant && e.avant !== e.texte
          ? h(
              'button.btn',
              {
                on: {
                  click: () => {
                    e.texte = e.avant;
                    fermer();
                    dessiner();
                  }
                }
              },
              X.garderEtape
            )
          : null,
        h(
          'button.btn.principal',
          {
            on: {
              click: () => {
                e.texte = el.value.trim() || e.avant;
                fermer();
                dessiner();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  const minutes = (/** @type {number} */ m) =>
    m ? (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : P.environ(m)) : X.pasDit;
  const dessiner = () =>
    zone.replaceChildren(
      ...[
        h(
          'section.carte.bloc-prop',
          h('span.tete-reco.gauche', h('span.mot.prop', X.propositionMot), h('span', t.fait)),
          src?.coach && h('span.petit', X.parlezEnLong(src.nom))
        ),
        ...etats.flatMap((x, k) => [
          etats.length > 1 && h('span.etiquette', `${long(x.jour.avant)} · ${x.titre}`),
          h(
            'section.carte',
            { style: 'gap:2px', 'data-nom': `change-${k}` },
            h('h2', X.change),
            (r.code === 'collees' || neuve) &&
              valeur(X.jour, x.jour.avant ? dateCourte(x.jour.avant) : '', dateCourte(x.jour.apres), () =>
                roue(
                  X.jour,
                  [
                    {
                      valeurs: Array.from({ length: 14 }, (_, i) => plusJours(auj, i)).map(j => ({ v: j, t: dateCourte(j) })),
                      choix: x.jour.apres
                    }
                  ],
                  ([v]) => {
                    x.jour.apres = Number(v);
                    dessiner();
                  }
                )
              ),
            r.code !== 'collees' &&
              valeur(X.duree, x.duree.avant ? minutes(x.duree.avant) : '', minutes(x.duree.apres), () =>
                roue(X.duree, [{ valeurs: [{ v: 0, t: X.pasDit }, ...nombres(5, 240, 5, minutes)], choix: x.duree.apres }], ([v]) => {
                  x.duree.apres = Number(v);
                  dessiner();
                })
              ),
            r.code !== 'collees' &&
              valeur(X.effortVise, x.effort.avant ? String(x.effort.avant) : '', x.effort.apres ? String(x.effort.apres) : X.pasDit, () =>
                roue(X.effortVise, [{ valeurs: [{ v: 0, t: X.pasDit }, ...nombres(1, 10)], choix: x.effort.apres }], ([v]) => {
                  x.effort.apres = Number(v);
                  dessiner();
                })
              )
          ),
          r.code !== 'collees' &&
            h(
              'section.carte',
              { style: 'gap:2px' },
              h('h2', X.etapes),
              !x.etapes.length && h('span.petit', X.aucuneEtape),
              ...x.etapes.map((e, i) => {
                const autre = e.avant !== e.texte;
                return h(
                  'button.ligne-etape',
                  { on: { click: () => changerEtape(x, i) } },
                  h('span.lib', e.texte, h('span.petit', !autre ? X.inchange : e.avant ? X.remplace(e.avant) : '')),
                  autre && h('span.mot.prop', e.avant ? X.changee : X.ajoutee)
                );
              })
            )
        ]),
        h('p.petit', { style: 'margin:0' }, X.rienAvant)
      ].filter(x => x instanceof Node)
    );
  const enregistrer = async () => {
    await ensemble(async () => {
      for (const x of etats) {
        const v = { duree: x.duree.apres, effort: x.effort.apres, etapes: x.etapes.map(e => e.texte).filter(Boolean) };
        if (!x.p) {
          await ajouter('prevue', {
            activite: x.act,
            source: 'moi',
            coach: '',
            titre: x.titre,
            consigne: '',
            planB: '',
            salle: '',
            ...v,
            jour: x.jour.apres
          });
          continue;
        }
        const p = coffre.trouver(x.p.id) ?? x.p,
          bouge = x.jour.apres !== x.jour.avant;
        const change = r.code !== 'collees' && JSON.stringify(v.etapes) !== JSON.stringify(PL.etapesDe(p));
        // 1.6 : une étape changée à la main fait une séance en texte
        await changer(p, {
          ...(r.code === 'collees'
            ? {}
            : { ...v, allegee: true, ...(change && /** @type {unknown[]} */ (lire(p, 'parties', [])).length ? { parties: [] } : {}) }),
          ...(bouge ? { jour: x.jour.apres, deplacee: true } : {})
        });
      }
      await noter(r, t, 'appliquee');
    });
    message(X.appliqueeOk);
    retour();
  };
  dessiner();
  const p0 = etats[0];
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `appliquer:${r.code}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h(
          'div.titres',
          h('h1', neuve ? X.ajouterSeance : etats.length > 1 ? X.modifierN : X.modifier),
          h(
            'span.sous-titre',
            [
              etats.length === 1 && p0.jour.avant ? long(p0.jour.avant) : '',
              etats.length === 1 ? nomAct(p0.act) : '',
              src?.coach ? src.court : ''
            ]
              .filter(Boolean)
              .join(' · ')
          )
        )
      ),
      zone,
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, X.annuler),
        h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer)
      )
    )
  );
}

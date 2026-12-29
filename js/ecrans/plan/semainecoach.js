// Travailler avec un coach (Gᴿ 1.9, PR19) : envoyer une ou plusieurs semaines dans un tableau, puis relire ce que le coach a changé,
// avant et après, séance par séance. Rien n'est écrit sans l'accord de l'athlète ; une séance déjà faite ne change jamais.

import * as fichiers from '../../adaptateurs/fichiers.js';
import { date, jourMois, lundi, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as SC from '../../noyau/semainecoach.js';
import { ajouter, changer, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { P } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesActivites, mesCoachs, mesPrevues, mesSeances, nomAct } from '../commun/mesdonnees.js';
import { nombres, roueEnLigne } from '../commun/roue.js';
import { choisirCoach } from '../cycle/choixcoach.js';

const X = T.semaineCoach;

/** Envoyer : combien de semaines, à partir de laquelle ; l'app dit que le fichier est en clair. */
export function envoyerSemaines() {
  const l0 = lundi(Date.now()),
    v = { de: 1, n: 1 };
  const choix = Array.from({ length: 9 }, (_, i) => ({
    v: i,
    t: i === 0 ? X.cette : i === 1 ? X.prochaine : jourMois(plusJours(l0, 7 * i))
  }));
  panneau(X.envoyer, fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, X.envoyerAide),
    roueEnLigne(
      X.envoyer,
      [
        { valeurs: choix, choix: v.de },
        { valeurs: nombres(1, 8, 1, X.nSemaines), choix: v.n }
      ],
      x => {
        [v.de, v.n] = x.map(Number);
      },
      { entetes: [X.aPartirDe, X.combien], nom: 'quelles-semaines' }
    ),
    h('div.rappel', { style: 'padding:10px 12px' }, h('span', h('b', X.enClair), ` ${X.enClairAide}`)),
    h(
      'button.btn.principal',
      {
        'data-nom': 'envoyer-semaine',
        on: {
          click: async () => {
            const de = plusJours(l0, 7 * v.de),
              t = SC.exporterSemaines(mesPrevues(), mesSeances(), de, v.n, nomAct);
            if (!t.n) {
              message(X.rienAEnvoyer);
              return;
            }
            fermer();
            const d = new Date(de);
            if (
              (await fichiers.partager(
                `${X.fichier}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.csv`,
                t.texte,
                'text/csv'
              )) === 'telecharge'
            )
              message(X.pret);
          }
        }
      },
      X.envoyerBtn
    )
  ]);
}

/** Relire un tableau. @param {HTMLElement} racine @param {() => void} retour */
export async function recevoirSemaines(racine, retour) {
  const f = await fichiers.choisirFichier();
  if (!f) return;
  const r = SC.lireSemaines(
    f.texte,
    mesPrevues(),
    mesSeances(),
    mesActivites().map(a => ({ cle: a.cle, nom: a.nom }))
  );
  if (!r) {
    message(X.pasTableau, { long: true });
    return;
  }
  ecranChangements(racine, r, retour);
}

/**
 * Une valeur, telle qu'on la lit.
 * @param {SC.Seance} s
 * @param {keyof SC.Seance} k
 * @returns {string}
 */
const dire = (s, k) =>
  k === 'jour'
    ? date(s.jour, { weekday: 'long', day: 'numeric', month: 'long' })
    : k === 'activite'
      ? nomAct(s.activite)
      : k === 'moment'
        ? (T.prevue.moments[/** @type {'matin'} */ (s.moment)] ?? '—')
        : k === 'duree'
          ? s.duree
            ? P.environ(s.duree)
            : '—'
          : k === 'effort'
            ? s.effort
              ? String(s.effort)
              : '—'
            : k === 'etapes'
              ? s.etapes.join('\n') || '—'
              : s[k] || '—';

const RESUME = /** @type {const} */ (['duree', 'effort', 'etapes', 'consigne', 'planB']);

/** @param {HTMLElement} racine @param {SC.Lecture} r @param {() => void} retour */
export function ecranChangements(racine, r, retour) {
  /** @type {Set<number>} */ const oui = new Set();
  let coach = mesCoachs().at(-1)?.id ?? '';
  const ici = () => dessiner(),
    n = r.changements.length;
  const appliquer = async () => {
    const l = r.changements.filter((_, i) => oui.has(i));
    if (!l.length) {
      retour();
      return;
    }
    await ensemble(async () => {
      for (const c of l) {
        const p = c.p ? (coffre.trouver(c.p.id) ?? c.p) : null;
        if (c.type === 'retirer' && p) await supprimer([p]);
        else if (c.type === 'neuve') await ajouter('prevue', { salle: '', etapes: [], ...SC.aEcrireSeance(c, coach) });
        else if (p) await changer(p, { ...SC.aEcrireSeance(c, coach), ...(lire(p, 'cycle', '') ? { aPart: true } : {}) });
      }
    });
    retour();
    message(X.fait(l.length));
  };
  /** @param {SC.Changement} c @param {number} i */
  const carte = (c, i) => {
    const s = /** @type {SC.Seance} */ (c.apres ?? c.avant),
      on = oui.has(i),
      titre = [dire(s, 'jour'), s.titre || nomAct(s.activite)].join(' · ');
    const champ = (/** @type {keyof SC.Seance} */ k) =>
      h(
        'div.avant-apres',
        h('span.petit', X.champs[k]),
        c.avant && c.type === 'change' && h('s', dire(c.avant, k)),
        h('span.apres', dire(s, k))
      );
    return h(
      'section.carte.carte-changement',
      { 'data-changement': c.type, class: on ? 'accepte' : '' },
      h('div.ligne-titre-carte', h('b', titre), h('span.mot', { class: c.type === 'retirer' ? 'surveiller' : 'prop' }, X.sortes[c.type])),
      c.type === 'change'
        ? c.champs.map(champ)
        : c.type === 'neuve'
          ? RESUME.filter(k => (Array.isArray(s[k]) ? s[k].length : s[k])).map(champ)
          : h('span.petit', X.retireeAide),
      h(
        'div.segments',
        { role: 'group', 'aria-label': titre },
        ...[true, false].map(v =>
          h(
            'button',
            {
              'aria-pressed': String(on === v),
              'data-reponse': v ? 'oui' : 'non',
              on: {
                click: () => {
                  if (v) oui.add(i);
                  else oui.delete(i);
                  ici();
                }
              }
            },
            v ? (c.type === 'retirer' ? X.supprimer : X.accepter) : X.garder
          )
        )
      )
    );
  };
  const dessiner = () => {
    const c = coffre.trouver(coach);
    afficher(
      racine,
      h(
        'section.ecran',
        { 'data-ecran': 'changements' },
        h(
          'header.entete',
          h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
          h('div.titres', h('h1', X.ecran), h('span.sous-titre', X.nChangements(n)))
        ),
        h(
          'div.contenu',
          n > 0 &&
            h(
              'div.lignes',
              h(
                'button.ligne',
                {
                  'data-nom': 'qui',
                  on: {
                    click: () =>
                      choisirCoach(coach, id => {
                        coach = id;
                        ici();
                      })
                  }
                },
                h('span.lib', X.qui),
                h('span.val', c ? String(lire(c, 'nom', '')) : X.unCoach),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            ),
          !n && h('section.vide', h('strong', X.rien), h('span', X.rienAide)),
          n > 1 &&
            h(
              'button.btn',
              {
                'data-nom': 'tout-accepter',
                on: {
                  click: () => {
                    if (oui.size === n) oui.clear();
                    else r.changements.forEach((_, i) => oui.add(i));
                    ici();
                  }
                }
              },
              oui.size === n ? X.toutGarder : X.toutAccepter
            ),
          ...r.changements.map(carte),
          r.incomprises.length > 0 &&
            h(
              'section.carte',
              { 'data-nom': 'incomprises' },
              h('h2', X.incomprises(r.incomprises.length)),
              h('p.petit', { style: 'margin:0' }, X.incomprisesAide),
              ...r.incomprises.map(l =>
                h('div.ligne-incomprise', h('b', X.ligneN(l.ligne)), h('span', l.texte || '—'), h('span.petit', X.raisons[l.raison]))
              )
            ),
          (r.faites > 0 || r.pareilles > 0) &&
            h(
              'p.petit',
              { style: 'margin:0' },
              [r.pareilles ? X.pareilles(r.pareilles) : '', r.faites ? X.faites(r.faites) : ''].filter(Boolean).join(' ')
            )
        ),
        h(
          'div.bas.rangee',
          h('button.btn', { on: { click: retour } }, T.cycle.annuler),
          h(
            'button.btn.principal',
            { 'data-nom': 'appliquer-changements', disabled: !oui.size, on: { click: appliquer } },
            X.appliquer(oui.size)
          )
        )
      )
    );
  };
  dessiner();
}

// Ce qui était prévu, pendant et après la séance (Gᴿ 1.6, toile page 32, W6 et W7) : les parties d'une séance, ce que l'app
// compte seule avec les passages notés, ce qu'on coche, et, au bilan, le prévu et le fait côte à côte.

import { boutonChrono } from './chronoetape.js';
import { lire } from '../../noyau/modele.js';
import * as PA from '../../noyau/parties.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau, picto } from '../commun/dom.js';
import { echelleDe } from '../lieux/sallecommun.js';
import { boutonFiche } from '../outils/choisirexercice.js';
import { ligneForce } from './force.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/parties.js').Ligne} Ligne */

const X = T.parties;

const SIGNES = {
  echauffement: 'M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-2 1-4 3-6 0 2 1 3 2 3 1-2 0-5 1-8z',
  grimpe: 'M4 19l3-9 5-4 6 3 2 10z',
  renfo: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  souplesse: 'M12 21c0-8 0-10 7-15-1 9-3 12-7 12M12 21c0-5-1-8-6-10 0 6 2 9 6 9'
};

const passages = (/** @type {string} */ id) => coffre.liste('passage').filter(p => lire(p, 'seance') === id);

/** Où en est une séance en parties ; null si elle est en texte. @param {Element} s */
export function avancementDe(s) {
  const parties = PA.partiesDe(s);
  return parties.length
    ? {
        parties,
        l: PA.avancement(parties, passages(s.id), coffre.trouver, {
          faites: lire(s, 'etapesFaites', []),
          corrections: lire(s, 'comptes', {})
        })
      }
    : null;
}

/**
 * Écrit dans la séance les lignes que l'app a comptées comme faites : les stats et les exports lisent `etapesFaites`.
 * @param {string} id
 */
export async function arreterComptes(id) {
  const s = coffre.trouver(id),
    a = s && avancementDe(s);
  if (!s || !a) return;
  const faits = [
    ...new Set([...PA.indicesFaits(a.l), .../** @type {number[]} */ (lire(s, 'etapesFaites', [])).filter(i => i >= a.l.length)])
  ].sort((x, y) => x - y);
  if (JSON.stringify(faits) !== JSON.stringify([.../** @type {number[]} */ (lire(s, 'etapesFaites', []))].sort((x, y) => x - y)))
    await changer(s, { etapesFaites: faits });
}

/**
 * Dans une salle aux cotes à elle, le niveau qui correspond : « ici : 5 ».
 * @param {Ligne} l
 * @param {Element} s
 */
function dansLaSalle(l, s) {
  if (l.type !== 'grimper') return '';
  const salle = coffre.trouver(String(lire(s, 'salle', '')));
  if (salle?.type !== 'salle') return '';
  const ech = echelleDe(salle, l.discipline),
    un = (/** @type {string} */ c) => ech.filter(x => x.eq === c && x.n !== c).map(x => x.n);
  const noms = [...un(l.cote), ...(l.jusqua && l.jusqua !== 'plus' ? un(l.jusqua) : [])];
  return noms.length ? X.dansLaSalle([...new Set(noms)].join(l.jusqua ? ' à ' : ', ')) : '';
}

/**
 * @param {Element} seance
 * @param {number} i
 * @param {{fait: number, prevu: number, ligne: Ligne}} a
 * @param {() => void} apres
 */
function corriger(seance, i, a, apres) {
  panneau(X.corriger, fermer => {
    const val = h('b.val-corrige', { role: 'status' });
    const lireC = () => /** @type {Record<string, number>} */ (lire(coffre.trouver(seance.id) ?? seance, 'comptes', {}));
    let n = a.fait;
    const depart = a.fait,
      base = Number(lireC()[i]) || 0;
    const dire = () => {
      val.textContent = X.compte(n, a.prevu);
    };
    dire();
    return [
      h('p', { style: 'margin:0;font-weight:700' }, PA.titreLigne(a.ligne, 0)),
      h('p.petit', { style: 'margin:0' }, X.corrigerAide),
      h(
        'div.pas-corrige',
        h(
          'button.btn',
          {
            'aria-label': '−1',
            on: {
              click: () => {
                n = Math.max(0, n - 1);
                dire();
              }
            }
          },
          '−'
        ),
        val,
        h(
          'button.btn',
          {
            'aria-label': '+1',
            on: {
              click: () => {
                n++;
                dire();
              }
            }
          },
          '+'
        )
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'ok-compte',
          on: {
            click: async () => {
              fermer();
              await changer(coffre.trouver(seance.id) ?? seance, { comptes: { ...lireC(), [i]: base + n - depart } });
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

/**
 * Le corps de « Au programme » d'une séance en parties, pendant la séance.
 * @param {Element} seance @param {() => void} redessiner
 */
export function lignesAuProgramme(seance, redessiner) {
  const a = avancementDe(seance);
  if (!a) return null;
  const cocher = async (/** @type {number} */ i) => {
    const s = coffre.trouver(seance.id) ?? seance,
      f = /** @type {number[]} */ (lire(s, 'etapesFaites', []));
    await changer(s, { etapesFaites: f.includes(i) ? f.filter(x => x !== i) : [...f, i] });
    redessiner();
  };
  let i = -1;
  const force = (/** @type {number} */ k, /** @type {string} */ t) => ligneForce(seance, k, t, redessiner);
  const corps = a.parties
    .map(p => [
      h('div.tete-prog', { class: p.sorte }, picto(SIGNES[p.sorte], { taille: 17, trait: 2.4 }), h('b', X.sortes[p.sorte])),
      ...p.lignes
        .map(l => {
          const k = ++i,
            x = a.l[k],
            t = PA.titreLigne(l, 0),
            sous = [l.type === 'grimper' ? l.note : '', dansLaSalle(l, seance)].filter(Boolean).join(' · ');
          const etape = h(
            'div.etape-coche',
            { class: x.ok ? 'fait' : '', 'data-ligne': String(k) },
            h(
              'button.coche-seance',
              {
                role: 'checkbox',
                'aria-checked': String(x.ok),
                'aria-label': x.compte ? `${t} : ${X.compte(x.fait, x.prevu)}` : T.seance.cocher(t),
                on: { click: () => (x.compte ? corriger(seance, k, x, redessiner) : cocher(k)) }
              },
              h('span.rond-coche', { 'aria-hidden': 'true' }, x.ok ? '✓' : '')
            ),
            h('span.lib', t, sous && h('span.petit', sous)),
            x.compte &&
              h(
                'button.compte-ligne',
                { 'aria-label': `${X.corriger} : ${t}`, on: { click: () => corriger(seance, k, x, redessiner) } },
                X.compte(x.fait, x.prevu)
              ),
            !x.compte && boutonChrono(PA.enEtape(l), String(lire(seance, 'activite', '')), seance.id, redessiner),
            !x.compte && boutonFiche(t, redessiner)
          );
          return x.ok && !x.compte ? [etape, force(k, t)].filter(y => y !== null) : [etape];
        })
        .flat()
    ])
    .flat();
  // les étapes ajoutées en route, en texte
  return { corps, faites: a.l.filter(x => x.ok).length, total: a.l.length, compte: a.l.some(x => x.compte) };
}

/** Les parties d'une séance prévue, à lire. @param {Element} p @param {() => void} ici */
export function carteEtapes(p, ici) {
  return h(
    'div.zone-parties',
    { 'data-nom': 'parties-prevues' },
    ...PA.partiesDe(p).map(x =>
      h(
        'section.partie',
        { class: x.sorte },
        h(
          'div.tete-partie',
          picto(SIGNES[x.sorte], { taille: 19, trait: 2.4 }),
          h('b', X.sortes[x.sorte]),
          h('span.petit', x.minutes ? T.plan.environ(x.minutes) : '')
        ),
        h(
          'div.lignes-partie',
          ...x.lignes.map(l => {
            const t = PA.titreLigne(l, 0);
            return h(
              'div.ligne-partie',
              h('span.lib', h('b', t), l.type === 'grimper' && l.note && h('span.petit', l.note)),
              boutonFiche(t, ici)
            );
          })
        )
      )
    )
  );
}

/** Prévu et fait, côte à côte (W7) ; null sans parties. @param {Element} s */
export function cartePrevuFait(s) {
  const a = avancementDe(s);
  if (!a) return null;
  return h(
    'section.carte',
    { style: 'gap:0', 'data-nom': 'prevu-fait' },
    h('h2', X.prevuFait, h('span.petit', X.surN(a.l.filter(x => x.ok).length, a.l.length))),
    h('div.ligne-pf.tete-pf', h('span'), h('span', X.prevu), h('span', X.fait), h('span')),
    ...a.l.map(x =>
      h(
        'div.ligne-pf',
        h('b', PA.titreLigne(x.ligne, x.compte ? undefined : 0)),
        h('span', x.compte ? String(x.prevu) : ''),
        h('b', x.compte ? String(x.fait) : ''),
        h('span.mark', { class: x.ok ? 'ok' : '', 'aria-label': x.ok ? '✓' : '–' }, x.ok ? '✓' : '–')
      )
    )
  );
}

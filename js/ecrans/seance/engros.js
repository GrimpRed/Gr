// « En gros » à l'écran (Gᴿ 1.5.1, toile page 30, N7) : une ligne par cote, réussis et essayés. En séance, au bilan et
// après coup ; il s'ajoute aux passages notés un par un.

import { niveauConsolide } from '../../noyau/calculs.js';
import { COMMUNE } from '../../noyau/echelles.js';
import * as G from '../../noyau/engros.js';
import { lire } from '../../noyau/modele.js';
import { regleDe } from '../../noyau/stats.js';
import { ajouter, ensemble, monCarnet, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { mesReussites } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { echelleDe } from '../lieux/sallecommun.js';
import { passagesDe } from './passages.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const E = T.enGros;

/**
 * Les cotes d'une séance, de la plus facile à la plus dure : celles de la salle, sinon l'échelle commune (la falaise).
 * @param {Element} s
 */
function cotesDe(s) {
  const d = String(lire(s, 'activite', 'bloc')) === 'voie' ? 'voie' : 'bloc',
    lieu = coffre.trouver(String(lire(s, 'salle', '')));
  const echelle = lieu && lieu.type !== 'site' ? echelleDe(lieu, d) : [];
  const niveau = niveauConsolide(
    d,
    mesReussites(),
    coffre.trouver,
    Date.now(),
    lieu?.type === 'site' ? 'falaise' : 'salle',
    regleDe(
      coffre.liste('profil').find(p => p.carnet === monCarnet()),
      d,
      lieu?.type === 'site' ? 'falaise' : 'salle'
    )
  );
  const cotes = echelle.length ? echelle.map(x => x.n) : [...COMMUNE[d]];
  const i = niveau ? (echelle.length ? echelle.findIndex(x => x.eq === niveau) : cotes.indexOf(niveau)) : -1;
  // au départ : quatre cotes autour de son niveau, sinon les plus faciles de la salle
  const de = Math.max(0, Math.min(cotes.length - 4, i >= 0 ? i - 2 : echelle.length ? 0 : 6));
  return { cotes, depart: cotes.slice(de, de + 4) };
}

/**
 * Le compteur : la zone à poser, et de quoi l'enregistrer.
 * @param {Element} seance @param {G.Ligne[]|null} [reprises]
 */
export function compteur(seance, reprises) {
  const { cotes, depart } = cotesDe(seance),
    zone = h('div.en-gros', { 'data-nom': 'compteur-gros' }),
    dehors = Boolean(lire(seance, 'falaise', false));
  let lignes = G.lignesDe(passagesDe(seance.id), cotes);
  for (const c of depart) if (!lignes.some(l => l.cote === c)) lignes.push({ cote: c, ok: 0, essais: 0 });
  lignes = G.ranger(lignes, cotes);
  // 1.7.1 (AC3) : ce qui était compté et pas encore enregistré
  let touche = Boolean(reprises?.length);
  if (reprises?.length) lignes = G.ranger(reprises, cotes);
  const regler = (/** @type {string} */ cote, /** @type {'ok'|'essais'|'neufs'} */ k, /** @type {number} */ n) => {
    touche = true;
    lignes = lignes.map(l => (l.cote === cote ? G.regler(l, k, n) : l));
    dessiner();
  };
  const v = (/** @type {G.Ligne} */ l, /** @type {'ok'|'essais'|'neufs'} */ k) => l[k] ?? 0;
  /** @param {G.Ligne} l @param {'ok'|'essais'|'neufs'} k */
  const nombre = (l, k) =>
    h(
      'span.pas-gros',
      { role: 'group', 'aria-label': `${l.cote} : ${E[k]}` },
      h(
        'button.pas',
        {
          'aria-label': E.moins(E[k], l.cote),
          disabled: k === 'essais' ? l.essais <= l.ok : v(l, k) < 1,
          on: { click: () => regler(l.cote, k, v(l, k) - 1) }
        },
        '−'
      ),
      h(
        'button.val-pas',
        {
          'aria-label': E.changer(E[k], l.cote, v(l, k)),
          on: {
            click: () =>
              roue(`${l.cote} · ${E[k]}`, [{ valeurs: nombres(k === 'essais' ? l.ok : 0, k === 'neufs' ? l.ok : G.MAX_GROS), choix: v(l, k) }], ([n]) =>
                regler(l.cote, k, Number(n))
              )
          }
        },
        String(v(l, k))
      ),
      h(
        'button.pas',
        { 'aria-label': E.plus(E[k], l.cote), disabled: v(l, k) >= (k === 'neufs' ? l.ok : G.MAX_GROS), on: { click: () => regler(l.cote, k, v(l, k) + 1) } },
        '+'
      )
    );
  const autre = () =>
    panneau(E.autre, fermer => [
      h(
        'div.boites',
        { style: 'grid-template-columns:repeat(4,1fr)' },
        ...cotes
          .filter(c => !lignes.some(l => l.cote === c))
          .map(c =>
            h(
              'button.boite',
              {
                style: 'min-height:46px;font-size:calc(15px*var(--t))',
                on: {
                  click: () => {
                    fermer();
                    touche = true;
                    lignes = G.ranger([...lignes, { cote: c, ok: 0, essais: 0 }], cotes);
                    dessiner();
                  }
                }
              },
              c
            )
          )
      )
    ]);
  const dessiner = () =>
    zone.replaceChildren(
      ...[
        h('div.ligne-gros.tete-gros', h('span', E.cote), h('span', E.ok), h('span', E.essais)),
        ...lignes.map(l =>
          h(
            'div.ligne-gros',
            { 'data-cote': l.cote },
            h('b', l.cote),
            nombre(l, 'ok'),
            nombre(l, 'essais'),
            // 1.14 (Q543) : un seul nombre par cote, à 0 tant qu'on n'y touche pas
            l.ok > 0 && !dehors && h('span.petit.mot-neufs', E.neufs),
            l.ok > 0 && !dehors && nombre(l, 'neufs')
          )
        ),
        lignes.length < cotes.length
          ? h('button.btn.ajout.moyen', { 'data-nom': 'autre-cote', on: { click: autre } }, E.plusAutre)
          : h('span')
      ]
    );
  dessiner();
  const enregistrer = async () => {
    if (!touche) return;
    const s = coffre.trouver(seance.id) ?? seance,
      { ajouter: plus, retirer } = G.difference(passagesDe(s.id), lignes),
      act = String(lire(s, 'activite', 'bloc'));
    const heure = Number(lire(s, 'fin', 0)) || Date.now();
    await ensemble(async () => {
      for (const x of plus)
        await ajouter('passage', {
          seance: s.id,
          enGros: true,
          cote: x.cote,
          resultat: x.resultat,
          ...(x.nouveau ? { nouveau: true } : {}),
          heure,
          discipline: act,
          salle: String(lire(s, 'salle', '')),
          ...(dehors ? { falaise: true } : {}),
          ...(act === 'voie' ? { assurage: String(lire(s, 'assurage', '')) || (dehors ? 'tete' : '') } : {})
        });
      if (retirer.length) await supprimer(retirer);
    });
  };
  return { zone, enregistrer, enAttente: () => (touche ? lignes : null) };
}

/**
 * En séance : le même compteur dans un panneau.
 * @param {Element} seance
 * @param {() => void} apres
 */
export function panneauEnGros(seance, apres) {
  const c = compteur(seance);
  panneau(E.titre, fermer => [
    h('p.petit', { style: 'margin:0;font-size:calc(15px*var(--t))' }, E.aide),
    c.zone,
    h('p.petit', { style: 'margin:0' }, E.compte),
    h(
      'button.btn.principal',
      {
        'data-nom': 'garder-gros',
        on: {
          click: async () => {
            await c.enregistrer();
            fermer();
            apres();
          }
        }
      },
      T.enregistrer
    )
  ]);
}

/**
 * Au bilan : une carte, ouverte d'office quand aucun passage n'est noté.
 * @param {ReturnType<typeof compteur>} c
 * @param {boolean} ouverte
 */
export function carteEnGros(c, ouverte) {
  const corps = h(
      'div.corps-gros',
      { hidden: !ouverte },
      h('p.petit', { style: 'margin:0' }, E.aide),
      c.zone,
      h('p.petit', { style: 'margin:0' }, E.compte)
    ),
    fleche = h('span.fleche', { 'aria-hidden': 'true' }, ouverte ? '▾' : '›');
  const tete = h(
    'button.tete-ligne',
    {
      'aria-expanded': String(ouverte),
      on: {
        click: () => {
          const o = corps.hidden;
          corps.hidden = !o;
          tete.setAttribute('aria-expanded', String(o));
          fleche.textContent = o ? '▾' : '›';
        }
      }
    },
    h('b', E.titre),
    fleche
  );
  return h('section.carte', { 'data-nom': 'en-gros', style: 'gap:8px' }, tete, corps);
}

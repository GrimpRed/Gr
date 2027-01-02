// Les pièces du bilan : passages à préciser, effort, ce que j'ai appris, heures et activité à corriger.

import { CAUSES } from '../../noyau/causes.js';
import { activitesDesPassages, estGrimpe } from '../../noyau/activites.js';
import { deplacerSeance, finDe, SEANCE_MAX_MS } from '../../noyau/calculs.js';
import { depuisIso, iso, plusJours } from '../../noyau/dates.js';
import { priseConfondue } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct } from '../commun/activite.js';
import { h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { activitesProposees, mesSeances, nomAct } from '../commun/mesdonnees.js';
import { couleurDe, court, nomDuBloc } from '../commun/tuile.js';
import { disciplinesDe, sallesEnService } from '../lieux/sallecommun.js';
import { ecrans } from '../registre.js';
import { assurageDe } from './assurage.js';
import { boutonNouveau, peutEtreNouveau } from './nouveau.js';
import { arreterComptes } from './programmeseance.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./bilan.js').BilanOuvert} BilanOuvert */

const B = T.bilan;

export const EFFORT = ['#BFD9EA', '#D3DDDB', '#E5E2CC', '#EFDAB4', '#F4CD9B', '#F5B880', '#F39A62', '#EC7A4B', '#CD3F3A', '#D43443'];

/** Le texte posé sur une couleur d'effort. @param {number} n */
export const encreEffort = n => (n < 9 ? '#261F30' : '#FFFFFF');

export const corrigerHeures = (/** @type {BilanOuvert} */ O) =>
  panneau(B.heures, fermer => {
    const v = (/** @type {number} */ t) => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(11, 16);
    // 1.7.2 (Q507) : la date se corrige aussi
    const jourLe = /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'date', value: iso(Number(lire(O.seance, 'debut', 0))), max: iso(Date.now()) })
    );
    const deb = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: v(Number(lire(O.seance, 'debut', 0))) }));
    const fin = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: v(Number(lire(O.seance, 'fin', Date.now()))) }));
    const err = h('p.erreur', { role: 'alert' });
    const regler = (/** @type {number} */ base, /** @type {string} */ hhmm) => {
      const d = new Date(base);
      const [a, b] = hhmm.split(':').map(Number);
      d.setHours(a, b, 0, 0);
      return d.getTime();
    };
    return [
      h('label.champ', B.jourSeance, jourLe),
      h('div.rangee', h('label.champ', { style: 'flex:1' }, B.debut, deb), h('label.champ', { style: 'flex:1' }, B.finH, fin)),
      err,
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              if (!jourLe.value || !deb.value || !fin.value) {
                err.textContent = B.heuresFausses;
                return;
              }
              const d = regler(depuisIso(jourLe.value), deb.value);
              let f = regler(d, fin.value);
              if (f < d) f = regler(plusJours(d, 1), fin.value); // elle passe minuit
              if (f === d || f - d > SEANCE_MAX_MS || f > Date.now() + 60_000) {
                err.textContent = B.heuresFausses;
                return;
              }
              await ecrire(O, Boolean(lire(O.seance, 'bilanFait', false)));
              const s = /** @type {Element} */ (coffre.trouver(O.id)),
                x = deplacerSeance(s, d, f);
              // 1.7.1 (AC14) : ce qui est daté dans la séance suit ses heures
              await ensemble(async () => {
                for (const [type, k] of /** @type {const} */ ([
                  ['passage', 'heure'],
                  ['douleur', 'heure'],
                  ['suspension', 'heure'],
                  ['mesure', 'date']
                ])) {
                  const quand = (/** @type {Element} */ e) => Number(lire(e, k, 0)),
                    l = coffre
                      .liste(type)
                      .filter(e => lire(e, 'seance') === O.id)
                      .sort((a, b) => quand(a) - quand(b)),
                    t = x.placer(l.map(quand));
                  for (const [i, e] of l.entries()) if (quand(e) !== t[i]) await changer(e, { [k]: t[i] });
                }
                await changer(s, { debut: d, fin: f, pauses: x.pauses });
              });
              fermer();
              ecrans.ecranBilan(O.racine, O.id, O.retour, O.o);
            }
          }
        },
        T.enregistrer
      )
    ];
  });

/** Q411 : une séance rangée dans la mauvaise activité ; ce qui est déjà écrit dans le bilan est gardé. @param {BilanOuvert} O */
export const changerActivite = O => {
  // 1.14 (B49) : avec des passages, seulement ce qu'ils permettent, et l'app dit pourquoi
  const permis = activitesDesPassages(O.ps, coffre.trouver);
  panneau(T.activites.changer, fermer => [
    permis.length > 0 && h('p.petit', { style: 'margin:0;font-size:calc(15px*var(--t))' }, T.activites.passagesDe(permis.map(nomAct))),
    h(
      'div.lignes',
      ...activitesProposees([O.act])
        .filter(a => !permis.length || permis.includes(a.cle) || a.cle === O.act)
        .map(a =>
          h(
            'button.ligne',
            {
              'aria-pressed': String(a.cle === O.act),
              on: {
                click: async () => {
                  fermer();
                  if (a.cle === O.act) return;
                  await ecrire(O, Boolean(lire(O.seance, 'bilanFait', false)));
                  const convient = (/** @type {Element|undefined} */ l) =>
                    l !== undefined && (l.type === 'site' || disciplinesDe(l).includes(/** @type {any} */ (a.cle)));
                  const dernier = mesSeances()
                    .filter(s => lire(s, 'activite', '') === a.cle && convient(coffre.trouver(String(lire(s, 'salle', '')))))
                    .sort((p, q) => Number(lire(q, 'debut', 0)) - Number(lire(p, 'debut', 0)))[0];
                  const lieu = !estGrimpe(a.cle)
                    ? undefined
                    : convient(O.salle)
                      ? O.salle
                      : permis.length
                        ? undefined // ses passages ont leurs cotes : l'app ne devine pas le lieu
                        : dernier
                          ? coffre.trouver(String(lire(dernier, 'salle', '')))
                          : sallesEnService().find(convient);
                  const dehors = lieu?.type === 'site';
                  await changer(/** @type {Element} */ (coffre.trouver(O.id)), {
                    activite: a.cle,
                    salle: lieu?.id ?? '',
                    falaise: dehors,
                    assurage: a.cle === 'voie' ? assurageDe(lieu?.id ?? '', dehors, O.id) : ''
                  });
                  message(T.activites.changee(a.nom));
                  ecrans.ecranBilan(O.racine, O.id, O.retour, O.o);
                }
              }
            },
            lettreAct(a.cle),
            h('span.lib', a.nom),
            h('span.val', { class: a.cle === O.act ? 'choisie' : '' }, a.cle === O.act ? '✓' : '')
          )
        )
    )
  ]);
};

/** L'aisance d'un passage réussi : trois boutons. @param {BilanOuvert} O @param {string} id */
function choixAisance(O, id) {
  const cible = O.etat.ressentis,
    groupe = h('div.rangee', { role: 'group', 'aria-label': B.aisance, style: 'gap:6px' });
  groupe.append(
    ...Object.entries(T.seance.ressentis).map(([k, lib]) =>
      h(
        'button.boite',
        {
          'aria-pressed': String(cible[id] === k),
          style: 'flex:none;padding:0 12px;min-height:40px;font-size:calc(13px*var(--t))',
          on: {
            click: (/** @type {Event} */ e) => {
              cible[id] = cible[id] === k ? '' : k;
              groupe
                .querySelectorAll('button')
                .forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget && cible[id] === k)));
            }
          }
        },
        lib
      )
    )
  );
  return groupe;
}

/** Pourquoi un essai a raté : une liste (1.12, CV4). @param {BilanOuvert} O @param {string} id */
const choixCause = (O, id) =>
  h(
    'select.choix-liste',
    {
      'aria-label': B.cause,
      'data-nom': 'cause-bilan',
      on: {
        change: (/** @type {Event} */ e) => {
          O.etat.causes[id] = /** @type {HTMLSelectElement} */ (e.currentTarget).value;
        }
      }
    },
    h('option', { value: '' }, B.pourquoiFacultatif),
    ...CAUSES.map(k => h('option', { value: k, selected: O.etat.causes[id] === k }, B.causes[k]))
  );

/** « Nouveau bloc », écrit tout de suite. @param {Element} p */
function zoneNouveau(p) {
  const zone = h('div.zone-nouveau');
  const d = () => {
    const x = coffre.trouver(p.id) ?? p;
    zone.replaceChildren(boutonNouveau(x, String(lire(x, 'discipline', 'bloc')), d));
  };
  d();
  return zone;
}

/** @param {BilanOuvert} O @param {Element} p */
export const lignePassage = (O, p) => {
  const ok = lire(p, 'resultat') === 'ok';
  const b = coffre.trouver(String(lire(p, 'bloc', '')));
  const c = couleurDe(b);
  return h(
    'div',
    { style: 'padding:10px 14px;border-top:1px solid var(--sep);display:flex;flex-direction:column;gap:8px' },
    h(
      'div',
      { style: 'display:flex;align-items:center;gap:10px;font-size:calc(15px*var(--t))' },
      // V9 (0.6.5) : le résultat en petit rond devant, comme dans le fil
      h('span.marque-ligne', { class: ok ? 'ok' : 'echec', 'aria-hidden': 'true' }, ok ? '✓' : '✗'),
      h(
        'span.mini',
        { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` },
        court(String(b ? lire(b, 'niveau', '') : lire(p, 'cote', '')))
      ),
      h('span', { style: 'flex:1;font-weight:600' }, b ? nomDuBloc(b) : T.seance.sansBloc(String(lire(p, 'cote', '')))),
      O.styleDe(p) && h('span.pilule-style', O.styleDe(p))
    ),
    ok ? choixAisance(O, p.id) : choixCause(O, p.id),
    peutEtreNouveau(p) && zoneNouveau(p)
  );
};

export const dessinerJauge = (/** @type {BilanOuvert} */ O) =>
  O.jauge.replaceChildren(
    ...EFFORT.map((c, i) => {
      const n = i + 1,
        plein = n <= O.etat.effort;
      return h(
        'button.boite.effort',
        {
          role: 'radio',
          'aria-checked': String(n === O.etat.effort),
          'aria-label': B.effortN(n),
          style: plein ? `background:${c};border-color:${c};color:${encreEffort(n)}` : '',
          class: n === O.etat.effort ? 'choisi' : '',
          on: {
            click: () => {
              O.etat.effort = n;
              dessinerJauge(O);
            }
          }
        },
        String(n)
      );
    })
  );

export const ecrirePhrase = (/** @type {BilanOuvert} */ O, /** @type {() => void} */ fini) =>
  panneau(B.prochaineFois, fermer => {
    const c = /** @type {HTMLInputElement} */ (
      h('input.texte', {
        type: 'text',
        maxlength: 120,
        value: O.etat.prochaineFois,
        'aria-label': B.prochaineFois,
        on: {
          input: () => {
            O.etat.prochaineFois = c.value;
            fini();
          }
        }
      })
    );
    return [
      c,
      h('p.petit', { style: 'margin:0' }, B.prochaineAide),
      O.okPanneau(() => {
        fermer();
        fini();
      })
    ];
  });

export const ecrireAppris = (/** @type {BilanOuvert} */ O, /** @type {() => void} */ fini) =>
  panneau(O.nomAppris, fermer => {
    const c = /** @type {HTMLTextAreaElement} */ (
      h('textarea.texte', {
        rows: 5,
        maxlength: O.comp ? 4000 : 500,
        'aria-label': O.nomAppris,
        on: {
          input: () => {
            O.etat.appris = c.value;
            fini();
          }
        }
      })
    );
    c.value = O.etat.appris;
    return [
      c,
      h('p.petit.prive', picto(PICTOS.cadenas, { taille: 12 }), B.prive),
      O.okPanneau(() => {
        fermer();
        fini();
      })
    ];
  });

export const champNote = (/** @type {BilanOuvert} */ O, /** @type {'distance'|'denivele'|'nombre'} */ k, /** @type {string} */ lib) =>
  h(
    'label.champ',
    { style: 'flex:1 1 40%' },
    lib,
    h('input.texte', {
      type: 'text',
      inputmode: 'decimal',
      maxlength: 8,
      value: O.etat[k],
      on: {
        input: (/** @type {Event} */ e) => {
          O.etat[k] = /** @type {HTMLInputElement} */ (e.target).value;
        }
      }
    })
  );

/**
 * 1.7 (Y22) : une ligne de « Pour finir » ; ce qui est écrit s'y lit, un toucher l'ouvre.
 * @param {BilanOuvert} O
 * @param {string} nom
 * @param {string} ico
 * @param {string} lib
 * @param {() => string} sous
 * @param {(rafraichir: () => void) => void} ouvrir
 */
export const ligneFin = (O, nom, ico, lib, sous, ouvrir) => {
  const petit = h('span.petit', sous());
  return h(
    'button.ligne-signe',
    {
      'data-nom': nom,
      on: {
        click: () =>
          ouvrir(() => {
            petit.textContent = sous();
          })
      }
    },
    h('span.signe-ligne', { 'aria-hidden': 'true' }, picto(ico, { taille: 17, trait: 2.2 })),
    h('span.lib', h('b', lib), petit),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
};

export const projetsZone = (/** @type {BilanOuvert} */ O) =>
  h(
    'div.rangee',
    { style: 'gap:8px' },
    ...O.echoues.map(idb => {
      const b = /** @type {Element} */ (coffre.trouver(idb));
      const btn = h(
        'button.boite',
        {
          'aria-pressed': String(O.etat.projets[idb]),
          style: 'flex:none;padding:0 12px',
          on: {
            click: () => {
              O.etat.projets[idb] = !O.etat.projets[idb];
              btn.setAttribute('aria-pressed', String(O.etat.projets[idb]));
            }
          }
        },
        nomDuBloc(b)
      );
      return btn;
    })
  );

/** @param {BilanOuvert} O @param {boolean} fait */
export const ecrire = async (O, fait) => {
  const s = /** @type {Element} */ (coffre.trouver(O.id));
  /** @type {Record<string, unknown>} */
  const v = { bilanFait: fait };
  if (O.etat.effort) v.effort = O.etat.effort;
  for (const k of /** @type {const} */ (['appris', 'prochaineFois', 'distance', 'denivele', 'nombre']))
    if (O.etat[k] !== String(lire(s, k, ''))) v[k] = O.etat[k].trim();
  if (O.falaise) Object.assign(v, O.journee);
  await ensemble(async () => {
    await changer(s, v);
    await O.gros?.enregistrer();
    await arreterComptes(O.id); // 1.6 : ce que l'app a compté compte aussi dans les stats
    for (const [idp, st] of Object.entries(O.styles)) {
      const p = coffre.trouver(idp);
      if (p && st) await changer(p, { style: st });
    }
    for (const e of O.ps) {
      const p = coffre.trouver(e.id) ?? e;
      if (O.etat.causes[p.id]) await changer(p, { cause: O.etat.causes[p.id] });
      if (O.etat.ressentis[p.id]) await changer(p, { ressenti: O.etat.ressentis[p.id] });
    }
    for (const [idb, actif] of Object.entries(O.etat.projets)) {
      const deja = O.mesProjets.find(p => lire(p, 'bloc') === idb);
      if (deja && Boolean(lire(deja, 'actif', false)) !== actif) await changer(deja, { actif });
      else if (!deja && actif) await ajouter('projet', { bloc: idb, actif: true });
    }
  });
  O.quitte = true;
  await coffre.garderBilan(O.id, null);
};

// 1.7.1 (AC6) : le bilan commencé est gardé, et le temps écoulé depuis la fin compte comme une pause
export const reprendre = async (/** @type {BilanOuvert} */ O) => {
  await ecrire(O, false);
  const s = /** @type {Element} */ (coffre.trouver(O.id)),
    t = Date.now(),
    f = Number(lire(s, 'fin', 0));
  await changer(s, {
    fin: 0,
    finAuto: false,
    encoreLa: t,
    ...(O.comp ? { dernier: t } : { pauses: [...finDe(s, f).pauses, { debut: f, fin: t }] })
  });
  ecrans.ecranSeance(O.racine, O.id, { retour: O.retour, bilan: (/** @type {string} */ i) => ecrans.ecranBilan(O.racine, i, O.retour) });
};

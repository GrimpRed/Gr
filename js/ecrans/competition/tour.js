// Un tour : ses blocs ou ses voies, en direct ou noté après (1.9).

import * as K from '../../noyau/competition.js';
import { iso, minuit } from '../../noyau/dates.js';
import { COMMUNE } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { nombres, roue, roueEnLigne } from '../commun/roue.js';
import { cleVue, enFile, pts } from './compcommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/competition.js').Tour} Tour */
/** @typedef {import('../../noyau/competition.js').Ligne} Ligne */
/** @typedef {import('../../noyau/competition.js').CleTour} CleTour */

const X = T.competition;
const S = T.seance;

/** Le bloc ou la voie choisi dans un tour. @param {string} id @param {string} cle */
const cleLigne = (id, cle) => `ligne-${id}-${cle}`;

/** @param {Element} s @returns {CleTour} */
export function tourVu(s) {
  const g = sessionStorage.getItem(cleVue(s.id));
  if (g && K.TOURS.includes(/** @type {CleTour} */ (g))) return /** @type {CleTour} */ (g);
  const remplis = K.toursDe(s).filter(K.tourRempli);
  return K.tourEnCours(s)?.cle ?? remplis[remplis.length - 1]?.cle ?? 'qualif';
}

/**
 * Garde un tour changé. En direct, noter dans un tour pas commencé le commence (et finit le précédent).
 * @param {string} id @param {CleTour} cle @param {(t: Tour) => Tour} f @param {boolean} direct
 */
export async function garder(id, cle, f, direct) {
  const s = coffre.trouver(id);
  if (!s) return;
  let tours = K.toursDe(s);
  const t = tours.find(x => x.cle === cle) ?? K.tourNeuf(K.formatDe(s), cle);
  const n = f(t),
    maintenant = Date.now();
  if (direct && !n.debut && !n.fin) {
    tours = tours.map(x => (x.debut && !x.fin ? { ...x, fin: maintenant } : x));
    n.debut = maintenant;
  }
  tours = K.avecTour(tours, n);
  await changer(s, { tours, ...(direct ? { dernier: maintenant } : K.bornes(s, tours)) });
}

/**
 * Un tour : ses blocs (Top · Zone · Raté), ses voies (hauteur ou top), ou un texte. En direct et après coup.
 * @param {Element} s @param {CleTour} cle @param {{direct: boolean, ici: () => void, essai?: () => void}} o
 */
export function corpsTour(s, cle, o) {
  const f = K.formatDe(s);
  const t = K.toursDe(s).find(x => x.cle === cle) ?? K.tourNeuf(f, cle);
  const maj = (/** @type {(t: Tour) => Tour} */ g) =>
    enFile(async () => {
      await garder(s.id, cle, g, o.direct);
      o.ici();
    });
  if (f === 'autre') {
    const zone = /** @type {HTMLTextAreaElement} */ (
      h('textarea.texte', {
        rows: 6,
        maxlength: 4000,
        placeholder: X.texteTour,
        'aria-label': X.texteTour,
        on: {
          change: () => {
            const x = zone.value;
            void enFile(() => garder(s.id, cle, u => ({ ...u, texte: x }), o.direct));
          }
        }
      })
    );
    zone.value = t.texte ?? '';
    return [h('section.carte', h('h2', X.mes.autre), zone)];
  }
  const c = K.compteTour(t, f);
  const nomL = f === 'voie' ? X.uneVoie : X.unBloc;
  const garde = sessionStorage.getItem(cleLigne(s.id, cle));
  const libre = t.lignes.findIndex(l => (f === 'voie' ? !l.top && !l.hauteur : !K.compteLigne(l).top));
  const i = garde !== null && Number(garde) < t.lignes.length ? Number(garde) : Math.max(0, libre);
  const choisir = (/** @type {number} */ k) => {
    sessionStorage.setItem(cleLigne(s.id, cle), String(k));
    o.ici();
  };
  const ligne = (/** @type {(l: Ligne) => Ligne} */ g) => {
    sessionStorage.setItem(cleLigne(s.id, cle), String(i));
    return maj(u => ({ ...u, lignes: u.lignes.map((l, k) => (k === i ? g(l) : l)) }));
  };
  const l = t.lignes[i];
  const n = l ? K.compteLigne(l) : { essais: 0, zone: 0, top: 0 };
  const essai = (/** @type {import('../../noyau/competition.js').Essai} */ r) => {
    void ligne(x => (K.compteLigne(x).top ? x : { ...x, suite: [...(x.suite ?? []), r] }));
    o.essai?.();
  };
  const choisirCote = () =>
    roue(
      X.coteFacultative,
      [{ valeurs: [{ v: '', t: X.sansCote }, ...COMMUNE[f].map(y => ({ v: y, t: y }))], choix: l?.cote ?? '' }],
      ([y]) => {
        void ligne(k => ({ ...k, cote: String(y) }));
      }
    );
  const panneauHauteur = () =>
    panneau(X.hauteur, fermer => {
      const v = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'text', inputmode: 'tel', maxlength: 5, value: l?.hauteur ?? '', 'aria-label': X.hauteur })
      );
      const err = h('p.erreur', { role: 'alert' });
      return [
        h('label.champ', X.hauteur, v),
        h('span.petit', X.hauteurAide),
        err,
        h(
          'button.btn.principal',
          {
            on: {
              click: () => {
                const y = v.value.trim().replace(',', '.');
                if (!/^\d{1,3}(\.\d)?\+?$/.test(y)) {
                  err.textContent = X.hauteurFausse;
                  return;
                }
                fermer();
                void ligne(k => ({ ...k, hauteur: y.replace('.', ','), top: false }));
                o.essai?.();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  // 1.9 (PR8) : personne ne note entre deux essais chronométrés ; le tour se note après, une ligne par bloc. En direct : à un toucher
  const cleMode = `comp-direct-${s.id}`,
    enDirect = f === 'voie' || sessionStorage.getItem(cleMode) === 'oui',
    bareme = K.baremeDe(s);
  const noterBloc = (/** @type {number} */ k) =>
    panneau(X.unBloc(k + 1), fermer => {
      const y = t.lignes[k],
        z = K.compteLigne(y),
        w = { essais: z.essais, zone: z.zone, top: z.top, cote: y.cote ?? '' },
        dit = h('b', { role: 'status', 'data-nom': 'dit-bloc' });
      const essaiN = (/** @type {string} */ non) => [{ v: 0, t: non }, ...nombres(1, 30, 1, X.auEssai)];
      const dire = () => {
        const u = { suite: K.suiteDe(w.essais, w.zone, w.top) },
          c2 = K.compteLigne(u);
        dit.textContent = [
          X.essais(c2.essais),
          c2.top ? X.topAu(c2.top) : c2.zone ? X.zoneAu(c2.zone) : '',
          bareme.type !== 'simple' && c2.essais ? X.points(K.pointsLigne(u, bareme)) : ''
        ]
          .filter(Boolean)
          .join(' · ');
      };
      dire();
      return [
        roueEnLigne(
          X.unBloc(k + 1),
          [
            { valeurs: nombres(0, 30), choix: w.essais },
            { valeurs: essaiN(X.pasEu), choix: w.zone },
            { valeurs: essaiN(X.pasEu), choix: w.top }
          ],
          v => {
            [w.essais, w.zone, w.top] = v.map(Number);
            dire();
          },
          { entetes: [X.nEssaisTete, X.zone, X.top], nom: 'noter-bloc' }
        ),
        dit,
        h('p.petit', { style: 'margin:0' }, X.apresAide),
        h(
          'div.lignes',
          h(
            'button.ligne',
            {
              'data-nom': 'cote-bloc',
              on: {
                click: (/** @type {Event} */ ev) => {
                  const b2 = /** @type {HTMLElement} */ (ev.currentTarget);
                  roue(
                    X.coteFacultative,
                    [{ valeurs: [{ v: '', t: X.sansCote }, ...COMMUNE.bloc.map(q => ({ v: q, t: q }))], choix: w.cote }],
                    ([q]) => {
                      w.cote = String(q);
                      const el = b2.querySelector('.val');
                      if (el) el.textContent = w.cote || X.sansCote;
                    }
                  );
                }
              }
            },
            h('span.lib', X.coteFacultative, h('span.petit', X.coteAide)),
            h('span.val', w.cote || X.sansCote)
          )
        ),
        h(
          'button.btn.principal',
          {
            'data-nom': 'garder-bloc',
            on: {
              click: () => {
                fermer();
                void maj(u => ({
                  ...u,
                  lignes: u.lignes.map((q, i2) => {
                    if (i2 !== k) return q;
                    const { suite, cote, ...reste } = q;
                    void suite;
                    void cote;
                    const n2 = K.suiteDe(w.essais, w.zone, w.top);
                    return { ...reste, ...(n2.length ? { suite: n2 } : {}), ...(w.cote ? { cote: w.cote } : {}) };
                  })
                }));
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  const vides = t.lignes.length > 1 && K.ligneVide(t.lignes[t.lignes.length - 1]);
  return [
    h(
      'section.carte',
      { style: 'gap:0', 'data-nom': 'blocs' },
      h(
        'div.ligne-titre-carte',
        h('b', X.mes[f]),
        h('span.petit', { 'data-nom': 'compte-tour' }, f === 'bloc' ? X.compteCourt(c.tops, c.zones) + pts(t, bareme) : '')
      ),
      h(
        'div.lignes.lignes-plates.lignes-comp',
        ...t.lignes.map((y, k) => {
          const z = K.compteLigne(y);
          const etat = f === 'voie' ? (y.top ? 'top' : y.hauteur ? 'zone' : '') : z.top ? 'top' : z.zone ? 'zone' : '';
          return h(
            'button.ligne',
            {
              'aria-pressed': enDirect ? String(k === i) : undefined,
              'data-bloc': String(k),
              on: { click: () => (enDirect ? choisir(k) : noterBloc(k)) }
            },
            h('span.num-comp', { 'aria-hidden': 'true' }, String(k + 1)),
            h(
              'span.lib',
              nomL(k + 1),
              h(
                'span.petit',
                [f === 'bloc' ? X.essais(z.essais) : '', z.top ? X.topAu(z.top) : z.zone ? X.zoneAu(z.zone) : '', y.cote ?? '']
                  .filter(Boolean)
                  .join(' · ') || X.sansCote
              )
            ),
            h('span.etat-comp', { class: etat }, etat === 'top' ? X.top : f === 'voie' ? y.hauteur || '—' : etat === 'zone' ? X.zone : '—')
          );
        })
      ),
      h(
        'div.rangee',
        { style: 'gap:8px;padding-top:6px' },
        h(
          'button.btn.ajout.petit-btn',
          { on: { click: () => maj(u => ({ ...u, lignes: [...u.lignes, {}] })) } },
          f === 'voie' ? X.plusVoie : X.plusBloc
        ),
        vides &&
          h(
            'button.btn.petit-btn.discret',
            {
              on: {
                click: () => {
                  sessionStorage.removeItem(cleLigne(s.id, cle));
                  void maj(u => ({ ...u, lignes: K.ligneVide(u.lignes[u.lignes.length - 1]) ? u.lignes.slice(0, -1) : u.lignes }));
                }
              }
            },
            X.retirerDernier
          )
      )
    ),
    f === 'bloc' &&
      h(
        'button.btn',
        {
          'data-nom': 'noter-en-direct',
          on: {
            click: () => {
              sessionStorage.setItem(cleMode, enDirect ? 'non' : 'oui');
              o.ici();
            }
          }
        },
        enDirect ? X.noterApres : X.noterDirect
      ),
    l &&
      enDirect &&
      h(
        'section.carte',
        { 'data-nom': 'noter-comp' },
        h('h2', f === 'voie' ? X.noterVoie(nomL(i + 1)) : X.noterEssai(nomL(i + 1))),
        f === 'bloc'
          ? n.top
            ? h('span.petit', X.dejaTop)
            : h(
                'div.rangee',
                { style: 'flex-wrap:nowrap;gap:8px' },
                h('button.btn.resultat.ok', { on: { click: () => essai('top') } }, X.top),
                h('button.btn.resultat.zone', { on: { click: () => essai('zone') } }, X.zone),
                h('button.btn.resultat.echec', { on: { click: () => essai('rate') } }, X.rate)
              )
          : h(
              'div.rangee',
              { style: 'flex-wrap:nowrap;gap:8px' },
              h(
                'button.btn.resultat.ok',
                {
                  'aria-pressed': String(Boolean(l.top)),
                  on: {
                    click: () => {
                      void ligne(k => ({ ...k, top: true, hauteur: '' }));
                      o.essai?.();
                    }
                  }
                },
                X.top
              ),
              h('button.btn.resultat.zone', { on: { click: panneauHauteur } }, l.hauteur ? `${X.hauteur} ${l.hauteur}` : `${X.hauteur}…`)
            ),
        h(
          'div.rangee',
          { style: 'gap:8px' },
          h(
            'button.btn.ajout.petit-btn',
            { 'data-nom': 'cote-comp', on: { click: choisirCote } },
            l.cote ? `${S.activites[f]} ${l.cote} ✎` : X.coteFacultative
          ),
          (f === 'bloc' ? n.essais > 0 : l.top || l.hauteur) &&
            h(
              'button.btn.petit-btn.discret',
              {
                'data-nom': 'annuler-essai',
                on: {
                  click: () =>
                    ligne(k => (f === 'bloc' ? { ...k, suite: (k.suite ?? []).slice(0, -1) } : { ...k, top: false, hauteur: '' }))
                }
              },
              f === 'bloc' ? X.retirerEssai : X.effacer
            )
        ),
        h('span.petit', `${f === 'bloc' && !n.top ? X.chaqueAppui + ' ' : ''}${X.coteAide.charAt(0).toUpperCase()}${X.coteAide.slice(1)}.`)
      )
  ];
}

/** Les trois tours en segments. @param {Element} s @param {CleTour} vu @param {() => void} ici */
export const segTours = (s, vu, ici) =>
  h(
    'div.segments',
    { role: 'group', 'aria-label': X.choisirTour },
    ...K.TOURS.map(c =>
      h(
        'button',
        {
          'aria-pressed': String(vu === c),
          on: {
            click: () => {
              sessionStorage.setItem(cleVue(s.id), c);
              ici();
            }
          }
        },
        X.toursCourt[c]
      )
    )
  );

/** Heures d'un tour. @param {Element} s @param {CleTour} cle @param {() => void} apres */
export function panneauHeures(s, cle, apres) {
  const t = K.toursDe(s).find(x => x.cle === cle) ?? K.tourNeuf(K.formatDe(s), cle);
  const base = minuit(Number(lire(s, 'debut', Date.now())));
  const hh = (/** @type {number} */ x) => {
    const d = new Date(x);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  panneau(`${X.tours[cle]} · ${X.heures.toLowerCase()}`, fermer => {
    const a = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'time', value: t.debut ? hh(t.debut) : '', 'aria-label': X.debutH })
      ),
      b = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: t.fin ? hh(t.fin) : '', 'aria-label': X.finH }));
    const j = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(t.debut || base), 'aria-label': X.date }));
    const err = h('p.erreur', { role: 'alert' });
    const poser = (/** @type {number} */ debut, /** @type {number} */ fin) =>
      enFile(async () => {
        await garder(s.id, cle, u => ({ ...u, debut, fin }), false);
        apres();
      });
    return [
      h('span.petit', X.heuresAide),
      h('label.champ', X.date, j),
      h('div.rangee', h('label.champ', { style: 'flex:1' }, X.debutH, a), h('label.champ', { style: 'flex:1' }, X.finH, b)),
      err,
      h(
        'button.btn.principal',
        {
          on: {
            click: () => {
              if (!a.value || !b.value || !j.value) {
                err.textContent = X.heuresManquent;
                return;
              }
              const [an, mo, jo] = j.value.split('-').map(Number);
              const a2 = (/** @type {string} */ v) => {
                const [x, y] = v.split(':').map(Number);
                return new Date(an, mo - 1, jo, x, y).getTime();
              };
              const d = a2(a.value);
              let e = a2(b.value);
              if (e <= d) e += 86_400_000; // un tour qui passe minuit
              fermer();
              void poser(d, e);
            }
          }
        },
        T.enregistrer
      ),
      t.debut > 0 &&
        h(
          'button.btn',
          {
            on: {
              click: () => {
                fermer();
                void poser(0, 0);
              }
            }
          },
          X.effacerHeures
        )
    ];
  });
}

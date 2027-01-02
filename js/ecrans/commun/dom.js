// Petit outil pour fabriquer des éléments HTML sans bibliothèque.
// Le texte passe toujours par textContent (jamais innerHTML) : aucun risque
// d'injection, même avec un nom de salle bizarre.

/**
 * @typedef {Record<string, unknown> & {class?: string, style?: string, on?: Record<string, (e: any) => void>}} Attributs
 * @typedef {Node|string|number|null|undefined|false} Enfant
 */

/** Le temps au bout duquel un bouton répond de nouveau, même si son action n'a pas fini (un fichier à choisir, par exemple). */
const ATTENTE_MAX_MS = 4000;

/**
 * 1.7.1 (AC7) : tant que l'action d'un bouton n'a pas fini d'écrire, un deuxième toucher ne la relance pas (deux cycles, deux
 * passages). Une action immédiate (+, −, un choix) n'attend rien.
 * @param {(e: any) => any} f
 */
export function uneFois(f) {
  let depuis = 0;
  return function (/** @type {any} */ e) {
    const t = Date.now();
    if (depuis && t - depuis < ATTENTE_MAX_MS) return;
    depuis = 0;
    const r = f(e);
    if (typeof r?.then !== 'function') return;
    depuis = t;
    const fini = () => {
      if (depuis === t) depuis = 0;
    };
    r.then(fini, (/** @type {unknown} */ x) => {
      fini();
      throw x;
    }); // l'erreur continue : l'aide la note
  };
}

/**
 * @param {string} balise  ex. 'button.btn.principal'
 * @param {Attributs|Enfant|Enfant[]} [attrs]
 * @param {...(Enfant|Enfant[])} enfants
 * @returns {HTMLElement}
 */
export function h(balise, attrs, ...enfants) {
  const [nom, ...classes] = balise.split('.');
  const el = document.createElement(nom || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (attrs && typeof attrs === 'object' && !(attrs instanceof Node) && !Array.isArray(attrs)) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'on')
        for (const [ev, f] of Object.entries(/** @type {Record<string, any>} */ (v)))
          el.addEventListener(ev, ev === 'click' && typeof f === 'function' ? uneFois(f) : f);
      else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'style') el.setAttribute('style', String(v));
      else if (k in el && typeof v !== 'string') /** @type {any} */ (el)[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  } else if (attrs !== undefined) {
    enfants.unshift(/** @type {Enfant} */ (attrs));
  }
  ajouter(el, enfants);
  return el;
}

/**
 * Une ligne avec un signe, dans une carte.
 * @param {string} ico
 * @param {string} lib
 * @param {Enfant} sous
 * @param {() => void} f
 * @param {{nom?: string, droite?: Enfant}} [o]
 */
export const ligneSigne = (ico, lib, sous, f, o = {}) =>
  h(
    'button.ligne-signe',
    { 'data-nom': o.nom, on: { click: f } },
    h('span.signe-ligne', { 'aria-hidden': 'true' }, picto(ico, { taille: 17, trait: 2.2 })),
    h('span.lib', h('b', lib), sous ? h('span.petit', sous) : null),
    o.droite,
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );

/** « mot » ne se coupe pas à la fin d'une ligne (1.6) : une espace insécable à côté des guillemets. @param {string} t */
const guillemets = t => (t.includes('«') || t.includes('»') ? t.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»') : t);

/**
 * @param {Node} parent
 * @param {Array<Enfant|Enfant[]>} enfants
 */
function ajouter(parent, enfants) {
  for (const e of enfants) {
    if (Array.isArray(e)) ajouter(parent, e);
    else if (e === null || e === undefined || e === false) continue;
    else parent.appendChild(e instanceof Node ? e : document.createTextNode(guillemets(String(e))));
  }
}

/** Dessin SVG à partir d'un chemin (pictogrammes). */
const SVG = 'http://www.w3.org/2000/svg';

/**
 * @param {string} chemin
 * @param {{taille?: number, trait?: number, plein?: boolean, classe?: string}} [o]
 */
export function picto(chemin, o = {}) {
  const t = o.taille ?? 20;
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('width', String(t));
  s.setAttribute('height', String(t));
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('fill', o.plein ? 'currentColor' : 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', String(o.trait ?? 2));
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  if (o.classe) s.setAttribute('class', o.classe);
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', chemin);
  s.appendChild(p);
  return s;
}

export const PICTOS = {
  bloc: 'M4 19l3-9 5-4 6 3 2 10z',
  voie: 'M8 21c4-3-4-6 0-9s-4-6 0-9M16 4v17',
  maison: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10', // 1.15 (RS58) : l'haltère, partout
  course: 'M5 20l4-6 3 2 3-5 4 3M14 5a1.5 1.5 0 1 0 0 .1',
  journal: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 8h6M9 12h6',
  salles: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6',
  aujourdhui: 'M3 11l9-7 9 7M5 10v10h14V10',
  alerte: 'M12 3l10 18H2zM12 10v5M12 18v.5',
  cadenas: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  faceid:
    'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 9v1.5M15 9v1.5M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0',
  douleur: 'M13 2L5 14h6l-1 8 8-12h-6z',
  sauvegarde: 'M12 3v12M7 10l5 5 5-5M4 19h16',
  progres: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  seances: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  exercices: 'M4 4h5v16H4zM10 4h5v16h-5zM16 5l4 1-3 14-4-1z',
  lancer: 'M8 5l11 7-11 7z',
  lune: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  cap: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  plan: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  carnet: 'M6 3h13v18H6zM6 8H4M6 12H4M6 16H4M10 8h5M10 12h5',
  moi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7',
  outils: 'M14 6a4 4 0 0 0 5 5l-8 8a2 2 0 0 1-3-3l8-8a4 4 0 0 0-2-2z',
  hausse: 'M3 17l6-6 4 4 8-9M15 6h6v6',
  etoile: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.300l1.200-6.300L3 9.600l6.300-.800z',
  chevron: 'M6 9l6 6 6-6',
  loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2L21 21',
  pause: 'M8 5v14M16 5v14',
  semaines: 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4',
  modele: 'M8 8h12v12H8zM4 16V4h12',
  recevoir: 'M12 3v12M7 10l5 5 5-5M4 19h16',
  minuteur: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M10 2h4'
};

/**
 * B26 (1.0.3, Red) : les écrans ouverts l'un sur l'autre, avec leur défilement. Le même écran
 * redessiné ne bouge pas ; un écran neuf s'ouvre en haut (R5) ; un retour retrouve sa place.
 * 1.5.3 (R35) : chacun garde aussi son nom, pour écrire le chemin (« Plan › Cycle ») au-dessus du titre.
 * @type {Array<{cle: string, y: number, noms: string[]}>}
 */
const pile = [];

/** Q333 (1.2, Red) : où l'on était dans chaque onglet, par vue, tant que l'app tourne. @type {Map<string, number>} */
const laisses = new Map();

/**
 * On change d'onglet : sa place est retenue, et l'onglet qui s'ouvre retrouve la sienne.
 * `enHaut` : l'écran suivant s'ouvre en haut (onglet déjà affiché qu'on touche encore, lien vers un autre onglet).
 * @param {boolean} [enHaut]
 */
export function changerOnglet(enHaut = false) {
  const haut = pile[pile.length - 1];
  if (haut) laisses.set(haut.cle, window.scrollY);
  if (haut && pile[0] !== haut) laisses.set(pile[0].cle, pile[0].y); // 1.5.3 : on quitte une fiche par la barre du bas
  pile.length = 0;
  versLeHaut = enHaut;
}

let versLeHaut = false;

/**
 * Ce qui reconnaît un écran : `data-ecran` (posé quand le titre ne suffit pas), sinon l'onglet
 * et sa vue, sinon le titre. « a|b » : b est une vue ou une étape de a.
 * @param {HTMLElement} racine
 */
function cleEcran(racine) {
  const e = /** @type {HTMLElement|null} */ (racine.querySelector('.ecran'));
  if (!e) return '';
  if (e.dataset.ecran) return e.dataset.ecran;
  if (e.dataset.onglet) return `${e.dataset.onglet}|${e.querySelector('[data-nom^="vues"] [aria-pressed="true"]')?.textContent ?? ''}`;
  return e.querySelector('h1')?.textContent ?? '';
}

/**
 * Le nom d'un écran dans le chemin : son titre ; pour un onglet, sa page aussi.
 * @param {HTMLElement} racine
 * @returns {string[]}
 */
function nomsEcran(racine) {
  const e = /** @type {HTMLElement|null} */ (racine.querySelector('.ecran'));
  const titre = e?.dataset.nomChemin ?? e?.querySelector('h1')?.textContent ?? '';
  return [titre, e?.dataset.onglet ? (e.querySelector('[data-nom^="vues"] [aria-pressed="true"]')?.textContent ?? '') : ''].filter(Boolean);
}

/**
 * 1.5.3 (R35, Red : « on ne sait pas très bien où on est ») : le chemin au-dessus du titre, et la barre du bas qui reste
 * quand la page n'a pas ses propres boutons en bas.
 * @param {HTMLElement} racine
 */
function situer(racine) {
  const e = /** @type {HTMLElement|null} */ (racine.querySelector('.ecran')),
    tete = /** @type {HTMLElement|null} */ (e?.querySelector(':scope > header.entete') ?? null);
  if (!e || e.dataset.onglet || e.matches('.nuit, .seance, .en-marche')) return;
  const titre = tete?.querySelector(':scope > h1, :scope > .titres'),
    retour = tete?.querySelector(':scope > button.icone')?.textContent?.trim() === '‹';
  if (!tete || !titre || !retour) return;
  const avant = pile.slice(0, -1).flatMap(x => x.noms);
  if (avant.length && !tete.querySelector('.chemin')) {
    const court = (/** @type {string} */ t) => (t.length > 24 ? `${t.slice(0, 23).trimEnd()}…` : t);
    const noms = avant.length > 2 ? [avant[0], '…', avant[avant.length - 1]] : avant;
    const chemin = h('span.chemin', noms.map(court).join(' › '));
    if (titre.matches('h1')) {
      const boite = h('div.titres');
      titre.replaceWith(boite);
      boite.append(chemin, titre);
    } else titre.prepend(chemin);
    // le bouton dit où il ramène (lu par VoiceOver)
    const b = tete.querySelector(':scope > button.icone');
    b?.setAttribute('aria-label', `${b.getAttribute('aria-label') ?? ''} : ${avant[avant.length - 1]}`);
  }
  // une page où l'on écrit garde ses propres boutons : la barre du bas ferait partir sans enregistrer
  if (
    barreDuBas &&
    avant.length &&
    !e.querySelector('.bas, .onglets') &&
    (e.dataset.barre || !e.querySelector('.btn.principal, textarea, select, input:not([type="search"])'))
  )
    e.append(barreDuBas());
}

/** @type {(() => HTMLElement)|null} */
let barreDuBas = null;

/** Donnée par l'écran principal, retirée au verrouillage. @param {(() => HTMLElement)|null} f */
export function fixerBarre(f) {
  barreDuBas = f;
}

/**
 * Où placer l'écran qui vient d'être dessiné. @param {string} cle @param {number} avant défilement de l'écran quitté
 * @param {string[]} noms @param {boolean} [onglet] un onglet est toujours le début du chemin (1.7)
 * @returns {number}
 */
function position(cle, avant, noms, onglet = false) {
  const haut = pile[pile.length - 1];
  if (haut) haut.y = avant;
  if (!cle) return 0; // attente, verrou : rien à retenir
  const i = pile.findIndex(x => x.cle === cle);
  if (i >= 0) {
    pile.length = i + 1;
    pile[i].noms = noms;
    return pile[i].y;
  }
  // une autre vue ou étape du même écran s'ouvre en haut
  if (haut && haut.cle.split('|')[0] === cle.split('|')[0]) pile.pop();
  const y = !haut && !versLeHaut ? (laisses.get(cle) ?? 0) : 0;
  versLeHaut = false;
  laisses.delete(cle);
  if (onglet) pile.length = 0;
  pile.push({ cle, y, noms });
  return y;
}

/**
 * Remplace le contenu de l'écran.
 * @param {HTMLElement} racine
 * @param {...Enfant} contenu
 */
export function afficher(racine, ...contenu) {
  const avant = window.scrollY;
  racine.replaceChildren();
  ajouter(racine, contenu);
  const y = position(cleEcran(racine), avant, nomsEcran(racine), Boolean(racine.querySelector('.ecran[data-onglet]')));
  if (racine.querySelector('.ecran.nuit, .verrou')) barreDuBas = null;
  situer(racine);
  document.documentElement.style.setProperty(
    '--haut-entete',
    `${/** @type {HTMLElement|null} */ (racine.querySelector('.ecran > header.entete'))?.offsetHeight ?? 60}px`
  );
  window.scrollTo(0, y);
  // retour de Red (14/12) : un écran sur fond nuit le garde jusque sous l'heure et la batterie (H8)
  const nuit = !!racine.querySelector('.ecran.nuit');
  document.documentElement.classList.toggle('fond-nuit', nuit);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', nuit ? '#261F30' : getComputedStyle(document.documentElement).getPropertyValue('--fond').trim() || '#EDE3D3');
  const titre = racine.querySelector('h1, [data-titre]');
  if (titre instanceof HTMLElement) {
    titre.tabIndex = -1;
    titre.focus({ preventScroll: true });
  }
}

/** Ce qui est posé par-dessus l'écran (panneaux, roues, messages), pour tout fermer d'un coup. @type {Set<() => void>} */
const ouverts = new Set();

/** Retient de quoi fermer ; renvoie la même fermeture, qui s'oublie toute seule. @param {() => void} f */
export function retenir(f) {
  const fermer = () => {
    ouverts.delete(fermer);
    f();
  };
  ouverts.add(fermer);
  return fermer;
}

/** 1.5.1 (AU2) : au verrouillage, rien de privé ne reste affiché par-dessus l'écran du code. */
export function fermerTout() {
  for (const f of [...ouverts]) f();
  document.querySelectorAll('body > .voile, body > .panneau, body > .menu-filtres, body > .message').forEach(x => x.remove());
}

/**
 * Petit message en bas de l'écran (3 s ; 5 s avec « Annuler » ; 8 s s'il est important ; jamais après un passage en séance).
 * F2 (audit 0.7) : il se replace au-dessus de la barre du bas à chaque changement d'écran,
 * pour ne jamais couvrir un bouton.
 * @param {string} texte
 * @param {{annuler?: () => void|Promise<void>, long?: boolean}} [o]
 */
export function message(texte, o = {}) {
  fermerMessage();
  const m = h(
    'div.message',
    { role: 'status' },
    h('span', texte),
    o.annuler &&
      h(
        'button.annuler-message',
        {
          on: {
            click: async () => {
              fin();
              await o.annuler?.();
            }
          }
        },
        'Annuler'
      )
  );
  const placer = () => {
    // 1.8 (ST9) : aussi les boutons du minuteur, sauf téléphone couché, où ils sont en haut
    const bas = [...document.querySelectorAll('.bas, .onglets, .panneau, .boutons-marche')].filter(
      e =>
        e instanceof HTMLElement &&
        e.getClientRects().length > 0 &&
        !m.contains(e) &&
        !(e.matches('.boutons-marche') && e.getBoundingClientRect().top < window.innerHeight / 2)
    );
    const haut = Math.min(window.innerHeight, ...bas.map(e => e.getBoundingClientRect().top));
    m.style.bottom = `${Math.max(16, window.innerHeight - haut + 10)}px`;
  };
  const suivi = new MutationObserver(() => requestAnimationFrame(placer));
  const fin = (fermerMessage = retenir(() => {
    suivi.disconnect();
    clearTimeout(minuteur);
    m.remove();
    fermerMessage = () => {};
  }));
  document.body.appendChild(m);
  placer();
  suivi.observe(document.body, { childList: true, subtree: true });
  const minuteur = setTimeout(fin, o.long ? 8000 : o.annuler ? 5000 : 3000);
}

let fermerMessage = () => {};

/** 1.7 (R51) : fermer une fenêtre, le même ✕ rond partout. @param {() => void} f */
export const fermerRond = f =>
  h('button.fermer-rond', { 'aria-label': 'Fermer', on: { click: f } }, picto('M6 6l12 12M18 6L6 18', { taille: 18, trait: 2.6 }));

/**
 * Panneau flottant par-dessus l'écran (avec voile). Renvoie de quoi le fermer.
 * @param {string} titre
 * @param {(fermer: () => void) => Enfant[]} contenu
 * @param {{signe?: Node, sous?: string}} [o] un dessin devant le titre, une ligne dessous
 */
export function panneau(titre, contenu, o = {}) {
  const voile = h('div.voile', {
    on: {
      click: (/** @type {Event} */ e) => {
        if (e.target === voile) fermer();
      }
    }
  });
  const fermer = retenir(() => {
    voile.remove();
    boite.remove();
    document.removeEventListener('keydown', echap);
  });
  const echap = (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Escape') fermer();
  };
  const boite = h(
    'section.panneau',
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': titre },
    h(
      'div.tete-panneau',
      o.signe,
      h('b', titre, o.sous && h('span.petit', o.sous)),
      fermerRond(() => fermer())
    ),
    ...contenu(fermer)
  );
  document.body.append(voile, boite);
  document.addEventListener('keydown', echap);
  /** @type {HTMLElement|null} */ (boite.querySelector('button, input, select'))?.focus();
  return fermer;
}

// F6 (audit 0.7) : un message d'erreur (« Choisis où et combien. ») disparaît dès qu'on
// corrige quelque chose dans le même écran ou panneau ; il revient seulement si l'on réessaie.
if (typeof document !== 'undefined') {
  const effacerErreurs = (/** @type {Event} */ e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const zone = t.closest('.panneau, .ecran, section, main');
    zone?.querySelectorAll('.erreur').forEach(x => {
      if (x.textContent) x.textContent = '';
    });
  };
  document.addEventListener('input', effacerErreurs, true);
  document.addEventListener('click', effacerErreurs, true);
}

// F4 (0.6.7) : une PWA installée sur iPhone n'a pas de geste de retour. Glisser depuis le bord
// gauche fait comme « ‹ » (le premier bouton ‹ de l'en-tête). Rien quand un panneau est ouvert
// (notation d'une tuile, choix) : on le ferme d'abord.
if (typeof document !== 'undefined') {
  /** @type {{x: number, y: number, t: number}|null} */
  let depart = null;
  document.addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0];
      depart =
        t && e.touches.length === 1 && t.clientX < 24 && !document.querySelector('.panneau, .voile')
          ? { x: t.clientX, y: t.clientY, t: Date.now() }
          : null;
    },
    { passive: true }
  );
  document.addEventListener(
    'touchend',
    e => {
      if (!depart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - depart.x,
        dy = Math.abs(t.clientY - depart.y);
      const rapide = Date.now() - depart.t < 800;
      depart = null;
      if (dx < 70 || dy > 60 || !rapide) return;
      const retour = [...document.querySelectorAll('.ecran > header.entete button.icone')].find(b => b.textContent?.trim() === '‹');
      if (retour instanceof HTMLElement) retour.click();
    },
    { passive: true }
  );
}

// Deux bips courts : fin du repos, changements du minuteur (Q148, Q258). Safari ne fait pas vibrer l'iPhone.
// B29 (1.0.3) : sur iPhone, Web Audio peut se croire en marche et rester muet (après un passage en
// arrière-plan surtout). Le son passe donc par un élément audio, débloqué par un premier toucher
// (`preparerSon`), et Web Audio ne sert plus que de repli. Les sons sont fabriqués par l'app.

import { deuxBips, wav } from '../noyau/bip.js';

/** @type {HTMLAudioElement|null} */
let lecteur = null;

let debloque = false;

/** @type {{bips: string, silence: string}|null} */
let sons = null;

/** @type {AudioContext|null} */
let ctx = null;

/** Le son de fin de repos est-il voulu ? (réglage du téléphone, oui par défaut ; le minuteur a le sien) */
export function sonVoulu() {
  return localStorage.getItem('gr-son-repos') !== 'non';
}

/** @param {boolean} oui */
export function fixerSon(oui) {
  localStorage.setItem('gr-son-repos', oui ? 'oui' : 'non');
}

/** Sonner aussi quand l'iPhone est en silencieux ? (non par défaut : cela peut couper la musique) */
export function sonSilencieux() {
  return localStorage.getItem('gr-son-silencieux') === 'oui';
}

/** @param {boolean} oui */
export function fixerSonSilencieux(oui) {
  localStorage.setItem('gr-son-silencieux', oui ? 'oui' : 'non');
  regime();
}

/** Dit à iOS quelle sorte de son c'est : « ambient » se mêle à la musique, « playback » passe le mode silencieux. */
function regime() {
  try {
    const s = /** @type {any} */ (navigator).audioSession;
    if (s) s.type = sonSilencieux() ? 'playback' : 'ambient';
  } catch {
    /* navigateur sans réglage */
  }
}

function preparerLecteur() {
  const url = (/** @type {Uint8Array<ArrayBuffer>} */ o) => URL.createObjectURL(new Blob([o], { type: 'audio/wav' }));
  sons = sons ?? { bips: url(deuxBips()), silence: url(wav([], 0.05)) };
  lecteur = lecteur ?? new Audio();
  regime();
  return { lecteur, sons };
}

/** À appeler pendant un toucher : le téléphone n'accepte un son qu'après un geste. */
export function preparerSon() {
  try {
    const A = window.AudioContext ?? /** @type {any} */ (window).webkitAudioContext;
    if (A) {
      ctx = ctx ?? new A();
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    }
  } catch {
    ctx = null;
  }
  if (debloque) return;
  try {
    const p = preparerLecteur();
    p.lecteur.src = p.sons.silence;
    p.lecteur
      .play()
      .then(() => {
        debloque = true;
      })
      .catch(() => {});
  } catch {
    /* pas de son */
  }
}

/** Joue les deux bips. @returns {Promise<boolean>} vrai si le téléphone a accepté le son */
async function jouer() {
  try {
    const p = preparerLecteur();
    p.lecteur.src = p.sons.bips;
    await p.lecteur.play();
    debloque = true;
    return true;
  } catch {
    return bipWeb();
  }
}

/** Deux bips courts (minuteur, fin de repos). */
export function bip() {
  void jouer();
}

/** « Essayer le son » (Réglages, minuteur) : dit si le téléphone l'a accepté. */
export const essayerSon = () => jouer();

/** Repli : les mêmes bips par Web Audio. */
function bipWeb() {
  if (!ctx || ctx.state !== 'running') return false;
  try {
    for (const debut of [0, 0.25]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + debut);
      g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + debut + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + debut + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + debut);
      o.stop(ctx.currentTime + debut + 0.2);
    }
    return true;
  } catch {
    return false;
  }
}

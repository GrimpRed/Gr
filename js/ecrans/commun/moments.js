// Les moments forts (Gᴿ 1.8, claude/STYLE-FINAL.md §4) : un grand nom ou un grand chiffre, sur un fond de courbes de niveau
// (la classe « relief »). Ici, ce qui se mesure à l'écran : le nom d'une séance sur une ligne, la taille des cotes d'un bilan.

import { h } from './dom.js';

/**
 * Un nom en grand, toujours sur une ligne : trop long, il passe de 32 à 24 px, puis se coupe après un mot entier, jamais dans un mot.
 * @param {string} nom @returns {HTMLElement}
 */
export function nomSurUneLigne(nom) {
  const el = h('b.nom-seance', { title: nom }, nom);
  const ajuster = () => {
    if (!el.isConnected) return;
    const trop = () => el.scrollWidth > el.clientWidth + 1;
    el.classList.remove('long');
    el.style.fontSize = '';
    el.textContent = nom;
    if (!trop()) return;
    el.classList.add('long');
    const mots = nom.split(' ');
    for (let n = mots.length - 1; trop() && n > 0; n--)
      el.textContent = `${mots
        .slice(0, n)
        .join(' ')
        .replace(/[\s,;:·–-]+$/, '')}…`;
    // un seul mot, plus long que la carte : il rétrécit plutôt que d'être coupé
    if (trop())
      el.style.fontSize = `${Math.max(13, Math.floor((parseFloat(getComputedStyle(el).fontSize) * el.clientWidth) / el.scrollWidth))}px`;
  };
  // la carte est posée dans la page juste après ; puis, au premier lancement, quand la police arrive
  queueMicrotask(ajuster);
  document.fonts?.ready.then(ajuster).catch(() => {});
  return el;
}

/**
 * La taille des meilleures cotes, toujours sur une seule ligne.
 * @param {string[]} cotes
 * @returns {number}
 */
export function tailleCotes(cotes) {
  const longues = cotes.some(c => c.length > 2);
  return cotes.length > 3 ? (longues ? 42 : 48) : cotes.length > 2 && longues ? 54 : 64;
}

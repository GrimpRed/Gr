// Le rideau (Gᴿ 1.5.2, AU29b) : dès que l'app n'est plus au premier plan, un fond nuit couvre l'écran, pour que
// l'aperçu de la liste des apps ouvertes ne montre pas le carnet. L'iPhone prend cette image lui-même : on se
// couvre donc au premier signe (l'app perd la main), sans attendre qu'elle soit cachée.

/**
 * @param {() => boolean} aCacher vrai quand le carnet est ouvert
 * @returns {{baisser: () => void, lever: () => void, retenir: (oui: boolean) => void}}
 */
export function poserRideau(aCacher) {
  const el = document.createElement('div');
  el.className = 'rideau';
  el.hidden = true;
  el.setAttribute('aria-hidden', 'true');
  const nom = document.createElement('b');
  nom.textContent = 'Gᴿ';
  el.append(nom);
  document.body.append(el);
  let retenu = false,
    veille = 0;
  const lever = () => {
    if (document.hidden || retenu) return;
    el.hidden = true;
    clearInterval(veille);
    veille = 0;
  };
  const baisser = () => {
    if (!aCacher()) return;
    el.hidden = false;
    void el.offsetHeight; // dessiné tout de suite
    // filet : si l'iPhone ne dit pas qu'on est revenu, le rideau se lève quand même
    if (!veille)
      veille = window.setInterval(() => {
        if (document.hasFocus()) lever();
      }, 500);
  };
  window.addEventListener('blur', baisser);
  window.addEventListener('pagehide', baisser);
  window.addEventListener('focus', lever);
  window.addEventListener('pageshow', lever);
  el.addEventListener('pointerdown', lever);
  return {
    baisser,
    lever,
    retenir: oui => {
      retenu = oui;
      if (!oui) lever();
    }
  };
}

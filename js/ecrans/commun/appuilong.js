// Un appui long sur un bouton : son geste à lui, sans déclencher aussi le toucher ordinaire (1.12).

/** Au bout de combien de temps un appui est long. */
const LONG_MS = 550;

/**
 * @param {HTMLElement} bouton
 * @param {() => void} f
 */
export function appuiLong(bouton, f) {
  let minuterie = 0,
    long = false;
  bouton.addEventListener('pointerdown', () => {
    long = false;
    minuterie = window.setTimeout(() => {
      long = true;
      f();
    }, LONG_MS);
  });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel']) bouton.addEventListener(e, () => clearTimeout(minuterie));
  bouton.addEventListener('contextmenu', e => e.preventDefault());
  bouton.addEventListener(
    'click',
    e => {
      if (long) e.stopImmediatePropagation();
      long = false;
    },
    true
  );
}

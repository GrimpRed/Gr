// Lire le texte copié (Gᴿ 1.5, Q431) : seulement après un toucher, et seulement si le téléphone l'accepte.

/** @returns {Promise<string|null>} null si le téléphone ne le permet pas */
export async function lirePresse() {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return null;
  }
}

/** Contrastes de couleurs selon WCAG 2.x (AUD-22). Couleurs au format #rrggbb. */

/** Contraste minimal du texte courant (niveau AA). */
export const MIN_CONTRAST = 4.5;
export const LIGHT_TEXT = '#ffffff';
export const DARK_TEXT = '#111111';
/** Fond des pages, sur lequel s'affiche le texte de la couleur de navigation. */
export const PAGE_BACKGROUND = '#f5f2eb';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Texte blanc si lisible sur le fond, sinon texte foncé (couleurs de plateforme). */
export function readableTextColor(background: string) {
  return contrastRatio(background, LIGHT_TEXT) >= MIN_CONTRAST ||
    contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT;
}

/** Ratio arrondi au dixième inférieur, pour l'affichage (« 3,9:1 »). */
export const formatRatio = (ratio: number) =>
  (Math.floor(ratio * 10) / 10).toLocaleString('fr-FR') + ':1';

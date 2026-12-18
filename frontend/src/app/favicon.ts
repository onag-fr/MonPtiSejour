/**
 * Icône de l'onglet (V0.9.1.0, décision E6) : icône du produit (`public/favicon.svg`, déclarée dans
 * `index.html` pour être présente dès le premier chargement), remplacée par le logo personnalisé
 * lorsqu'il existe. `/favicon.ico` reste servi pour les navigateurs qui ne lisent pas le SVG.
 */
export const DEFAULT_FAVICON = { href: '/favicon.svg', type: 'image/svg+xml' } as const;

export function faviconFor(logo: string | undefined | null): { href: string; type?: string } {
  return logo ? { href: logo } : DEFAULT_FAVICON;
}

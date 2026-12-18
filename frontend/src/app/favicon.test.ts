import { describe, expect, it } from 'vitest';
import { DEFAULT_FAVICON, faviconFor } from './favicon';

describe('icône de l’onglet (V0.9.1.0, décision E6)', () => {
  it('icône du produit sans logo personnalisé', () => {
    expect(faviconFor('')).toEqual({ href: '/favicon.svg', type: 'image/svg+xml' });
    expect(faviconFor(undefined)).toBe(DEFAULT_FAVICON);
  });

  it('logo personnalisé : il remplace l’icône du produit', () => {
    expect(faviconFor('data:image/png;base64,AAAA')).toEqual({
      href: 'data:image/png;base64,AAAA',
    });
  });
});

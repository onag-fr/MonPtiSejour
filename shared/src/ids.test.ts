import { describe, expect, it } from 'vitest';
import { newId } from './ids';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId', () => {
  it('utilise crypto.randomUUID en contexte sécurisé', () => {
    expect(newId({ randomUUID: () => 'uuid-natif' })).toBe('uuid-natif');
  });

  it('construit un UUID v4 sans randomUUID (HTTP sur smartphone)', () => {
    const source = { getRandomValues: (a: Uint8Array) => a.fill(0xff) };
    expect(newId(source)).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    expect(newId({ getRandomValues: (a: Uint8Array) => crypto.getRandomValues(a) })).toMatch(
      UUID_V4,
    );
  });

  it('produit des identifiants distincts', () => {
    const source = { getRandomValues: (a: Uint8Array) => crypto.getRandomValues(a) };
    const ids = new Set(Array.from({ length: 1000 }, () => newId(source)));
    expect(ids.size).toBe(1000);
  });

  it('échoue explicitement sans générateur aléatoire', () => {
    expect(() => newId({})).toThrow('Générateur aléatoire indisponible.');
  });
});

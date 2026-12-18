import { describe, expect, it } from 'vitest';
import { ENTRA_LOGOUT_URL, LOGOUT_PATH, signOut } from './signOut';

describe('déconnexion (V0.9.1.0, décisions E3 et E4)', () => {
  it('ferme la session Easy Auth puis part vers la déconnexion de Microsoft Entra', async () => {
    const steps: string[] = [];
    let init: RequestInit | undefined;
    await signOut({
      fetch: async (input, i) => {
        steps.push('fetch ' + input);
        init = i;
      },
      go: (url) => steps.push('go ' + url),
    });
    expect(steps).toEqual(['fetch ' + LOGOUT_PATH, 'go ' + ENTRA_LOGOUT_URL]);
    expect(init).toEqual({ credentials: 'same-origin', redirect: 'manual', cache: 'no-store' });
    expect(ENTRA_LOGOUT_URL).toMatch(/^https:\/\/login\.microsoftonline\.com\//);
  });

  it('réseau indisponible : la déconnexion de Microsoft est quand même faite', async () => {
    const steps: string[] = [];
    await signOut({
      fetch: async () => {
        throw new TypeError('Failed to fetch');
      },
      go: (url) => steps.push(url),
    });
    expect(steps).toEqual([ENTRA_LOGOUT_URL]);
  });
});

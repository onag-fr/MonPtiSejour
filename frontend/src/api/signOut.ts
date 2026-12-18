/**
 * Déconnexion (V0.9.1.0, décisions E3 et E4) : session Easy Auth puis session Microsoft Entra.
 *
 * 1. `/.auth/logout` est appelé en arrière-plan (même origine, redirection non suivie) : Easy Auth
 *    supprime son cookie de session et le jeton du magasin de jetons.
 * 2. Le navigateur part vers la déconnexion de Microsoft Entra : sans elle, la session Microsoft
 *    encore ouverte reconnecterait aussitôt, sans mot de passe ni MFA (appareil partagé).
 *
 * Passer par une requête puis une navigation évite d'ajouter l'adresse de Microsoft aux
 * redirections autorisées d'Easy Auth, liste qui sert aussi à sa protection anti-CSRF (ADR-007).
 * La déconnexion de Microsoft est tentée même si la première étape échoue (réseau) : elle ne
 * laisse jamais la session Microsoft ouverte par erreur.
 */
export const LOGOUT_PATH = '/.auth/logout';
export const ENTRA_LOGOUT_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/logout';

export type SignOutDeps = {
  fetch: (input: string, init: RequestInit) => Promise<unknown>;
  go: (url: string) => void;
};

const browser: SignOutDeps = {
  fetch: (input, init) => fetch(input, init),
  go: (url) => window.location.assign(url),
};

export async function signOut(deps: SignOutDeps = browser): Promise<void> {
  try {
    await deps.fetch(LOGOUT_PATH, {
      credentials: 'same-origin',
      redirect: 'manual',
      cache: 'no-store',
    });
  } catch {
    // Réseau indisponible : la déconnexion de Microsoft reste faite ci-dessous.
  }
  deps.go(ENTRA_LOGOUT_URL);
}

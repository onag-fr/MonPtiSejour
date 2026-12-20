/**
 * API d'exécution communes au navigateur et à Node.js 24, utilisées par les modules partagés.
 * `shared` est compilé sans la bibliothèque DOM ni les types Node (pureté imposée, V0.3.1.0) :
 * seules ces déclarations minimales sont autorisées. Typage uniquement, sans code exécuté.
 */
declare function structuredClone<T>(value: T): T;

declare class URL {
  constructor(url: string, base?: string);
  readonly href: string;
  readonly hostname: string;
  readonly host: string;
  readonly protocol: string;
  readonly username: string;
  readonly password: string;
}

// `var` est requis : seule une déclaration globale en `var` est visible par `globalThis.crypto`
// (utilisé par ids.ts) ; `let` et `const` ne créent pas de propriété de globalThis.
// eslint-disable-next-line no-var
declare var crypto: {
  randomUUID?: () => string;
  getRandomValues?: (array: Uint8Array) => Uint8Array;
};

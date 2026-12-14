type RandomSource = {
  randomUUID?: () => string;
  getRandomValues?: (array: Uint8Array) => Uint8Array;
};

/**
 * Identifiant UUID v4.
 * `crypto.randomUUID` n'existe qu'en contexte sécurisé (HTTPS ou localhost) : sur un smartphone
 * qui accède au poste de développement en HTTP, on construit l'UUID avec `getRandomValues`,
 * disponible dans tous les contextes.
 */
export function newId(source: RandomSource | undefined = globalThis.crypto): string {
  if (typeof source?.randomUUID === 'function') return source.randomUUID();
  if (typeof source?.getRandomValues !== 'function')
    throw Error('Générateur aléatoire indisponible.');
  const b = source.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

import { describe, expect, it } from 'vitest';
import manifest from '../../version.json';
import { buildOpenApiDocument } from './openapi';

describe('description OpenAPI (ADR-040)', () => {
  const doc = buildOpenApiDocument();

  it('OpenAPI 3.1, version du produit, routes du lot', () => {
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.info.version).toBe(manifest.version);
    expect(Object.keys(doc.paths)).toEqual(['/health', '/me']);
    expect(doc.paths['/health'].get.security).toEqual([]);
    expect(Object.keys(doc.components.schemas)).toEqual(['Problem', 'Health', 'Me']);
  });

  it('fichier versionné à jour (mise à jour : npm run openapi)', async () => {
    await expect(JSON.stringify(doc, null, 2) + '\n').toMatchFileSnapshot(
      '../openapi/openapi.json',
    );
  });
});

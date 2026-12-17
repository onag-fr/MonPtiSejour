/**
 * Client de l'API (V0.4.1.0) : en-têtes, versions, erreurs RFC 9457, renouvellement de session,
 * réseau coupé. `fetch` simulé : aucun appel réseau.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  CLIENT_HEADER,
  createApiClient,
  errorKind,
  etagVersion,
  loginUrl,
} from './client';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

describe('client de l’API', () => {
  it('lecture : en-têtes, même origine, pas de cache, version de l’ETag', async () => {
    const fetch = vi.fn(async (_i: string, _init?: RequestInit) =>
      json(200, { a: 1 }, { ETag: '"7"' }),
    );
    const client = createApiClient(fetch);
    expect(await client.get('/bootstrap')).toEqual({ data: { a: 1 }, version: 7, status: 200 });
    expect(fetch).toHaveBeenCalledWith('/api/v1/bootstrap', {
      method: 'GET',
      headers: { Accept: 'application/json', 'x-monptisejour-request': '1' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: undefined,
    });
  });

  it('écriture : corps JSON et If-Match ; réponse sans contenu', async () => {
    const fetch = vi.fn(
      async (_i: string, _init?: RequestInit) => new Response(null, { status: 204 }),
    );
    const client = createApiClient(fetch);
    const res = await client.request('DELETE', '/reservations/a', { ifMatch: 3, body: { x: 1 } });
    expect(res).toEqual({ data: undefined, version: null, status: 204 });
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'If-Match': '"3"' },
      body: '{"x":1}',
    });
  });

  it('corps et réponse binaires (logo, V0.4.2.0)', async () => {
    const fetch = vi.fn(
      async (_i: string, _init?: RequestInit) =>
        new Response(new Uint8Array([9, 8]), { status: 200, headers: { ETag: '"4"' } }),
    );
    const client = createApiClient(fetch);
    const sent = await client.request<Uint8Array>('PUT', '/assets/logo', {
      raw: { data: new Uint8Array([1, 2]), type: 'image/png' },
      ifMatch: 3,
      binary: true,
    });
    expect(sent).toEqual({ data: new Uint8Array([9, 8]), version: 4, status: 200 });
    const init = fetch.mock.calls[0][1]!;
    expect(init.headers).toMatchObject({ 'Content-Type': 'image/png', 'If-Match': '"3"' });
    expect(init.body).toBeInstanceOf(Blob);
    expect(new Uint8Array(await (init.body as Blob).arrayBuffer())).toEqual(new Uint8Array([1, 2]));
  });

  it('en-têtes propres (import d’une sauvegarde, V0.4.5.0), sans remplacer ceux du client', async () => {
    const fetch = vi.fn(async (_i: string, _init?: RequestInit) => new Response('{}'));
    await createApiClient(fetch).request('POST', '/backups/import', {
      raw: { data: new Uint8Array([123, 125]), type: 'application/json' },
      headers: { 'X-Backup-Sha256': 'abc', 'X-Accept-Warnings': 'true', [CLIENT_HEADER]: '0' },
    });
    expect(fetch.mock.calls[0][1]!.headers).toMatchObject({
      'X-Backup-Sha256': 'abc',
      'X-Accept-Warnings': 'true',
      'Content-Type': 'application/json',
      [CLIENT_HEADER]: '1',
    });
  });

  it('erreur RFC 9457 : catégorie, code, détail, chevauchements, motifs', async () => {
    const conflicts = [
      { id: 'b', start: '2027-01-01', end: '2027-01-03', arrival: '16:00', departure: '11:00' },
    ];
    const client = createApiClient(async () =>
      json(409, { code: 'OVERLAP', detail: 'Chevauchement.', conflicts, issues: ['dates'] }),
    );
    const err = await client.get('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      kind: 'overlap',
      status: 409,
      code: 'OVERLAP',
      detail: 'Chevauchement.',
      message: 'Chevauchement.',
      conflicts,
      issues: ['dates'],
    });
    const bare = await createApiClient(async () => new Response('x', { status: 502 }))
      .get('/x')
      .catch((e: unknown) => e);
    expect(bare).toMatchObject({ kind: 'unavailable', code: 'HTTP_502', message: 'HTTP_502' });
  });

  it('session expirée : renouvellement silencieux puis requête rejouée une fois', async () => {
    const fetch = vi
      .fn<(i: string, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHENTICATED' }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(json(200, { ok: true }));
    expect((await createApiClient(fetch).get('/me')).data).toEqual({ ok: true });
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([
      '/api/v1/me',
      '/.auth/refresh',
      '/api/v1/me',
    ]);
  });

  it('session expirée : renouvellement impossible ou en erreur → erreur de session', async () => {
    const refused = vi
      .fn<(i: string) => Promise<Response>>()
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHENTICATED' }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(createApiClient(refused).get('/me')).rejects.toMatchObject({ kind: 'session' });
    const broken = vi
      .fn<(i: string) => Promise<Response>>()
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHENTICATED' }))
      .mockRejectedValueOnce(new TypeError('réseau'));
    await expect(createApiClient(broken).get('/me')).rejects.toMatchObject({ kind: 'session' });
  });

  it('réseau coupé : erreur « network »', async () => {
    const client = createApiClient(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(client.get('/x')).rejects.toMatchObject({ kind: 'network', status: 0 });
  });

  it('fetch du navigateur par défaut', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, {}));
    await createApiClient().get('/health');
    expect(spy).toHaveBeenCalledWith('/api/v1/health', expect.anything());
    spy.mockRestore();
  });
});

describe('catégories, versions et connexion', () => {
  it('catégorie de chaque statut', () => {
    expect(
      [
        [401, 'UNAUTHENTICATED'],
        [403, 'FORBIDDEN'],
        [503, 'MAINTENANCE'],
        [503, 'SERVICE_UNAVAILABLE'],
        [412, 'PRECONDITION_FAILED'],
        [428, 'PRECONDITION_REQUIRED'],
        [409, 'OVERLAP'],
        [409, 'IN_USE'],
        [404, 'NOT_FOUND'],
        [400, 'INVALID_RESERVATION'],
        [413, 'PAYLOAD_TOO_LARGE'],
        [500, 'INTERNAL_ERROR'],
      ].map(([s, c]) => errorKind(s as number, c as string)),
    ).toEqual([
      'session',
      'forbidden',
      'maintenance',
      'unavailable',
      'conflict',
      'conflict',
      'overlap',
      'conflict',
      'notFound',
      'invalid',
      'invalid',
      'unavailable',
    ]);
  });

  it('version de l’ETag et adresse de connexion locale', () => {
    expect([etagVersion('"12"'), etagVersion('W/"1"'), etagVersion(null)]).toEqual([
      12,
      null,
      null,
    ]);
    expect(loginUrl('/reservations?x=1')).toBe(
      '/.auth/login/aad?post_login_redirect_uri=%2Freservations%3Fx%3D1',
    );
    expect(loginUrl('//autre.example')).toBe('/.auth/login/aad?post_login_redirect_uri=%2F');
    expect(loginUrl('https://autre.example')).toBe('/.auth/login/aad?post_login_redirect_uri=%2F');
  });
});

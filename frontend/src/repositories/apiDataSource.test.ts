/**
 * Source du mode `api` (V0.4.2.0) contre un serveur simulé en mémoire : chargement (paramètres et
 * logo du serveur, réservations du navigateur), enregistrement par rubrique avec If-Match,
 * enregistrement partiel (D3), conflits, session expirée (D6), version connue (D5).
 */
import { describe, expect, it } from 'vitest';
import { defaults, type Settings } from '@monptisejour/shared/settings';
import { type Booking, seed } from '@monptisejour/shared/domain';
import { ApiError, type ApiClient, type RequestOptions } from '../api/client';
import { createLocalStorageRepository, type StorageLike } from './localStorageRepository';
import { apiDataSource, PARTIAL_SAVE, saveFailure } from './apiDataSource';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

/** Serveur simulé : version de configuration, paramètres, plateformes, options et logo. */
function fakeServer() {
  const { platforms, options, logo: _logo, ...general } = structuredClone(defaults);
  const state = {
    version: 1,
    settings: { ...general, logoContentType: null as string | null },
    platforms: structuredClone(platforms),
    options: structuredClone(options),
    logo: null as Uint8Array | null,
    calls: [] as string[],
    fail: null as null | ((method: string, path: string) => ApiError | undefined),
  };
  const ok = <T>(data: T, version: number | null = state.version) => ({
    data,
    version,
    status: 200,
  });
  const client: ApiClient = {
    get: (path) => client.request('GET', path),
    async request<T>(method: string, path: string, o: RequestOptions = {}) {
      state.calls.push(`${method} ${path}`);
      const injected = state.fail?.(method, path);
      if (injected) throw injected;
      if (method === 'GET' && path === '/bootstrap')
        return ok({
          version: state.version,
          settings: state.settings,
          platforms: state.platforms,
          options: state.options,
        }) as never as { data: T; version: number | null; status: number };
      if (method === 'GET' && path === '/assets/logo') {
        if (!state.logo) throw new ApiError('notFound', 404, 'NOT_FOUND');
        return ok(state.logo) as never;
      }
      if (o.ifMatch !== state.version) throw new ApiError('conflict', 412, 'PRECONDITION_FAILED');
      state.version++;
      const body = o.body as Record<string, unknown>;
      const id = decodeURIComponent(path.split('/')[2] ?? '');
      if (path === '/settings') Object.assign(state.settings, body);
      else if (path === '/settings/pricing') {
        const { platforms: rates, ...rest } = body as { platforms: { id: string }[] };
        Object.assign(state.settings, rest);
        for (const r of rates) Object.assign(state.platforms.find((p) => p.id === r.id)!, r);
      } else if (path === '/assets/logo') {
        state.logo = method === 'PUT' ? o.raw!.data : null;
        state.settings.logoContentType = method === 'PUT' ? o.raw!.type : null;
      } else {
        const list = path.startsWith('/platforms') ? state.platforms : state.options;
        if (method === 'POST') list.push(body as never);
        if (method === 'PUT') Object.assign(list.find((x) => x.id === id)!, body);
        if (method === 'DELETE')
          list.splice(
            list.findIndex((x) => x.id === id),
            1,
          );
      }
      // Réponse sans ETag pour PUT /settings : version lue dans le corps.
      return (
        path === '/settings'
          ? { data: { version: state.version }, version: null, status: 200 }
          : ok(method === 'DELETE' ? undefined : {}, state.version)
      ) as never;
    },
  };
  return { state, client };
}

function memory() {
  const store = new Map<string, string>();
  const storage = (): StorageLike => ({
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => void store.set(k, v),
    removeItem: (k) => void store.delete(k),
  });
  const repository = createLocalStorageRepository(storage, () => new EventTarget() as never, {
    key: 'k',
  });
  return { store, repository };
}

const booking = (platform = 'Airbnb'): Booking => ({ ...structuredClone(seed[0]), platform });

async function loaded() {
  const { state, client } = fakeServer();
  const { store, repository } = memory();
  const source = apiDataSource(client, repository);
  const first = await source.load();
  if (!first.ok) throw Error(first.message);
  return { state, client, store, repository, source, data: first.data };
}

describe('source de données du mode api', () => {
  it('chargement : paramètres du serveur, aucune réservation, version connue', async () => {
    const { source, data } = await loaded();
    expect(data.settings).toEqual(structuredClone(defaults));
    expect(data.bookings).toEqual([]);
    expect(source.version()).toBe(1);
  });

  it('logo du serveur lu et converti ; absent sur le serveur : aucun logo', async () => {
    const { state, client } = fakeServer();
    state.logo = new Uint8Array([1, 2, 3]);
    state.settings.logoContentType = 'image/png';
    const first = await apiDataSource(client, memory().repository).load();
    expect(first.ok && first.data.settings.logo).toBe('data:image/png;base64,AQID');
    state.logo = null;
    const second = await apiDataSource(client, memory().repository).load();
    expect(second.ok && second.data.settings.logo).toBe('');
  });

  it('serveur injoignable ou session refusée au chargement : échec signalé, rien d’écrit', async () => {
    const { state, client } = fakeServer();
    const { store, repository } = memory();
    state.fail = () => new ApiError('network', 0, 'NETWORK');
    const down = await apiDataSource(client, repository).load();
    expect(down).toMatchObject({ ok: false, server: true, raw: null });
    expect(!down.ok && down.message).toMatch(/injoignable/);
    state.fail = () => new ApiError('session', 401, 'UNAUTHENTICATED');
    const session = await apiDataSource(client, repository).load();
    expect(!session.ok && session.message).toMatch(/Session expirée/);
    state.fail = (_m, p) =>
      p === '/assets/logo' ? new ApiError('unavailable', 500, 'X') : undefined;
    state.settings.logoContentType = 'image/png';
    expect(await apiDataSource(client, repository).load()).toMatchObject({ ok: false });
    expect(store.size).toBe(0);
  });

  it('réservations du navigateur incompatibles avec le serveur : écran de récupération', async () => {
    const { client, state } = fakeServer();
    const { repository } = memory();
    const settings = structuredClone(defaults);
    settings.platforms.push({ ...settings.platforms[0], id: 'Autre', name: 'Autre' });
    repository.load();
    expect(repository.save({ settings, bookings: [booking('Autre')] }).ok).toBe(true);
    const result = await apiDataSource(client, repository).load();
    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.details.join()).toMatch(/plateforme inconnue/);
    expect(state.calls).toContain('GET /bootstrap');
    // Navigateur illisible : échec du dépôt transmis tel quel.
    const broken = memory();
    broken.store.set('k', '{');
    expect(await apiDataSource(client, broken.repository).load()).toMatchObject({ ok: false });
  });

  it('enregistrement : requêtes enchaînées avec la version, copie locale, relecture identique', async () => {
    const { state, client, source, data, repository } = await loaded();
    const settings: Settings = {
      ...data.settings,
      appName: 'Gîte',
      logo: PNG,
      options: [{ id: 'o1', name: 'Wifi', active: true }],
    };
    settings.pricing = { ...settings.pricing, cleaningCents: 9000 };
    expect(await source.save({ settings, bookings: [] })).toEqual({ ok: true });
    expect(state.calls.slice(-4)).toEqual([
      'POST /options',
      'PUT /settings',
      'PUT /settings/pricing',
      'PUT /assets/logo',
    ]);
    expect(source.version()).toBe(5);
    // Copie du navigateur sans le logo, resté sur le serveur.
    expect(repository.load()).toMatchObject({
      ok: true,
      data: { settings: { ...settings, logo: '' } },
    });
    const again = await apiDataSource(client, memory().repository).load();
    expect(again.ok && again.data.settings).toEqual(settings);
    // Réservation seule : aucune requête, enregistrée dans le navigateur.
    const calls = state.calls.length;
    expect(await source.save({ settings, bookings: [booking()] })).toEqual({ ok: true });
    expect(state.calls.length).toBe(calls);
    expect(repository.load()).toMatchObject({ ok: true, data: { bookings: [booking()] } });
    // Logo retiré.
    expect(await source.save({ settings: { ...settings, logo: '' }, bookings: [] })).toEqual({
      ok: true,
    });
    expect(state.calls.at(-1)).toBe('DELETE /assets/logo');
    expect(state.logo).toBeNull();
  });

  it('logo de 2 Mo : enregistré sur le serveur, jamais copié dans le stockage du navigateur', async () => {
    // Régression (recette V0.4.2.0) : la copie locale contenait le logo encodé en texte et
    // dépassait le quota du navigateur (« Stockage du navigateur inaccessible ou plein. »).
    const { state, client } = fakeServer();
    const store = new Map<string, string>();
    const QUOTA = 100_000;
    const storage = (): StorageLike => ({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        if (v.length > QUOTA) throw new DOMException('quota', 'QuotaExceededError');
        store.set(k, v);
      },
      removeItem: (k) => void store.delete(k),
    });
    const repository = createLocalStorageRepository(storage, () => new EventTarget() as never, {
      key: 'k',
    });
    const source = apiDataSource(client, repository);
    const first = await source.load();
    if (!first.ok) throw Error(first.message);
    const logo = 'data:image/png;base64,' + 'A'.repeat(Math.ceil((2 * 1024 * 1024) / 3) * 4);
    const settings: Settings = { ...first.data.settings, logo };
    expect(await source.save({ settings, bookings: [booking()] })).toEqual({ ok: true });
    expect(state.logo?.length).toBe(Math.ceil((2 * 1024 * 1024) / 3) * 3);
    expect(store.get('k')!.length).toBeLessThan(QUOTA);
    const again = await apiDataSource(client, repository).load();
    expect(again.ok && again.data.settings.logo).toBe(logo);
    expect(again.ok && again.data.bookings).toEqual([booking()]);
  });

  it('échec en cours de route : ce qui est enregistré est rendu, le reste renvoyé ensuite', async () => {
    const { state, source, data, store } = await loaded();
    const settings: Settings = {
      ...data.settings,
      appName: 'Gîte',
      options: [{ id: 'o1', name: 'Wifi', active: true }],
    };
    state.fail = (_m, p) =>
      p === '/settings' ? new ApiError('maintenance', 503, 'MAINTENANCE') : undefined;
    const failed = await source.save({ settings, bookings: [] });
    expect(failed).toMatchObject({ ok: false, conflict: false });
    expect(!failed.ok && failed.message).toBe(
      'Serveur en maintenance : enregistrement impossible pour le moment.' + PARTIAL_SAVE,
    );
    expect(!failed.ok && failed.current?.settings).toEqual({
      ...data.settings,
      options: settings.options,
    });
    expect(store.get('k')).toContain('Wifi');
    state.fail = null;
    const before = state.calls.length;
    expect(await source.save({ settings, bookings: [] })).toEqual({ ok: true });
    expect(state.calls.slice(before)).toEqual(['PUT /settings']);
  });

  it('premier envoi refusé : aucun état partiel ; version pendant l’enregistrement : null', async () => {
    const { state, source, data } = await loaded();
    let during: number | null | undefined;
    state.fail = () => {
      during = source.version();
      return new ApiError('session', 401, 'UNAUTHENTICATED');
    };
    const failed = await source.save({
      settings: { ...data.settings, appName: 'X' },
      bookings: [],
    });
    expect(during).toBeNull();
    expect(failed).toEqual({
      ok: false,
      conflict: false,
      message: 'Session expirée : reconnectez-vous, puis cliquez sur « Réessayer ».',
      retryAfterLogin: true,
    });
    expect(source.version()).toBe(1);
  });

  it('version périmée (modifiée ailleurs) : conflit', async () => {
    const { state, source, data } = await loaded();
    state.version = 9;
    const failed = await source.save({
      settings: { ...data.settings, appName: 'X' },
      bookings: [],
    });
    expect(failed).toMatchObject({ ok: false, conflict: true });
  });

  it('réponse sans version : échec, et enregistrement impossible avant chargement', async () => {
    const { client, state } = fakeServer();
    const source = apiDataSource(
      {
        ...client,
        request: async <T>(m: string, p: string, o?: RequestOptions) => {
          const res = await client.request<T>(m, p, o);
          return p === '/bootstrap' ? res : { ...res, version: null, data: undefined as T };
        },
      },
      memory().repository,
    );
    const empty = { settings: structuredClone(defaults), bookings: [] };
    expect(await source.save(empty)).toMatchObject({
      ok: false,
      message: 'Paramètres non chargés.',
    });
    await source.load();
    const failed = await source.save({ ...empty, settings: { ...empty.settings, appName: 'X' } });
    expect(!failed.ok && failed.message).toMatch(/injoignable/);
    expect(state.version).toBe(2);
  });
});

describe('messages des échecs d’enregistrement', () => {
  const msg = (e: unknown) => saveFailure(e).message;
  it('un message par cas, sans donnée technique', () => {
    expect(msg(Error('x'))).toMatch(/injoignable/);
    expect(msg(new ApiError('network', 0, 'NETWORK'))).toMatch(/injoignable/);
    expect(msg(new ApiError('unavailable', 500, 'X'))).toMatch(/injoignable/);
    expect(msg(new ApiError('forbidden', 403, 'FORBIDDEN'))).toMatch(/Accès refusé/);
    expect(msg(new ApiError('notFound', 404, 'NOT_FOUND'))).toMatch(/introuvable/);
    expect(msg(new ApiError('invalid', 400, 'INVALID_SETTINGS'))).toBe(
      'Valeurs refusées par le serveur.',
    );
    expect(msg(new ApiError('invalid', 400, 'VALIDATION_ERROR', 'Champs invalides : nav'))).toBe(
      'Valeurs refusées par le serveur. Champs invalides : nav',
    );
    expect(msg(new ApiError('conflict', 409, 'IN_USE'))).toMatch(/désactivez-le/);
    expect(msg(new ApiError('conflict', 409, 'ALREADY_EXISTS'))).toMatch(/déjà/);
    expect(msg(new ApiError('conflict', 409, 'LIMIT_REACHED'))).toMatch(/maximal/);
    expect(saveFailure(new ApiError('conflict', 428, 'PRECONDITION_REQUIRED')).conflict).toBe(true);
    expect(saveFailure(new ApiError('conflict', 409, 'IN_USE')).conflict).toBe(false);
  });
});

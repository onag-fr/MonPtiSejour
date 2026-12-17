/**
 * Source du mode `api` (V0.4.2.0 et V0.4.3.0) contre un serveur simulé en mémoire : chargement
 * (paramètres, logo et réservations du serveur), enregistrement des paramètres par rubrique et des
 * réservations une à une avec If-Match, enregistrement partiel, conflits, session expirée,
 * création rejouée (D5), suppression déjà faite ailleurs (D6), versions connues (D3).
 */
import { describe, expect, it } from 'vitest';
import { defaults, type Settings } from '@monptisejour/shared/settings';
import { type Booking, seed } from '@monptisejour/shared/domain';
import { ApiError, type ApiClient, type RequestOptions } from '../api/client';
import {
  ALREADY_DELETED,
  apiDataSource,
  bookingFailure,
  PARTIAL_SAVE,
  saveFailure,
} from './apiDataSource';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

/** Serveur simulé : configuration (version, paramètres, plateformes, options, logo) et planning. */
function fakeServer() {
  const { platforms, options, logo: _logo, ...general } = structuredClone(defaults);
  const state = {
    version: 1,
    planning: 1,
    settings: { ...general, logoContentType: null as string | null },
    platforms: structuredClone(platforms),
    options: structuredClone(options),
    logo: null as Uint8Array | null,
    reservations: new Map<string, { version: number; reservation: Booking }>(),
    calls: [] as string[],
    fail: null as null | ((method: string, path: string) => ApiError | undefined),
  };
  const ok = <T>(data: T, version: number | null = state.version) => ({
    data,
    version,
    status: 200,
  });
  const reservationRequest = (method: string, path: string, o: RequestOptions) => {
    const id = decodeURIComponent(path.split('/')[2] ?? '');
    const current = state.reservations.get(id);
    if (method === 'GET') {
      if (!id) return ok({ reservations: [...state.reservations.values()] }, null);
      if (!current) throw new ApiError('notFound', 404, 'NOT_FOUND');
      return ok(current, current.version);
    }
    if (method === 'POST') {
      const body = o.body as Booking;
      if (state.reservations.has(body.id)) throw new ApiError('conflict', 409, 'ALREADY_EXISTS');
      state.reservations.set(body.id, { version: 1, reservation: body });
    } else {
      if (!current) throw new ApiError('notFound', 404, 'NOT_FOUND');
      if (o.ifMatch !== current.version) throw new ApiError('conflict', 412, 'PRECONDITION_FAILED');
      if (method === 'DELETE') state.reservations.delete(id);
      else
        state.reservations.set(id, {
          version: current.version + 1,
          reservation: { id, ...(o.body as Omit<Booking, 'id'>) },
        });
    }
    state.planning++;
    const saved = state.reservations.get(method === 'POST' ? (o.body as Booking).id : id);
    return ok(saved ? { ...saved, warnings: [] } : undefined, saved?.version ?? null);
  };
  const client: ApiClient = {
    get: (path) => client.request('GET', path),
    async request<T>(method: string, path: string, o: RequestOptions = {}) {
      state.calls.push(`${method} ${path}`);
      const injected = state.fail?.(method, path);
      if (injected) throw injected;
      if (path.startsWith('/reservations')) return reservationRequest(method, path, o) as never;
      if (method === 'GET' && path === '/bootstrap')
        return ok({
          version: state.version,
          planningVersion: state.planning,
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

const booking = (id = 'r1', o: Partial<Booking> = {}): Booking => ({
  ...structuredClone(seed[0]),
  id,
  ...o,
});

async function loaded(prepare?: (state: ReturnType<typeof fakeServer>['state']) => void) {
  const { state, client } = fakeServer();
  prepare?.(state);
  const source = apiDataSource(client);
  const first = await source.load();
  if (!first.ok) throw Error(first.message);
  return { state, client, source, data: first.data };
}

describe('source de données du mode api : chargement', () => {
  it('paramètres et réservations du serveur, versions connues, rien dans le navigateur', async () => {
    const r = booking();
    const { source, data } = await loaded((s) => {
      s.reservations.set(r.id, { version: 3, reservation: r });
      s.planning = 4;
    });
    expect(data.settings).toEqual(structuredClone(defaults));
    expect(data.bookings).toEqual([r]);
    expect(source.versions()).toEqual({ config: 1, planning: 4 });
    // Aucune donnée dans le navigateur : rien à écouter.
    const unsubscribe = source.subscribe(() => {});
    expect(unsubscribe()).toBeUndefined();
  });

  it('logo du serveur lu et converti ; absent sur le serveur : aucun logo', async () => {
    const { state, client } = fakeServer();
    state.logo = new Uint8Array([1, 2, 3]);
    state.settings.logoContentType = 'image/png';
    const first = await apiDataSource(client).load();
    expect(first.ok && first.data.settings.logo).toBe('data:image/png;base64,AQID');
    state.logo = null;
    const second = await apiDataSource(client).load();
    expect(second.ok && second.data.settings.logo).toBe('');
  });

  it('serveur injoignable, session refusée ou logo illisible : échec signalé', async () => {
    const { state, client } = fakeServer();
    state.fail = () => new ApiError('network', 0, 'NETWORK');
    const down = await apiDataSource(client).load();
    expect(down).toMatchObject({ ok: false, server: true, raw: null });
    expect(!down.ok && down.message).toMatch(/injoignable/);
    state.fail = () => new ApiError('session', 401, 'UNAUTHENTICATED');
    const session = await apiDataSource(client).load();
    expect(!session.ok && session.message).toMatch(/Session expirée/);
    state.fail = (_m, p) =>
      p === '/assets/logo' ? new ApiError('unavailable', 500, 'X') : undefined;
    state.settings.logoContentType = 'image/png';
    expect(await apiDataSource(client).load()).toMatchObject({ ok: false, server: true });
  });

  it('données du serveur illisibles par cette version : écran simple avec les motifs', async () => {
    const { client, state } = fakeServer();
    state.reservations.set('r1', { version: 1, reservation: booking('r1', { platform: 'Autre' }) });
    const result = await apiDataSource(client).load();
    expect(result).toMatchObject({ ok: false, server: true, raw: null });
    expect(!result.ok && result.details.join()).toMatch(/plateforme inconnue/);
  });
});

describe('source de données du mode api : paramètres', () => {
  it('requêtes enchaînées avec la version, relecture identique, logo retiré', async () => {
    const { state, client, source, data } = await loaded();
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
    expect(source.versions()).toEqual({ config: 5, planning: 1 });
    const again = await apiDataSource(client).load();
    expect(again.ok && again.data.settings).toEqual(settings);
    expect(await source.save({ settings: { ...settings, logo: '' }, bookings: [] })).toEqual({
      ok: true,
    });
    expect(state.calls.at(-1)).toBe('DELETE /assets/logo');
    expect(state.logo).toBeNull();
  });

  it('échec en cours de route : ce qui est enregistré est rendu, le reste renvoyé ensuite', async () => {
    const { state, source, data } = await loaded();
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
    state.fail = null;
    const before = state.calls.length;
    expect(await source.save({ settings, bookings: [] })).toEqual({ ok: true });
    expect(state.calls.slice(before)).toEqual(['PUT /settings']);
  });

  it('premier envoi refusé : aucun état partiel ; versions pendant l’enregistrement : null', async () => {
    const { state, source, data } = await loaded();
    let during: unknown;
    state.fail = () => {
      during = source.versions();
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
    expect(source.versions()).toEqual({ config: 1, planning: 1 });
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
    const source = apiDataSource({
      ...client,
      request: async <T>(m: string, p: string, o?: RequestOptions) => {
        const res = await client.request<T>(m, p, o);
        return m === 'GET' ? res : { ...res, version: null, data: undefined as T };
      },
    });
    const empty = { settings: structuredClone(defaults), bookings: [] };
    expect(await source.save(empty)).toMatchObject({
      ok: false,
      message: 'Données non chargées.',
    });
    expect(source.versions()).toBeNull();
    await source.load();
    const failed = await source.save({ ...empty, settings: { ...empty.settings, appName: 'X' } });
    expect(!failed.ok && failed.message).toMatch(/injoignable/);
    expect(state.version).toBe(2);
  });
});

describe('source de données du mode api : réservations (V0.4.3.0)', () => {
  it('création, modification et suppression : une requête chacune, avec la révision', async () => {
    const { state, client, source, data } = await loaded();
    const r = booking();
    expect(await source.save({ ...data, bookings: [r] })).toEqual({ ok: true });
    expect(state.calls.at(-1)).toBe('POST /reservations');
    expect(state.reservations.get('r1')?.reservation).toEqual(r);
    // Les écritures de cette page ne sont pas prises pour des modifications faites ailleurs.
    expect(source.versions()).toEqual({ config: 1, planning: state.planning });
    const edited = { ...r, name: 'Autre nom' };
    expect(await source.save({ ...data, bookings: [edited] })).toEqual({ ok: true });
    expect(state.calls.at(-1)).toBe('PUT /reservations/r1');
    expect(state.reservations.get('r1')).toMatchObject({ version: 2, reservation: edited });
    // Sans changement : aucune requête.
    const calls = state.calls.length;
    expect(await source.save({ ...data, bookings: [{ ...edited }] })).toEqual({ ok: true });
    expect(state.calls.length).toBe(calls);
    expect(await source.save({ ...data, bookings: [] })).toEqual({ ok: true });
    expect(state.calls.at(-1)).toBe('DELETE /reservations/r1');
    expect(state.reservations.size).toBe(0);
    expect(source.versions()).toEqual({ config: 1, planning: 4 });
    const again = await apiDataSource(client).load();
    expect(again.ok && again.data.bookings).toEqual([]);
  });

  it('réservation modifiée ou supprimée ailleurs : conflit, saisie conservée', async () => {
    const r = booking();
    const { state, source, data } = await loaded((s) =>
      s.reservations.set(r.id, { version: 1, reservation: r }),
    );
    state.reservations.set(r.id, { version: 2, reservation: { ...r, name: 'Ailleurs' } });
    const stale = await source.save({ ...data, bookings: [{ ...r, name: 'Ici' }] });
    expect(stale).toMatchObject({ ok: false, conflict: true });
    expect(!stale.ok && stale.message).toMatch(/modifiée ailleurs/);
    state.reservations.delete(r.id);
    const gone = await source.save({ ...data, bookings: [{ ...r, name: 'Ici' }] });
    expect(gone).toMatchObject({ ok: false, conflict: true });
    expect(!gone.ok && gone.message).toMatch(/supprimée ailleurs/);
  });

  it('chevauchement apparu entre-temps : refus signalé comme une modification faite ailleurs', async () => {
    const { state, source, data } = await loaded();
    state.fail = (m, p) =>
      m === 'POST' && p === '/reservations'
        ? new ApiError('overlap', 409, 'OVERLAP', 'Chevauchement avec une autre réservation.')
        : undefined;
    const failed = await source.save({ ...data, bookings: [booking()] });
    expect(failed).toMatchObject({ ok: false, conflict: true });
    expect(!failed.ok && failed.message).toMatch(/^Chevauchement avec une réservation enregistrée/);
  });

  it('création rejouée (D5) : réussie si le serveur détient la même réservation, sinon refus', async () => {
    const r = booking();
    const { state, source, data } = await loaded();
    // Première réponse perdue : la réservation est déjà enregistrée sur le serveur.
    state.reservations.set(r.id, { version: 1, reservation: { ...r } });
    expect(await source.save({ ...data, bookings: [r] })).toEqual({ ok: true });
    expect(state.calls.slice(-2)).toEqual(['POST /reservations', 'GET /reservations/r1']);
    // Modification suivante : révision du serveur reprise.
    expect(await source.save({ ...data, bookings: [{ ...r, name: 'Suite' }] })).toEqual({
      ok: true,
    });
    // Même identifiant, contenu différent : refus.
    const other = booking('r2');
    state.reservations.set('r2', { version: 1, reservation: { ...other, name: 'Différent' } });
    const failed = await source.save({ ...data, bookings: [{ ...r, name: 'Suite' }, other] });
    expect(!failed.ok && failed.message).toMatch(/porte déjà cet identifiant/);
  });

  it('suppression déjà faite ailleurs (D6) : faite, message dédié', async () => {
    const r = booking();
    const { state, source, data } = await loaded((s) =>
      s.reservations.set(r.id, { version: 1, reservation: r }),
    );
    state.reservations.delete(r.id);
    expect(await source.save({ ...data, bookings: [] })).toEqual({
      ok: true,
      notice: ALREADY_DELETED,
    });
    // Le compteur ne compte pas cette suppression comme la nôtre : changement repéré ailleurs.
    expect(source.versions()).toEqual({ config: 1, planning: 1 });
    // Suppression refusée pour une autre raison : propagée.
    const s2 = await loaded((s) => s.reservations.set(r.id, { version: 1, reservation: r }));
    s2.state.reservations.set(r.id, { version: 2, reservation: r });
    expect(await s2.source.save({ ...s2.data, bookings: [] })).toMatchObject({
      ok: false,
      conflict: true,
    });
  });

  it('échec après d’autres enregistrements : liste réellement enregistrée rendue', async () => {
    const { state, source, data } = await loaded();
    state.fail = (m, p) =>
      m === 'POST' && p === '/reservations' && state.reservations.size
        ? new ApiError('maintenance', 503, 'MAINTENANCE')
        : undefined;
    const failed = await source.save({ ...data, bookings: [booking('a'), booking('b')] });
    expect(!failed.ok && failed.message).toMatch(new RegExp(PARTIAL_SAVE.trim()));
    expect(!failed.ok && failed.current?.bookings.map((b) => b.id)).toEqual(['a']);
  });
});

describe('messages des échecs d’enregistrement', () => {
  const msg = (e: unknown) => saveFailure(e).message;
  it('paramètres : un message par cas, sans donnée technique', () => {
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

  it('réservations (D4) : motifs du serveur, saisie conservée', () => {
    const b = (e: unknown) => bookingFailure(e);
    expect(b(new ApiError('invalid', 400, 'INVALID_RESERVATION', 'Nom obligatoire.'))).toEqual({
      ok: false,
      conflict: false,
      message: 'Réservation refusée par le serveur. Nom obligatoire.',
    });
    expect(b(new ApiError('invalid', 400, 'X')).message).toBe(
      'Réservation refusée par le serveur.',
    );
    expect(b(new ApiError('conflict', 409, 'CONCURRENT_MODIFICATION'))).toMatchObject({
      conflict: false,
      message: expect.stringMatching(/au même moment/),
    });
    expect(b(new ApiError('maintenance', 503, 'MAINTENANCE')).message).toMatch(/maintenance/);
    expect(b(new ApiError('session', 401, 'X'))).toMatchObject({ retryAfterLogin: true });
    expect(b(Error('x')).message).toMatch(/injoignable/);
  });
});

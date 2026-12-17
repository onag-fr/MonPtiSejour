import type { Data } from '@monptisejour/shared/dataContent';
import type { Booking } from '@monptisejour/shared/domain';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import type { AccommodationOption, PlatformConfig, Settings } from '@monptisejour/shared/settings';
import { validateData } from '@monptisejour/shared/validation';
import {
  applyBooking,
  bookingBody,
  type BookingOperation,
  planBookings,
  sameBooking,
} from '../api/bookingsSync';
import { ApiError, type ApiClient } from '../api/client';
import {
  bytesDataUrl,
  dataUrlBytes,
  type PlannedOperation,
  planSettings,
  settingsFromBootstrap,
} from '../api/settingsSync';
import type { LoadResult, SaveResult } from './dataRepository';
import type { DataSource, Versions } from './dataSource';

type BootstrapBody = {
  version: number;
  planningVersion: number;
  settings: Record<string, unknown> & { logoContentType: string | null };
  platforms: PlatformConfig[];
  options: AccommodationOption[];
};
type Stored = { version: number; reservation: Booking };

/** Source de données du mode `api` : versions exposées pour repérer les modifications faites ailleurs. */
export type ApiDataSource = DataSource & { versions(): Versions | null };

export const PARTIAL_SAVE =
  ' Une partie des modifications a été enregistrée ; enregistrez à nouveau pour terminer.';
/** Suppression d'une réservation déjà supprimée par une autre session (V0.4.3.0, D6). */
export const ALREADY_DELETED = 'Réservation déjà supprimée par une autre session.';

type Failure = Omit<Extract<SaveResult, { ok: false }>, 'current'>;
const fail = (message: string, conflict = false): Failure => ({ ok: false, conflict, message });

/** Message d'un échec d'enregistrement sur le serveur, sans donnée technique. */
export function saveFailure(err: unknown): Failure {
  if (!(err instanceof ApiError))
    return fail('Serveur injoignable : enregistrement impossible pour le moment.');
  switch (err.kind) {
    case 'session':
      return {
        ...fail('Session expirée : reconnectez-vous, puis cliquez sur « Réessayer ».'),
        retryAfterLogin: true,
      };
    case 'forbidden':
      return fail('Accès refusé : ce compte n’est pas autorisé à modifier les données.');
    case 'maintenance':
      return fail('Serveur en maintenance : enregistrement impossible pour le moment.');
    case 'notFound':
      return fail('Élément introuvable sur le serveur : il a peut-être été supprimé ailleurs.');
    case 'invalid':
      return fail('Valeurs refusées par le serveur.' + (err.detail ? ' ' + err.detail : ''));
    case 'conflict':
      if (err.code === 'IN_USE')
        return fail('Élément utilisé par une réservation : désactivez-le plutôt.');
      if (err.code === 'ALREADY_EXISTS') return fail('Élément déjà enregistré sur le serveur.');
      if (err.code === 'LIMIT_REACHED')
        return fail('Nombre maximal de plateformes ou d’options atteint.');
      return fail(
        'Les paramètres ont été modifiés ailleurs (autre onglet ou autre session) depuis leur chargement.',
        true,
      );
    default:
      return fail('Serveur injoignable : enregistrement impossible pour le moment.');
  }
}

/** Échec de l'enregistrement d'une réservation (V0.4.3.0, décision D4) ; saisie conservée. */
export function bookingFailure(err: unknown): Failure {
  if (!(err instanceof ApiError)) return saveFailure(err);
  if (err.kind === 'overlap')
    return fail(
      'Chevauchement avec une réservation enregistrée entre-temps (autre onglet ou autre session).',
      true,
    );
  if (err.kind === 'notFound')
    return fail(
      'Cette réservation a été supprimée ailleurs (autre onglet ou autre session).',
      true,
    );
  if (err.kind === 'invalid')
    return fail('Réservation refusée par le serveur.' + (err.detail ? ' ' + err.detail : ''));
  if (err.kind === 'conflict') {
    if (err.code === 'CONCURRENT_MODIFICATION')
      return fail('Planning modifié au même moment par une autre session : enregistrez à nouveau.');
    if (err.code === 'ALREADY_EXISTS')
      return fail('Une autre réservation porte déjà cet identifiant sur le serveur.');
    return fail(
      'Cette réservation a été modifiée ailleurs (autre onglet ou autre session) depuis son chargement.',
      true,
    );
  }
  return saveFailure(err);
}

type Known = {
  version: number;
  planning: number;
  settings: Settings;
  bookings: Booking[];
  /** Révision de chaque réservation (If-Match). */
  revisions: Map<string, number>;
};

/**
 * Source du mode `api` (V0.4.2.0 et V0.4.3.0) : paramètres et réservations lus et enregistrés sur
 * le serveur, rien n'est conservé dans le navigateur (décision D2 de V0.4.3.0 : les réservations
 * saisies dans le navigateur en 0.4.2 ne sont ni lues ni envoyées). Les données lues sont validées
 * par les règles de `shared`, comme celles du navigateur.
 */
export function apiDataSource(client: ApiClient): ApiDataSource {
  let known: Known | null = null;
  let saving = false;

  const readServer = async (): Promise<Known> => {
    const { data } = await client.get<BootstrapBody>('/bootstrap');
    let logo = '';
    if (data.settings.logoContentType)
      try {
        const res = await client.request<Uint8Array>('GET', '/assets/logo', { binary: true });
        logo = bytesDataUrl(data.settings.logoContentType, res.data);
      } catch (err) {
        if (!(err instanceof ApiError && err.kind === 'notFound')) throw err;
      }
    const list = (await client.get<{ reservations: Stored[] }>('/reservations')).data.reservations;
    return {
      version: data.version,
      planning: data.planningVersion,
      settings: settingsFromBootstrap(data, logo),
      bookings: list.map((r) => r.reservation),
      revisions: new Map(list.map((r) => [r.reservation.id, r.version])),
    };
  };

  /** Envoie une opération des paramètres avec la version connue ; retourne la nouvelle version. */
  const sendSettings = async (op: PlannedOperation, version: number) => {
    const res =
      op.kind === 'json'
        ? await client.request<{ version?: number }>(op.method, op.path, {
            body: op.body,
            ifMatch: version,
          })
        : op.kind === 'logo'
          ? await client.request<{ version?: number }>('PUT', '/assets/logo', {
              raw: (({ type, bytes }) => ({ type, data: bytes }))(dataUrlBytes(op.dataUrl)),
              ifMatch: version,
            })
          : await client.request<{ version?: number }>('DELETE', '/assets/logo', {
              ifMatch: version,
            });
    const next = res.version ?? res.data?.version;
    if (typeof next !== 'number') throw new ApiError('unavailable', res.status, 'NO_VERSION');
    return next;
  };

  /**
   * Envoie une opération sur une réservation ; retourne sa nouvelle révision (null : supprimée)
   * et, le cas échéant, un message à afficher à la place du message habituel.
   */
  const sendBooking = async (
    op: BookingOperation,
    k: Known,
  ): Promise<{ revision: number | null; notice?: string; ours: boolean }> => {
    if (op.kind === 'delete')
      try {
        await client.request('DELETE', `/reservations/${encodeURIComponent(op.id)}`, {
          ifMatch: k.revisions.get(op.id),
        });
        return { revision: null, ours: true };
      } catch (err) {
        // Déjà supprimée ailleurs (D6) : la suppression demandée est faite.
        if (err instanceof ApiError && err.kind === 'notFound')
          return { revision: null, notice: ALREADY_DELETED, ours: false };
        throw err;
      }
    const id = op.booking.id;
    try {
      const res =
        op.kind === 'create'
          ? await client.request<Stored>('POST', '/reservations', {
              body: bookingBody(op.booking, true),
            })
          : await client.request<Stored>('PUT', `/reservations/${encodeURIComponent(id)}`, {
              body: bookingBody(op.booking, false),
              ifMatch: k.revisions.get(id),
            });
      return { revision: res.data.version, ours: true };
    } catch (err) {
      // Création rejouée (D5) : réussie si le serveur détient exactement cette réservation
      // (première réponse perdue) ; sinon refus.
      if (op.kind === 'create' && err instanceof ApiError && err.code === 'ALREADY_EXISTS') {
        const { data } = await client.get<Stored>(`/reservations/${encodeURIComponent(id)}`);
        if (sameBooking(data.reservation, op.booking))
          return { revision: data.version, ours: true };
      }
      throw err;
    }
  };

  return {
    async load(): Promise<LoadResult> {
      let server: Known;
      try {
        server = await readServer();
      } catch (err) {
        const session = err instanceof ApiError && err.kind === 'session';
        return {
          ok: false,
          raw: null,
          server: true,
          message: session
            ? 'Session expirée : reconnectez-vous pour accéder aux données du serveur.'
            : 'Serveur injoignable : données indisponibles.',
          details: [],
        };
      }
      const data: Data = { settings: server.settings, bookings: server.bookings };
      const report = validateData(data);
      if (report.errors.length)
        return {
          ok: false,
          raw: null,
          server: true,
          message: 'Données du serveur illisibles par cette version de l’application.',
          details: report.errors,
        };
      known = server;
      return { ok: true, data, from: SCHEMA_VERSION, raw: null };
    },

    async save(data: Data): Promise<SaveResult> {
      if (!known) return { ok: false, conflict: false, message: 'Données non chargées.' };
      const k = known;
      saving = true;
      let applied = 0;
      let notice: string | undefined;
      const partial = (failure: Failure): SaveResult =>
        applied
          ? {
              ...failure,
              message: failure.message + PARTIAL_SAVE,
              current: { settings: k.settings, bookings: k.bookings },
            }
          : failure;
      try {
        for (const op of planSettings(k.settings, data.settings)) {
          try {
            k.version = await sendSettings(op, k.version);
          } catch (err) {
            return partial(saveFailure(err));
          }
          k.settings = op.apply(k.settings);
          applied++;
        }
        for (const op of planBookings(k.bookings, data.bookings)) {
          let sent: Awaited<ReturnType<typeof sendBooking>>;
          try {
            sent = await sendBooking(op, k);
          } catch (err) {
            return partial(bookingFailure(err));
          }
          const id = op.kind === 'delete' ? op.id : op.booking.id;
          if (sent.revision === null) k.revisions.delete(id);
          else k.revisions.set(id, sent.revision);
          // Chaque écriture de cette page incrémente le compteur du planning : elle n'est pas
          // prise pour une modification faite ailleurs (D3).
          if (sent.ours) k.planning++;
          notice = sent.notice ?? notice;
          k.bookings = applyBooking(k.bookings, op);
          applied++;
        }
        k.settings = data.settings;
        k.bookings = data.bookings;
        return notice ? { ok: true, notice } : { ok: true };
      } finally {
        saving = false;
      }
    },

    // Aucune donnée dans le navigateur : les modifications faites ailleurs sont repérées par la
    // surveillance du serveur (versions).
    subscribe: () => () => {},
    versions: () => (saving || !known ? null : { config: known.version, planning: known.planning }),
  };
}

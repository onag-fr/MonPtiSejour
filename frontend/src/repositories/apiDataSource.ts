import type { Data } from '@monptisejour/shared/dataContent';
import type { AccommodationOption, PlatformConfig, Settings } from '@monptisejour/shared/settings';
import { validateData } from '@monptisejour/shared/validation';
import { ApiError, type ApiClient } from '../api/client';
import {
  bytesDataUrl,
  dataUrlBytes,
  type PlannedOperation,
  planSettings,
  settingsFromBootstrap,
} from '../api/settingsSync';
import type { DataRepository, LoadResult, SaveResult } from './dataRepository';
import type { DataSource } from './dataSource';

type BootstrapBody = {
  version: number;
  settings: Record<string, unknown> & { logoContentType: string | null };
  platforms: PlatformConfig[];
  options: AccommodationOption[];
};

/** Source de données du mode `api` : version de la configuration exposée (décision D5). */
export type ApiDataSource = DataSource & {
  /** Version de la configuration connue ; null avant chargement ou pendant un enregistrement. */
  version(): number | null;
};

export const PARTIAL_SAVE =
  ' Une partie des modifications a été enregistrée ; enregistrez à nouveau pour terminer.';

/** Message d'un échec d'enregistrement sur le serveur, sans donnée technique. */
export function saveFailure(err: unknown): Omit<Extract<SaveResult, { ok: false }>, 'current'> {
  const fail = (message: string, conflict = false) => ({ ok: false as const, conflict, message });
  if (!(err instanceof ApiError))
    return fail('Serveur injoignable : enregistrement impossible pour le moment.');
  switch (err.kind) {
    case 'session':
      return {
        ...fail('Session expirée : reconnectez-vous, puis cliquez sur « Réessayer ».'),
        retryAfterLogin: true,
      };
    case 'forbidden':
      return fail('Accès refusé : ce compte n’est pas autorisé à modifier les paramètres.');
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

/**
 * Copie conservée dans le navigateur : sans le logo, qui reste sur le serveur. Le logo, encodé en
 * texte (2 Mo → près de 2,8 millions de caractères), dépasserait le quota du stockage du
 * navigateur ; la copie ne sert qu'à valider les réservations, le logo n'y est jamais relu.
 */
const localCopy = (d: Data): Data => ({
  settings: { ...d.settings, logo: '' },
  bookings: d.bookings,
});

/**
 * Source du mode `api` (V0.4.2.0, décisions D2 à D4) : paramètres lus et enregistrés sur le
 * serveur, réservations conservées dans le navigateur (dépôt sous une clé distincte) jusqu'en
 * 0.4.3. Le dépôt garde aussi une copie des paramètres du serveur, pour valider les réservations
 * avec les mêmes règles qu'aujourd'hui ; les données combinées sont validées au chargement.
 */
export function apiDataSource(client: ApiClient, repository: DataRepository): ApiDataSource {
  let known: { version: number; settings: Settings } | null = null;
  let saving = false;

  const readServer = async () => {
    const { data } = await client.get<BootstrapBody>('/bootstrap');
    let logo = '';
    if (data.settings.logoContentType)
      try {
        const res = await client.request<Uint8Array>('GET', '/assets/logo', { binary: true });
        logo = bytesDataUrl(data.settings.logoContentType, res.data);
      } catch (err) {
        if (!(err instanceof ApiError && err.kind === 'notFound')) throw err;
      }
    return { version: data.version, settings: settingsFromBootstrap(data, logo) };
  };

  /** Envoie une opération avec la version connue ; retourne la nouvelle version. */
  const send = async (op: PlannedOperation, version: number) => {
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

  return {
    async load(): Promise<LoadResult> {
      let server: Awaited<ReturnType<typeof readServer>>;
      try {
        server = await readServer();
      } catch (err) {
        const session = err instanceof ApiError && err.kind === 'session';
        return {
          ok: false,
          raw: null,
          server: true,
          message: session
            ? 'Session expirée : reconnectez-vous pour accéder aux paramètres du serveur.'
            : 'Serveur injoignable : paramètres indisponibles.',
          details: [],
        };
      }
      const local = repository.load();
      if (!local.ok) return local;
      const data: Data = { settings: server.settings, bookings: local.data.bookings };
      const report = validateData(data);
      if (report.errors.length)
        return {
          ok: false,
          raw: local.raw,
          message:
            'Les réservations de ce navigateur ne correspondent plus aux paramètres du serveur.',
          details: report.errors,
        };
      known = server;
      return { ok: true, data, from: local.from, raw: local.raw };
    },

    async save(data: Data): Promise<SaveResult> {
      if (!known) return { ok: false, conflict: false, message: 'Paramètres non chargés.' };
      saving = true;
      try {
        let applied = 0;
        for (const op of planSettings(known.settings, data.settings)) {
          try {
            const version = await send(op, known.version);
            known = { version, settings: op.apply(known.settings) };
            applied++;
          } catch (err) {
            const failure = saveFailure(err);
            if (!applied) return failure;
            const current = { settings: known.settings, bookings: data.bookings };
            repository.save(localCopy(current));
            return { ...failure, message: failure.message + PARTIAL_SAVE, current };
          }
        }
        known = { version: known.version, settings: data.settings };
        return repository.save(localCopy(data));
      } finally {
        saving = false;
      }
    },

    subscribe: (listener) => repository.subscribe(listener),
    version: () => (saving ? null : (known?.version ?? null)),
  };
}

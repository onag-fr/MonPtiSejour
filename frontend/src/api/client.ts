/**
 * Client de l'API `/api/v1` (V0.4.1.0, API_SPECIFICATION.md) sans dépendance : `fetch` de même
 * origine (session Easy Auth par cookie), en-tête anti-CSRF du backend, versions par ETag et
 * If-Match (ADR-039), erreurs RFC 9457 traduites en une erreur typée.
 *
 * Session expirée (401) : une tentative silencieuse de renouvellement (`/.auth/refresh`, Easy
 * Auth), puis la requête est rejouée une fois ; sinon erreur `session` (ADR-065, décision D4).
 * Aucune réponse ni saisie n'est conservée durablement par le client.
 */

/** En-tête exigé par le backend pour les écritures (security.ts). */
export const CLIENT_HEADER = 'x-monptisejour-request';
export const API_BASE = '/api/v1';
export const REFRESH_PATH = '/.auth/refresh';
export const LOGIN_PATH = '/.auth/login/aad';

export type ApiErrorKind =
  | 'session'
  | 'forbidden'
  | 'maintenance'
  | 'conflict'
  | 'overlap'
  | 'invalid'
  | 'notFound'
  | 'unavailable'
  | 'network';

export type ProblemConflict = {
  id: string;
  start: string;
  end: string;
  arrival: string;
  departure: string;
};

/** Erreur d'API : catégorie, statut et code stables, détail sans donnée technique. */
export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number,
    readonly code: string,
    readonly detail?: string,
    readonly conflicts?: ProblemConflict[],
    readonly issues?: string[],
  ) {
    super(detail ?? code);
  }
}

/** Catégorie d'une réponse en erreur (statut et code RFC 9457). */
export function errorKind(status: number, code: string): ApiErrorKind {
  if (status === 401) return 'session';
  if (status === 403) return 'forbidden';
  if (status === 503) return code === 'MAINTENANCE' ? 'maintenance' : 'unavailable';
  if (status === 412 || status === 428) return 'conflict';
  if (status === 409) return code === 'OVERLAP' ? 'overlap' : 'conflict';
  if (status === 404) return 'notFound';
  if (status >= 400 && status < 500) return 'invalid';
  return 'unavailable';
}

/** Version portée par un ETag `"<n>"` ; null si absent ou d'une autre forme. */
export function etagVersion(etag: string | null): number | null {
  const m = /^"(\d{1,15})"$/.exec(etag?.trim() ?? '');
  return m ? Number(m[1]) : null;
}

export type RequestOptions = {
  /** Corps JSON. */
  body?: unknown;
  /** Version attendue (If-Match). */
  ifMatch?: number;
  /** Corps binaire et son type (logo, V0.4.2.0), à la place d'un corps JSON. */
  raw?: { data: Uint8Array; type: string };
  /** Réponse binaire attendue (logo, V0.4.2.0 ; téléchargement d'une sauvegarde, V0.4.5.0). */
  binary?: boolean;
  /**
   * En-têtes propres à un point d'accès (V0.4.5.0 : confirmation d'un import, `X-Backup-Sha256`
   * et `X-Accept-Warnings`) ; sans effet sur les en-têtes du client (anti-CSRF, If-Match).
   */
  headers?: Record<string, string>;
};

export type ApiResponse<T> = { data: T; version: number | null; status: number };

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

async function problemOf(res: Response): Promise<ApiError> {
  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    // corps absent ou illisible
  }
  const code = typeof body.code === 'string' ? body.code : `HTTP_${res.status}`;
  return new ApiError(
    errorKind(res.status, code),
    res.status,
    code,
    typeof body.detail === 'string' ? body.detail : undefined,
    Array.isArray(body.conflicts) ? (body.conflicts as ProblemConflict[]) : undefined,
    Array.isArray(body.issues) ? (body.issues as string[]) : undefined,
  );
}

export type ApiClient = {
  request<T>(method: string, path: string, options?: RequestOptions): Promise<ApiResponse<T>>;
  get<T>(path: string): Promise<ApiResponse<T>>;
};

export function createApiClient(fetchImpl: Fetch = (i, init) => fetch(i, init)): ApiClient {
  const send = async (method: string, path: string, o: RequestOptions) => {
    const headers: Record<string, string> = {
      ...o.headers,
      Accept: 'application/json',
      [CLIENT_HEADER]: '1',
    };
    if (o.body !== undefined) headers['Content-Type'] = 'application/json';
    if (o.raw) headers['Content-Type'] = o.raw.type;
    if (o.ifMatch !== undefined) headers['If-Match'] = `"${o.ifMatch}"`;
    try {
      return await fetchImpl(API_BASE + path, {
        method,
        headers,
        credentials: 'same-origin',
        cache: 'no-store',
        body: o.raw
          ? new Blob([o.raw.data as Uint8Array<ArrayBuffer>], { type: o.raw.type })
          : o.body === undefined
            ? undefined
            : JSON.stringify(o.body),
      });
    } catch {
      throw new ApiError('network', 0, 'NETWORK');
    }
  };
  const refresh = async () => {
    try {
      const res = await fetchImpl(REFRESH_PATH, { credentials: 'same-origin', cache: 'no-store' });
      return res.ok;
    } catch {
      return false;
    }
  };
  const request = async <T>(
    method: string,
    path: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> => {
    let res = await send(method, path, options);
    if (res.status === 401 && (await refresh())) res = await send(method, path, options);
    if (!res.ok) throw await problemOf(res);
    const data = (
      res.status === 204
        ? undefined
        : options.binary
          ? new Uint8Array(await res.arrayBuffer())
          : await res.json()
    ) as T;
    return { data, version: etagVersion(res.headers.get('ETag')), status: res.status };
  };
  return { request, get: (path) => request('GET', path) };
}

/** Adresse de connexion, avec retour à la page donnée (chemin local uniquement). */
export const loginUrl = (returnPath: string) =>
  `${LOGIN_PATH}?post_login_redirect_uri=${encodeURIComponent(
    returnPath.startsWith('/') && !returnPath.startsWith('//') ? returnPath : '/',
  )}`;

/**
 * FixedLink API client
 *
 * A typed wrapper over `/api/v1` with no dependencies, for anything that is not
 * the app itself. The extension is the first caller.
 *
 * It does not know how a token was obtained. `getToken` is asked on every call
 * so a caller holding a refreshable OAuth token can renew it without the client
 * knowing OAuth exists, and a caller holding an API key can return a constant.
 */

import type {
  ApiErrorBody,
  CreateLinkRequest,
  Domain,
  Link,
  LinkAnalytics,
  LinkList,
  ListLinksQuery,
  QrImage,
  QrOptions,
  UpdateLinkRequest,
} from './types.js';

export * from './types.js';

export interface ApiClientOptions {
  /** Origin of the deployment, no trailing slash. */
  baseUrl: string;
  /** Called per request, so a token can be refreshed between them. */
  getToken: () => string | Promise<string>;
  fetch?: typeof globalThis.fetch;
}

/**
 * A non-2xx from the API, carrying the code the server chose.
 *
 * `code` is what a caller should branch on. The message is written for a person
 * and is the one thing worth showing them.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }

  /** The caller's token is missing, expired or revoked. */
  get isAuthFailure(): boolean {
    return this.status === 401 || this.status === 403;
  }

  /** The account's plan does not include this. */
  get isUpgradeRequired(): boolean {
    return this.status === 402;
  }

  /** The link, domain or rule is not there, or belongs to somebody else. */
  get isNotFound(): boolean {
    return this.status === 404;
  }
}

export function createApiClient({ baseUrl, getToken, fetch = globalThis.fetch }: ApiClientOptions) {
  const root = `${baseUrl.replace(/\/+$/, '')}/api/v1`;

  async function send(path: string, init: RequestInit = {}): Promise<Response> {
    // Outside the try on purpose. A caller with no token throws here, and that
    // is an authentication problem, not a network one; catching it below would
    // report a reachable server as unreachable.
    const token = await getToken();

    try {
      return await fetch(`${root}${path}`, {
        ...init,
        headers: {
          authorization: `Bearer ${token}`,
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...init.headers,
        },
      });
    } catch {
      /**
       * A refused connection and a blocked cross-origin request arrive as the
       * same `TypeError`, reported as "NetworkError when attempting to fetch
       * resource", which names neither the address nor the reason. Both are
       * answered by checking the same thing, so the message says which address
       * was tried and what to look at.
       */
      throw new ApiError(
        0,
        'UNREACHABLE',
        `Could not reach ${new URL(root).origin}. Check it is running and serving the current build.`
      );
    }
  }

  /** Turn a failed response into an ApiError. Only called for non-2xx. */
  async function fail(response: Response): Promise<never> {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;

    // A body-less failure still has to become an ApiError, or a caller's
    // `catch` sees a JSON parse error and reports the wrong thing.
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'UNKNOWN',
      body?.error?.message ?? `Request failed with ${response.status}.`
    );
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await send(path, init);

    if (response.status === 204) return undefined as T;
    if (!response.ok) return fail(response);

    // Kept lenient: a 200 with no body becomes null rather than a parse error.
    return (await response.json().catch(() => null)) as T;
  }

  /**
   * For the one endpoint that answers with a file rather than JSON. The error
   * envelope is still JSON, so failures go through the same path.
   */
  async function requestBinary(path: string): Promise<QrImage> {
    const response = await send(path);

    if (!response.ok) return fail(response);

    return {
      contentType: response.headers.get('content-type') ?? 'application/octet-stream',
      body: await response.arrayBuffer(),
    };
  }

  function query(params: object): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
    }
    const rendered = search.toString();
    return rendered ? `?${rendered}` : '';
  }

  const linkPath = (id: string) => `/links/${encodeURIComponent(id)}`;

  return {
    listLinks: (params: ListLinksQuery = {}) => request<LinkList>(`/links${query(params)}`),

    createLink: (body: CreateLinkRequest) =>
      request<Link>('/links', { method: 'POST', body: JSON.stringify(body) }),

    getLink: (id: string) => request<Link>(linkPath(id)),

    updateLink: (id: string, body: UpdateLinkRequest) =>
      request<Link>(linkPath(id), { method: 'PATCH', body: JSON.stringify(body) }),

    deleteLink: (id: string) => request<void>(linkPath(id), { method: 'DELETE' }),

    getLinkAnalytics: (id: string, params: { range?: string } = {}) =>
      request<LinkAnalytics>(`${linkPath(id)}/analytics${query(params)}`),

    getLinkQr: (id: string, options: QrOptions = {}) =>
      requestBinary(`${linkPath(id)}/qr${query(options)}`),

    listDomains: () => request<{ data: Domain[] }>('/domains'),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

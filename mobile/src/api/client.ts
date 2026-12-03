import { getBaseUrl } from '@/store/settings';
import { hostOf } from '@/utils/url';

export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'parse' | 'config';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }

  get isNotFound(): boolean {
    return this.kind === 'http' && this.status === 404;
  }

  get isConnectivity(): boolean {
    return this.kind === 'network' || this.kind === 'timeout';
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  timeoutMs?: number;
  baseUrl?: string;
  signal?: AbortSignal;
};

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, timeoutMs = 15000, signal } = options;
  let base: string;
  try {
    base = options.baseUrl ?? getBaseUrl();
  } catch (e) {
    throw new ApiError('config', (e as Error).message);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    if (signal?.aborted) throw new ApiError('network', 'Request cancelled.');
    if (controller.signal.aborted) {
      throw new ApiError('timeout', `The server at ${hostOf(base)} took too long to respond.`);
    }
    throw new ApiError(
      'network',
      `Can't reach the QA Agent server at ${hostOf(base)}. Check that it is running and reachable from this device.`,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  const text = await response.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (response.ok) throw new ApiError('parse', 'The server returned an unexpected response.', response.status);
    }
  }

  if (!response.ok) {
    const serverMessage =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null;
    throw new ApiError('http', serverMessage ?? `Request failed (HTTP ${response.status}).`, response.status);
  }

  return data as T;
}

/** Resolve a server-relative path such as `/files/...` against the configured server. */
export function serverUrl(path: string, base: string = getBaseUrl()): string {
  const clean = path.replace(/\\/g, '/');
  if (/^https?:\/\//i.test(clean)) return clean;
  const queryIndex = clean.indexOf('?');
  const pathPart = queryIndex >= 0 ? clean.slice(0, queryIndex) : clean;
  const query = queryIndex >= 0 ? clean.slice(queryIndex) : '';
  const encoded = pathPart
    .split('/')
    .map((segment) => (segment ? encodeURIComponent(decodeURIComponentSafe(segment)) : segment))
    .join('/');
  return `${base}${encoded.startsWith('/') ? '' : '/'}${encoded}${query}`;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Build a `/files/<path>` URL for an OUTPUT_DIR-relative screenshot path, if servable. */
export function fileUrlForRelativePath(relPath: string | null | undefined): string | null {
  if (!relPath) return null;
  const clean = relPath.replace(/\\/g, '/');
  if (/^[a-zA-Z]:\//.test(clean) || clean.startsWith('/')) return null;
  return serverUrl(`/files/${clean}`);
}

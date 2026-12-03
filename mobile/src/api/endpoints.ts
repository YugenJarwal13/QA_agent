import { request, serverUrl } from './client';
import type {
  AnalyzeResponse,
  JobStatusResponse,
  Job,
  LLMProviderId,
  PageRecord,
  RunPayload,
  RunResponse,
  ServerConfig,
  SessionDetail,
  SessionsResponse,
} from './types';

const enc = encodeURIComponent;

export const api = {
  serverConfig: (baseUrl?: string) =>
    request<ServerConfig>('/api/server-config', { baseUrl, timeoutMs: 8000 }),

  updatePoolSize: (poolSize: number) =>
    request<{ pool_size: number }>('/api/server-config', { method: 'PATCH', body: { pool_size: poolSize } }),

  startRun: (payload: RunPayload) =>
    request<RunResponse>('/api/run', { method: 'POST', body: payload, timeoutMs: 30000 }),

  jobStatus: (jobId: string) => request<JobStatusResponse>(`/api/status/${enc(jobId)}`),

  stopJob: (jobId: string) =>
    request<{ job_id: string; status: string }>(`/api/stop/${enc(jobId)}`, { method: 'POST' }),

  jobs: () => request<{ jobs: Job[] }>('/api/jobs'),

  sessions: (params: { limit?: number; offset?: number; domain?: string } = {}) => {
    const q = new URLSearchParams();
    q.set('limit', String(params.limit ?? 50));
    q.set('offset', String(params.offset ?? 0));
    if (params.domain) q.set('domain', params.domain);
    return request<SessionsResponse>(`/api/sessions?${q.toString()}`);
  },

  session: (domain: string, sessionId: string) =>
    request<SessionDetail>(`/api/session/${enc(domain)}/${enc(sessionId)}`),

  analyze: (domain: string, sessionId: string, opts: { provider?: LLMProviderId; model?: string } = {}) =>
    request<AnalyzeResponse>(`/api/session/${enc(domain)}/${enc(sessionId)}/analyze`, {
      method: 'POST',
      body: { ...(opts.provider ? { provider: opts.provider } : {}), ...(opts.model ? { model: opts.model } : {}) },
      timeoutMs: 240000,
    }),

  /**
   * The per-page records are only persisted in the JSON report, which
   * `/files/<report>.json` serves as `<pre>`-wrapped, HTML-escaped JSON.
   */
  pages: async (jsonReportPath: string, signal?: AbortSignal): Promise<PageRecord[]> => {
    const res = await fetch(serverUrl(jsonReportPath), { signal });
    if (!res.ok) throw new Error(`Report unavailable (HTTP ${res.status}).`);
    const html = await res.text();
    const match = html.match(/<pre>([\s\S]*)<\/pre>/);
    if (!match?.[1]) throw new Error('Report format not recognised.');
    const report = JSON.parse(unescapeHtml(match[1])) as { pages?: PageRecord[] };
    return Array.isArray(report.pages) ? report.pages : [];
  },
};

function unescapeHtml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export const pageUrls = {
  aiReport: (domain: string, sessionId: string, print = false) =>
    serverUrl(`/session/${enc(domain)}/${enc(sessionId)}/ai-report${print ? '?print=1' : ''}`),
  file: (path: string) => serverUrl(path),
};

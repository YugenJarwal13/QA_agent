import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSettings } from '@/store/settings';
import { ApiError } from './client';
import { api } from './endpoints';
import type { Finding, Job, LLMProviderId, RunPayload, SessionDetail, SessionSummary } from './types';

export const queryKeys = {
  serverConfig: (base: string | null) => ['serverConfig', base] as const,
  jobs: (base: string | null) => ['jobs', base] as const,
  sessions: (base: string | null, limit: number) => ['sessions', base, limit] as const,
  session: (base: string | null, domain: string, id: string) => ['session', base, domain, id] as const,
  pages: (base: string | null, domain: string, id: string) => ['pages', base, domain, id] as const,
};

const useBase = () => useSettings((s) => s.baseUrl);

const retryPolicy = (failureCount: number, error: unknown) => {
  if (error instanceof ApiError && (error.kind === 'http' || error.kind === 'config')) return false;
  return failureCount < 2;
};

export function useServerConfig() {
  const base = useBase();
  return useQuery({
    queryKey: queryKeys.serverConfig(base),
    queryFn: () => api.serverConfig(),
    enabled: !!base,
    retry: retryPolicy,
    staleTime: 30_000,
  });
}

export const isActiveJob = (job: Job) => job.status === 'running' || job.status === 'queued';

export function useJobs() {
  const base = useBase();
  return useQuery({
    queryKey: queryKeys.jobs(base),
    queryFn: async () => (await api.jobs()).jobs,
    enabled: !!base,
    retry: retryPolicy,
    refetchInterval: (query) => (query.state.data?.some(isActiveJob) ? 3000 : 15000),
  });
}

export function useSessions(limit = 200) {
  const base = useBase();
  return useQuery({
    queryKey: queryKeys.sessions(base, limit),
    queryFn: () => api.sessions({ limit }),
    enabled: !!base,
    retry: retryPolicy,
    staleTime: 10_000,
  });
}

export function useSession(domain: string, sessionId: string) {
  const base = useBase();
  return useQuery({
    queryKey: queryKeys.session(base, domain, sessionId),
    queryFn: () => api.session(domain, sessionId),
    enabled: !!base && !!domain && !!sessionId,
    retry: retryPolicy,
    staleTime: 60_000,
  });
}

export function useSessionPages(domain: string, sessionId: string, jsonReport: string | undefined) {
  const base = useBase();
  return useQuery({
    queryKey: queryKeys.pages(base, domain, sessionId),
    queryFn: ({ signal }) => api.pages(jsonReport as string, signal),
    enabled: !!base && !!jsonReport,
    retry: 1,
    staleTime: 5 * 60_000,
  });
}

export type FindingRef = {
  key: string;
  finding: Finding;
  index: number;
  session: Pick<SessionSummary, 'session_id' | 'domain' | 'start_time'>;
};

/** Loads the latest `count` session reports and flattens their findings. */
export function useRecentFindings(sessions: SessionSummary[] | undefined, count: number) {
  const base = useBase();
  const targets = useMemo(() => (sessions ?? []).slice(0, count), [sessions, count]);
  const results = useQueries({
    queries: targets.map((s) => ({
      queryKey: queryKeys.session(base, s.domain, s.session_id),
      queryFn: () => api.session(s.domain, s.session_id),
      enabled: !!base,
      retry: retryPolicy,
      staleTime: 60_000,
    })),
  });

  const dataStamp = results.map((r) => r.dataUpdatedAt).join(',');
  const findings = useMemo(() => {
    const out: FindingRef[] = [];
    results.forEach((r) => {
      const detail = r.data as SessionDetail | undefined;
      if (!detail) return;
      detail.findings.forEach((finding, index) => {
        out.push({
          key: `${detail.domain}/${detail.session_id}/${index}`,
          finding,
          index,
          session: { session_id: detail.session_id, domain: detail.domain, start_time: detail.start_time },
        });
      });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataStamp]);

  return {
    findings,
    isLoading: results.some((r) => r.isLoading),
    isFetching: results.some((r) => r.isFetching),
    errorCount: results.filter((r) => r.isError).length,
    loadedSessions: results.filter((r) => r.data).length,
    totalSessions: targets.length,
    refetch: () => Promise.all(results.map((r) => r.refetch())),
  };
}

export function useStartRun() {
  const qc = useQueryClient();
  const base = useBase();
  return useMutation({
    mutationFn: (payload: RunPayload) => api.startRun(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.jobs(base) });
    },
  });
}

export function useStopJob() {
  const qc = useQueryClient();
  const base = useBase();
  return useMutation({
    mutationFn: (jobId: string) => api.stopJob(jobId),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.jobs(base) });
    },
  });
}

export function useAnalyzeSession(domain: string, sessionId: string) {
  const qc = useQueryClient();
  const base = useBase();
  return useMutation({
    mutationFn: (opts: { provider?: LLMProviderId; model?: string }) => api.analyze(domain, sessionId, opts),
    onSuccess: (res) => {
      qc.setQueryData<SessionDetail>(queryKeys.session(base, domain, sessionId), (prev) =>
        prev ? { ...prev, summary: res.summary } : prev,
      );
      qc.invalidateQueries({ queryKey: queryKeys.session(base, domain, sessionId) });
    },
  });
}

/**
 * The server caches its session listing for 60s unless a `domain` filter is
 * given, in which case it rebuilds (and re-caches) the full list. A filtered
 * request with a non-matching value therefore refreshes the listing cheaply.
 */
export async function bustSessionListCache(): Promise<void> {
  await api.sessions({ domain: '~refresh', limit: 1 }).catch(() => undefined);
}

export function useRefreshAll() {
  const qc = useQueryClient();
  const base = useBase();
  return async () => {
    await bustSessionListCache();
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['jobs', base] }),
      qc.invalidateQueries({ queryKey: ['sessions', base] }),
      qc.invalidateQueries({ queryKey: ['serverConfig', base] }),
    ]);
  };
}

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { api } from '@/api/endpoints';
import { queryKeys, useJobs } from '@/api/queries';
import type { Job, JobStatus } from '@/api/types';
import { navigate } from '@/navigation/navigationRef';
import { useActivity } from '@/store/activity';
import { useRuns } from '@/store/runs';
import { useSettings } from '@/store/settings';
import { isViewingJob, toast } from '@/store/toast';
import { haptic } from '@/utils/haptics';
import { displayUrl } from '@/utils/url';

const FINISHED: JobStatus[] = ['completed', 'stopped', 'failed'];

/**
 * App-wide observer of `/api/jobs`: turns job status transitions into activity
 * entries and in-app banners, and refreshes session data when runs finish.
 */
export function useJobWatcher(): void {
  const { data: jobs } = useJobs();
  const qc = useQueryClient();
  const base = useSettings((s) => s.baseUrl);
  const seen = useRef<Map<string, JobStatus> | null>(null);

  useEffect(() => {
    seen.current = null;
  }, [base]);

  useEffect(() => {
    if (!jobs || !base) return;
    if (seen.current === null) {
      seen.current = new Map(jobs.map((j) => [j.job_id, j.status]));
      return;
    }
    const previous = seen.current;
    for (const job of jobs) {
      const before = previous.get(job.job_id);
      previous.set(job.job_id, job.status);
      if (before === undefined || before === job.status) continue;
      if (!FINISHED.includes(before) && FINISHED.includes(job.status)) {
        void onJobFinished(job, base, qc);
      }
    }
  }, [jobs, base, qc]);
}

function targetLabel(job: Job): string {
  const run = useRuns.getState().runs[job.job_id];
  if (run?.urls[0]) return displayUrl(run.urls[0]);
  return job.domain ?? `Job ${job.job_id}`;
}

async function onJobFinished(job: Job, base: string, qc: ReturnType<typeof useQueryClient>) {
  const record = useActivity.getState().record;
  const inAppBanners = useSettings.getState().inAppBanners && !isViewingJob(job.job_id);
  const label = targetLabel(job);

  if (job.status === 'failed') {
    const added = record({
      id: `run_failed:${job.job_id}`,
      type: 'run_failed',
      title: `Run failed · ${label}`,
      detail: job.error ?? undefined,
      baseUrl: base,
      jobId: job.job_id,
      domain: job.domain ?? undefined,
    });
    if (added && inAppBanners) {
      haptic('error');
      toast({
        tone: 'error',
        title: 'Test run failed',
        message: label,
        action: { label: 'View', onPress: () => navigate('Monitor', { jobId: job.job_id }) },
      });
    }
    return;
  }

  const stopped = job.status === 'stopped';
  const added = record({
    id: `run_finished:${job.job_id}`,
    type: stopped ? 'run_stopped' : 'run_completed',
    title: `${stopped ? 'Run stopped' : 'Run completed'} · ${label}`,
    detail: `${job.total_findings} finding${job.total_findings === 1 ? '' : 's'} across ${job.pages_tested} page${job.pages_tested === 1 ? '' : 's'}`,
    baseUrl: base,
    jobId: job.job_id,
    domain: job.domain ?? undefined,
    sessionId: job.session_id ?? undefined,
  });

  if (job.domain) {
    // A domain-filtered listing makes the server rebuild its 60s session cache.
    await api.sessions({ domain: job.domain, limit: 1 }).catch(() => undefined);
  }
  await qc.invalidateQueries({ queryKey: ['sessions', base] });

  if (added && inAppBanners && job.domain && job.session_id) {
    haptic('success');
    const domain = job.domain;
    const sessionId = job.session_id;
    toast({
      tone: stopped ? 'warning' : 'success',
      title: stopped ? 'Test run stopped' : 'Test run completed',
      message: `${label} · ${job.total_findings} finding${job.total_findings === 1 ? '' : 's'}`,
      action: { label: 'Open', onPress: () => navigate('Session', { domain, sessionId }) },
    });
  }

  if (job.domain && job.session_id) {
    try {
      const detail = await qc.fetchQuery({
        queryKey: queryKeys.session(base, job.domain, job.session_id),
        queryFn: () => api.session(job.domain as string, job.session_id as string),
      });
      const critical = detail.findings_by_severity.critical ?? 0;
      if (critical > 0) {
        record({
          id: `critical:${job.job_id}`,
          type: 'critical_findings',
          title: `${critical} critical finding${critical === 1 ? '' : 's'} · ${label}`,
          detail: detail.findings.find((f) => f.severity === 'critical')?.title,
          baseUrl: base,
          jobId: job.job_id,
          domain: job.domain,
          sessionId: job.session_id,
        });
      }
    } catch {
      // Report may not be written yet (e.g. stopped before reporting); ignore.
    }
  }
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LLMProviderId } from '@/api/types';

/** Client-side context for runs started from this device (the jobs API only reports a domain). */
export type TrackedRun = {
  jobId: string;
  baseUrl: string;
  urls: string[];
  mode: 'focused' | 'explore';
  source: 'quick' | 'studio';
  browsers: string[];
  categories: string[];
  instructions?: string;
  provider?: LLMProviderId;
  model?: string;
  maxPages?: number;
  startedAt: number;
};

type RunsState = {
  runs: Record<string, TrackedRun>;
  addRun: (run: TrackedRun) => void;
};

const MAX_TRACKED = 150;

export const useRuns = create<RunsState>()(
  persist(
    (set) => ({
      runs: {},
      addRun: (run) =>
        set((s) => {
          const next = { ...s.runs, [run.jobId]: run };
          const ids = Object.values(next).sort((a, b) => b.startedAt - a.startedAt).map((r) => r.jobId);
          for (const id of ids.slice(MAX_TRACKED)) delete next[id];
          return { runs: next };
        }),
    }),
    { name: 'qa-agent.runs.v1', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

/**
 * Expected page loads for determinate progress. Only knowable for focused runs:
 * each URL is loaded once per browser.
 */
export function expectedPageVisits(run: TrackedRun | undefined): number | null {
  if (!run || run.mode !== 'focused') return null;
  return run.urls.length * Math.max(1, run.browsers.length);
}

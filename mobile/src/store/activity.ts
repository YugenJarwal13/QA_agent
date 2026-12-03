import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useSettings, type ActivityPreferences } from './settings';

export type ActivityType =
  | 'run_started'
  | 'run_completed'
  | 'run_stopped'
  | 'run_failed'
  | 'critical_findings'
  | 'analysis_completed'
  | 'analysis_failed';

export type ActivityEvent = {
  id: string;
  type: ActivityType;
  title: string;
  detail?: string;
  at: number;
  baseUrl: string;
  jobId?: string;
  domain?: string;
  sessionId?: string;
  read: boolean;
};

const PREF_FOR_TYPE: Record<ActivityType, keyof ActivityPreferences> = {
  run_started: 'runStarted',
  run_completed: 'runFinished',
  run_stopped: 'runFinished',
  run_failed: 'runFailed',
  critical_findings: 'criticalFindings',
  analysis_completed: 'analysis',
  analysis_failed: 'analysis',
};

type ActivityState = {
  events: ActivityEvent[];
  record: (event: Omit<ActivityEvent, 'read' | 'at'> & { at?: number }) => boolean;
  markAllRead: () => void;
  markRead: (id: string) => void;
  clear: () => void;
};

const MAX_EVENTS = 300;

export const useActivity = create<ActivityState>()(
  persist(
    (set, get) => ({
      events: [],
      record: (event) => {
        const prefs = useSettings.getState().activity;
        if (!prefs[PREF_FOR_TYPE[event.type]]) return false;
        if (get().events.some((e) => e.id === event.id)) return false;
        const entry: ActivityEvent = { ...event, at: event.at ?? Date.now(), read: false };
        set((s) => ({ events: [entry, ...s.events].slice(0, MAX_EVENTS) }));
        return true;
      },
      markAllRead: () => set((s) => ({ events: s.events.map((e) => (e.read ? e : { ...e, read: true })) })),
      markRead: (id) => set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, read: true } : e)) })),
      clear: () => set({ events: [] }),
    }),
    { name: 'qa-agent.activity.v1', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

export function useUnreadCount(): number {
  const baseUrl = useSettings((s) => s.baseUrl);
  return useActivity((s) => s.events.reduce((n, e) => (e.read || e.baseUrl !== baseUrl ? n : n + 1), 0));
}

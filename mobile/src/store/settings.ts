import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LLMProviderId } from '@/api/types';

export type ThemePreference = 'system' | 'light' | 'dark';

export type ActivityPreferences = {
  runStarted: boolean;
  runFinished: boolean;
  runFailed: boolean;
  criticalFindings: boolean;
  analysis: boolean;
};

type SettingsState = {
  baseUrl: string | null;
  recentServers: string[];
  themePreference: ThemePreference;
  haptics: boolean;
  inAppBanners: boolean;
  autoOpenSession: boolean;
  defaultProvider: LLMProviderId;
  defaultModel: string;
  activity: ActivityPreferences;
  setBaseUrl: (url: string) => void;
  disconnect: () => void;
  setThemePreference: (pref: ThemePreference) => void;
  setHaptics: (on: boolean) => void;
  setInAppBanners: (on: boolean) => void;
  setAutoOpenSession: (on: boolean) => void;
  setDefaultProvider: (provider: LLMProviderId) => void;
  setDefaultModel: (model: string) => void;
  setActivityPreference: (key: keyof ActivityPreferences, on: boolean) => void;
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      baseUrl: null,
      recentServers: [],
      themePreference: 'system',
      haptics: true,
      inAppBanners: true,
      autoOpenSession: false,
      defaultProvider: 'omnikey',
      defaultModel: '',
      activity: {
        runStarted: true,
        runFinished: true,
        runFailed: true,
        criticalFindings: true,
        analysis: true,
      },
      setBaseUrl: (url) =>
        set((s) => ({
          baseUrl: url,
          recentServers: [url, ...s.recentServers.filter((u) => u !== url)].slice(0, 5),
        })),
      disconnect: () => set({ baseUrl: null }),
      setThemePreference: (themePreference) => set({ themePreference }),
      setHaptics: (haptics) => set({ haptics }),
      setInAppBanners: (inAppBanners) => set({ inAppBanners }),
      setAutoOpenSession: (autoOpenSession) => set({ autoOpenSession }),
      setDefaultProvider: (defaultProvider) => set({ defaultProvider, defaultModel: '' }),
      setDefaultModel: (defaultModel) => set({ defaultModel }),
      setActivityPreference: (key, on) => set((s) => ({ activity: { ...s.activity, [key]: on } })),
    }),
    {
      name: 'qa-agent.settings.v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);

export function getBaseUrl(): string {
  const url = useSettings.getState().baseUrl;
  if (!url) throw new Error('No QA Agent server is configured.');
  return url;
}

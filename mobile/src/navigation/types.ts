import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Runs: undefined;
  Findings: { severity?: string } | undefined;
  Activity: undefined;
};

export type RootStackParamList = {
  Connect: undefined;
  ChangeServer: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  NewTest: undefined;
  QuickTest: undefined;
  Studio: { presetId?: string } | undefined;
  Monitor: { jobId: string };
  Session: { domain: string; sessionId: string; tab?: SessionTab };
  FindingDetail: { domain: string; sessionId: string; index: number };
  AIReport: { domain: string; sessionId: string };
  ScreenshotViewer: { urls: string[]; index: number; title?: string };
  Settings: undefined;
};

export type SessionTab = 'overview' | 'findings' | 'pages' | 'media' | 'ai';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}

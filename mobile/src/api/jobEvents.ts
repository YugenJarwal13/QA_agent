import { asSeverity } from '@/utils/severity';
import { stripDecoration } from '@/utils/format';
import type { Severity } from './types';
import type { SSEMessage } from './sse';

// Reduces the server's SSE events (log/progress/finding/screenshot/test_step/
// complete/error, emitted by server._QueueWriter) into monitor state.

export type LogLevel = 'info' | 'step' | 'page' | 'finding' | 'warn' | 'error' | 'success' | 'muted';

export type LogEntry = { id: number; text: string; level: LogLevel; severity?: Severity };

export type LiveFinding = { id: number; severity: Severity; title: string };

export type LiveScreenshot = { id: number; url: string; filename: string; timestamp: string };

export type StreamPhase =
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'paused'
  | 'completed'
  | 'stopped'
  | 'failed'
  | 'lost';

export type RunStage = 'starting' | 'planning' | 'testing' | 'reporting' | 'done';

export type RunResult = {
  session_id: string;
  domain: string;
  total_findings: number;
  status: 'completed' | 'stopped' | string;
};

export type JobStreamState = {
  phase: StreamPhase;
  stage: RunStage;
  logs: LogEntry[];
  totalLogs: number;
  findings: LiveFinding[];
  severityCounts: Record<Severity, number>;
  screenshots: LiveScreenshot[];
  pageVisits: number;
  uniquePages: string[];
  currentUrl: string | null;
  currentCategory: string | null;
  categoriesSeen: string[];
  inFinalReport: boolean;
  result: RunResult | null;
  error: string | null;
  reconnectAttempt: number;
  nextId: number;
};

const MAX_LOGS = 1500;

export const initialJobStreamState: JobStreamState = {
  phase: 'connecting',
  stage: 'starting',
  logs: [],
  totalLogs: 0,
  findings: [],
  severityCounts: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
  screenshots: [],
  pageVisits: 0,
  uniquePages: [],
  currentUrl: null,
  currentCategory: null,
  categoriesSeen: [],
  inFinalReport: false,
  result: null,
  error: null,
  reconnectAttempt: 0,
  nextId: 1,
};

export type JobStreamAction =
  | { type: 'events'; events: SSEMessage[] }
  | { type: 'phase'; phase: StreamPhase; reconnectAttempt?: number; error?: string }
  | { type: 'reset' };

function classify(text: string): LogLevel {
  const lower = text.toLowerCase();
  if (/running\s+.+\s+tests/.test(lower)) return 'step';
  if (/✗|\berror:|failed|exception|traceback/.test(lower)) return 'error';
  if (/⚠|\bwarning\b/.test(lower)) return 'warn';
  if (/report saved|summary complete/.test(lower)) return 'success';
  if (/^\s*[=\-]{6,}\s*$/.test(text)) return 'muted';
  return 'info';
}

function parseJson(data: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(data);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));

export function reduceJobStream(state: JobStreamState, action: JobStreamAction): JobStreamState {
  switch (action.type) {
    case 'reset':
      return initialJobStreamState;
    case 'phase': {
      if (isTerminal(state.phase)) return state;
      return {
        ...state,
        phase: action.phase,
        reconnectAttempt: action.reconnectAttempt ?? state.reconnectAttempt,
        error: action.error ?? state.error,
      };
    }
    case 'events':
      return applyEvents(state, action.events);
  }
}

export function isTerminal(phase: StreamPhase): boolean {
  return phase === 'completed' || phase === 'stopped' || phase === 'failed' || phase === 'lost';
}

function applyEvents(prev: JobStreamState, events: SSEMessage[]): JobStreamState {
  const s: JobStreamState = {
    ...prev,
    logs: prev.logs.slice(),
    findings: prev.findings,
    screenshots: prev.screenshots,
    severityCounts: { ...prev.severityCounts },
  };
  let findingsChanged = false;
  let shotsChanged = false;
  const newFindings: LiveFinding[] = [];
  const newShots: LiveScreenshot[] = [];
  const pageSet = new Set(prev.uniquePages);
  const categorySet = new Set(prev.categoriesSeen);

  const pushLog = (text: string, level: LogLevel, severity?: Severity) => {
    s.logs.push({ id: s.nextId++, text, level, severity });
    s.totalLogs += 1;
  };

  for (const { event, data } of events) {
    const payload = parseJson(data);
    switch (event) {
      case 'log': {
        const raw = str(payload.message);
        const text = stripDecoration(raw) || raw.trim();
        if (!text) break;
        if (raw.includes('QA AGENT TEST REPORT')) {
          s.inFinalReport = true;
          s.stage = 'reporting';
        } else if (/report saved|generating results summary/i.test(raw)) {
          s.stage = 'reporting';
        } else if (s.stage === 'starting' && /test plan|ai planner|planning/i.test(raw)) {
          s.stage = 'planning';
        }
        pushLog(text, classify(raw));
        break;
      }
      case 'progress': {
        const url = str(payload.url);
        if (url) {
          s.currentUrl = url;
          s.currentCategory = null;
          pageSet.add(url);
        }
        s.pageVisits += 1;
        if (s.stage !== 'reporting') s.stage = 'testing';
        pushLog(url ? `Testing ${url}` : stripDecoration(str(payload.message)), 'page');
        break;
      }
      case 'test_step': {
        const category = str(payload.category);
        if (category) {
          s.currentCategory = category;
          categorySet.add(category);
        }
        break;
      }
      case 'finding': {
        const severity = asSeverity(str(payload.severity));
        const title = stripDecoration(str(payload.title)) || 'Untitled finding';
        pushLog(title, 'finding', severity);
        // The console reporter re-prints every finding in its final summary;
        // only count findings emitted while pages were being tested.
        if (!s.inFinalReport) {
          s.severityCounts[severity] += 1;
          newFindings.push({ id: s.nextId++, severity, title });
          findingsChanged = true;
        }
        break;
      }
      case 'screenshot': {
        const url = str(payload.url);
        if (url) {
          newShots.push({
            id: s.nextId++,
            url,
            filename: str(payload.filename),
            timestamp: str(payload.timestamp),
          });
          shotsChanged = true;
        }
        break;
      }
      case 'complete': {
        const status = str(payload.status) || 'completed';
        s.result = {
          session_id: str(payload.session_id),
          domain: str(payload.domain),
          total_findings: Number(payload.total_findings ?? 0),
          status,
        };
        s.phase = status === 'stopped' ? 'stopped' : 'completed';
        s.stage = 'done';
        break;
      }
      case 'error': {
        s.error = str(payload.message) || 'The test run failed.';
        s.phase = 'failed';
        s.stage = 'done';
        pushLog(s.error, 'error');
        break;
      }
      default:
        break;
    }
  }

  if (s.logs.length > MAX_LOGS) s.logs = s.logs.slice(s.logs.length - MAX_LOGS);
  if (findingsChanged) s.findings = [...newFindings.reverse(), ...prev.findings];
  if (shotsChanged) s.screenshots = [...prev.screenshots, ...newShots];
  s.uniquePages = pageSet.size === prev.uniquePages.length ? prev.uniquePages : [...pageSet];
  s.categoriesSeen = categorySet.size === prev.categoriesSeen.length ? prev.categoriesSeen : [...categorySet];
  return s;
}

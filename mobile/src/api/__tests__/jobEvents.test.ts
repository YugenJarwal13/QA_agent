import type { SSEMessage } from '../sse';
import { initialJobStreamState, isTerminal, reduceJobStream, type JobStreamState } from '../jobEvents';

const ev = (event: string, data: Record<string, unknown> | string): SSEMessage => ({
  event,
  data: typeof data === 'string' ? data : JSON.stringify(data),
});

const apply = (events: SSEMessage[], state: JobStreamState = initialJobStreamState) =>
  reduceJobStream(state, { type: 'events', events });

describe('reduceJobStream', () => {
  it('tracks pages, categories and stage while testing', () => {
    const s = apply([
      ev('log', { message: '🤖 AI planner: generating test plan' }),
      ev('progress', { url: 'http://site.test/a', message: 'Testing: http://site.test/a' }),
      ev('test_step', { category: 'Keyboard Navigation', message: 'Running Keyboard Navigation tests' }),
      ev('progress', { url: 'http://site.test/b' }),
      ev('progress', { url: 'http://site.test/a' }),
    ]);
    expect(s.stage).toBe('testing');
    expect(s.pageVisits).toBe(3);
    expect(s.uniquePages).toEqual(['http://site.test/a', 'http://site.test/b']);
    expect(s.currentUrl).toBe('http://site.test/a');
    // a new page resets the current category
    expect(s.currentCategory).toBeNull();
    expect(s.categoriesSeen).toEqual(['Keyboard Navigation']);
  });

  it('detects the AI planning stage before any page is tested', () => {
    const s = apply([ev('log', { message: 'Generating test plan with omnikey' })]);
    expect(s.stage).toBe('planning');
  });

  it('counts live findings newest first and ignores the final summary re-print', () => {
    let s = apply([
      ev('finding', { severity: 'HIGH', title: 'Missing CSP header' }),
      ev('finding', { severity: 'medium', title: 'Image without alt' }),
    ]);
    expect(s.severityCounts).toMatchObject({ high: 1, medium: 1 });
    expect(s.findings.map((f) => f.title)).toEqual(['Image without alt', 'Missing CSP header']);

    s = apply(
      [
        ev('log', { message: '==== QA AGENT TEST REPORT ====' }),
        ev('finding', { severity: 'HIGH', title: 'Missing CSP header' }),
      ],
      s,
    );
    expect(s.inFinalReport).toBe(true);
    expect(s.stage).toBe('reporting');
    expect(s.severityCounts.high).toBe(1);
    expect(s.findings).toHaveLength(2);
    // still logged for the console view
    expect(s.logs.filter((l) => l.level === 'finding')).toHaveLength(3);
  });

  it('maps unknown severities to info and tolerates malformed JSON', () => {
    const s = apply([ev('finding', { severity: 'weird', title: '' }), ev('log', 'not json')]);
    expect(s.severityCounts.info).toBe(1);
    expect(s.findings[0]?.title).toBe('Untitled finding');
  });

  it('collects screenshots in arrival order', () => {
    const s = apply([
      ev('screenshot', { url: '/files/a.png', filename: 'a.png', timestamp: 't1' }),
      ev('screenshot', { url: '/files/b.png', filename: 'b.png', timestamp: 't2' }),
      ev('screenshot', { filename: 'no-url.png' }),
    ]);
    expect(s.screenshots.map((x) => x.filename)).toEqual(['a.png', 'b.png']);
  });

  it('finishes as completed or stopped from the complete event', () => {
    const done = apply([ev('complete', { session_id: 's1', domain: 'site.test', total_findings: 7, status: 'completed' })]);
    expect(done.phase).toBe('completed');
    expect(done.stage).toBe('done');
    expect(done.result).toEqual({ session_id: 's1', domain: 'site.test', total_findings: 7, status: 'completed' });

    const stopped = apply([ev('complete', { session_id: 's2', domain: 'd', total_findings: 0, status: 'stopped' })]);
    expect(stopped.phase).toBe('stopped');
  });

  it('marks the run failed on an error event', () => {
    const s = apply([ev('error', { message: 'Browser crashed' })]);
    expect(s.phase).toBe('failed');
    expect(s.error).toBe('Browser crashed');
    expect(s.logs.at(-1)).toMatchObject({ level: 'error', text: 'Browser crashed' });
  });

  it('does not leave a terminal phase on later connection updates', () => {
    const done = apply([ev('complete', { status: 'completed' })]);
    const after = reduceJobStream(done, { type: 'phase', phase: 'reconnecting', reconnectAttempt: 2 });
    expect(after.phase).toBe('completed');
    expect(isTerminal('lost')).toBe(true);
    expect(isTerminal('live')).toBe(false);
  });

  it('records reconnect attempts while live', () => {
    const s = reduceJobStream(initialJobStreamState, { type: 'phase', phase: 'reconnecting', reconnectAttempt: 3 });
    expect(s).toMatchObject({ phase: 'reconnecting', reconnectAttempt: 3 });
    expect(reduceJobStream(s, { type: 'reset' })).toBe(initialJobStreamState);
  });

  it('caps the log buffer at 1500 lines but keeps the total', () => {
    const events = Array.from({ length: 1600 }, (_, i) => ev('log', { message: `line ${i}` }));
    const s = apply(events);
    expect(s.logs).toHaveLength(1500);
    expect(s.totalLogs).toBe(1600);
    expect(s.logs[0]?.text).toBe('line 100');
  });

  it('classifies log levels', () => {
    const s = apply([
      ev('log', { message: 'Running Forms tests' }),
      ev('log', { message: '⚠ Warning: plan validation failed' }),
      ev('log', { message: 'Report saved to qa_report.json' }),
      ev('log', { message: '----------' }),
    ]);
    expect(s.logs.map((l) => l.level)).toEqual(['step', 'error', 'success', 'muted']);
  });
});

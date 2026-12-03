import { formatClock, formatDuration, humanize, pluralize, relativeTime, shortId, stripDecoration } from '../format';
import { asSeverity, highestSeverity, mergeCounts, severityRank, totalOf } from '../severity';
import { displayUrl, hostOf, isInsecureRemote, normalizeBaseUrl, normalizeTargetUrl, pathOf } from '../url';

describe('url utils', () => {
  it('normalises server addresses', () => {
    expect(normalizeBaseUrl(' 192.168.1.20:5000/ ')).toBe('http://192.168.1.20:5000');
    expect(normalizeBaseUrl('https://qa.example.com/base//')).toBe('https://qa.example.com/base');
    expect(normalizeBaseUrl('')).toBeNull();
    expect(normalizeBaseUrl('http://')).toBeNull();
  });

  it('warns only for plain HTTP outside private networks', () => {
    expect(isInsecureRemote('http://qa.example.com')).toBe(true);
    expect(isInsecureRemote('https://qa.example.com')).toBe(false);
    for (const host of ['localhost', '127.0.0.1', '10.0.0.5', '192.168.1.20', '172.16.4.1', '172.31.0.1', 'box.local']) {
      expect(isInsecureRemote(`http://${host}:5000`)).toBe(false);
    }
    expect(isInsecureRemote('http://172.32.0.1')).toBe(true);
  });

  it('normalises target URLs to https', () => {
    expect(normalizeTargetUrl('example.com')).toBe('https://example.com/');
    expect(normalizeTargetUrl('http://site.test/a?b=1')).toBe('http://site.test/a?b=1');
    expect(normalizeTargetUrl('not a url')).toBeNull();
    expect(normalizeTargetUrl('   ')).toBeNull();
    expect(normalizeTargetUrl('hhttp://127.0.0.1:8181/x')).toBeNull();
    expect(normalizeTargetUrl('ftp://site.test')).toBeNull();
    expect(normalizeTargetUrl('localhost:8181/x')).toBe('https://localhost:8181/x');
  });

  it('formats URLs for display', () => {
    expect(hostOf('http://site.test:8181/x')).toBe('site.test:8181');
    expect(displayUrl('https://site.test/')).toBe('site.test');
    expect(pathOf('https://site.test/a/b?q=1')).toBe('/a/b?q=1');
    expect(pathOf('https://site.test')).toBe('/');
  });
});

describe('format utils', () => {
  it('formats durations and clocks', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(59.4)).toBe('59s');
    expect(formatDuration(60)).toBe('1m');
    expect(formatDuration(125)).toBe('2m 5s');
    expect(formatDuration(3725)).toBe('1h 2m');
    expect(formatClock(65_000)).toBe('1:05');
    expect(formatClock(3_725_000)).toBe('1:02:05');
    expect(formatClock(-5)).toBe('0:00');
  });

  it('formats relative time', () => {
    const now = 1_000_000_000_000;
    expect(relativeTime(now - 10_000, now)).toBe('just now');
    expect(relativeTime(now - 5 * 60_000, now)).toBe('5m ago');
    expect(relativeTime(now - 3 * 3_600_000, now)).toBe('3h ago');
    expect(relativeTime(now - 2 * 86_400_000, now)).toBe('2d ago');
    expect(relativeTime(null, now)).toBe('—');
  });

  it('pluralises, humanises and shortens', () => {
    expect(pluralize(1, 'page')).toBe('1 page');
    expect(pluralize(3, 'page')).toBe('3 pages');
    expect(pluralize(2, 'category', 'categories')).toBe('2 categories');
    expect(humanize('max_pages')).toBe('Max Pages');
    expect(shortId('20261124_101500_abcdef')).toBe('20261124');
    expect(shortId('abc')).toBe('abc');
  });

  it('strips console decoration', () => {
    expect(stripDecoration('🔍 Testing: http://x')).toBe('Testing: http://x');
    expect(stripDecoration('→ ✓ Report saved')).toBe('Report saved');
    expect(stripDecoration('plain')).toBe('plain');
  });
});

describe('severity utils', () => {
  it('parses and ranks severities', () => {
    expect(asSeverity('CRITICAL')).toBe('critical');
    expect(asSeverity(undefined)).toBe('info');
    expect(asSeverity('bogus')).toBe('info');
    expect(severityRank('high')).toBeLessThan(severityRank('low'));
  });

  it('merges and summarises counts', () => {
    const a = { critical: 1, high: 0, medium: 2, low: 0, info: 1 };
    const b = { critical: 0, high: 3, medium: 0, low: 1, info: 0 };
    expect(mergeCounts([a, undefined, b])).toEqual({ critical: 1, high: 3, medium: 2, low: 1, info: 1 });
    expect(totalOf(a)).toBe(4);
    expect(totalOf(undefined)).toBe(0);
    expect(highestSeverity(b)).toBe('high');
    expect(highestSeverity({ critical: 0, high: 0, medium: 0, low: 0, info: 0 })).toBeNull();
  });
});

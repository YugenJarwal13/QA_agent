import { normalizeTargetUrl, hostOf } from '@/utils/url';
import type { LLMProviderId, RunPayload } from './types';

export type AuthMode = 'none' | 'form' | 'basic' | 'cookie' | 'header';

export const BROWSER_CATEGORIES = [
  { key: 'test_keyboard', label: 'Keyboard navigation', hint: 'Tab order, focus traps, focus visibility' },
  { key: 'test_mouse', label: 'Mouse interaction', hint: 'Cursors, hover feedback, target size, double-click, context menus' },
  { key: 'test_forms', label: 'Form handling', hint: 'Validation, labels, submission behavior' },
  { key: 'test_accessibility', label: 'Accessibility', hint: 'Alt text, ARIA, contrast, landmarks' },
  { key: 'test_console_errors', label: 'Console errors', hint: 'JavaScript errors and warnings' },
  { key: 'test_network_errors', label: 'Network errors', hint: 'Failed requests, 4xx/5xx, broken images, empty links, mixed content' },
  { key: 'test_wcag_compliance', label: 'WCAG 2.1 AA compliance', hint: 'Extended audit, slower' },
] as const;

export const DEVOPS_CATEGORIES = [
  { key: 'test_api', label: 'API testing', hint: 'Each URL must answer HTTP 200 (Postman collection optional)' },
  { key: 'test_web_security', label: 'Web security headers', hint: 'Missing security headers; OWASP ZAP too when zap-cli is installed' },
  { key: 'run_security', label: 'Security checks', hint: 'bandit and pip-audit on the server project folder' },
  { key: 'run_code_quality', label: 'Code quality', hint: 'ruff and mypy on the server project folder' },
  { key: 'run_health', label: 'Project health', hint: 'Python syntax, key imports and pyproject.toml on the server' },
  { key: 'test_docker', label: 'Docker files', hint: 'Dockerfile (hadolint if installed) and docker-compose.yml checks' },
  { key: 'test_container_security', label: 'Container security', hint: 'Trivy scan of the server project (if installed)' },
  { key: 'test_performance', label: 'Latency benchmark', hint: 'Repeated requests; flags error rate over 5% or p95 over 3 s' },
] as const;

export type BrowserCategoryKey = (typeof BROWSER_CATEGORIES)[number]['key'];
export type DevopsCategoryKey = (typeof DEVOPS_CATEGORIES)[number]['key'];

export const BROWSERS = ['chromium', 'firefox', 'webkit'] as const;
export type BrowserName = (typeof BROWSERS)[number];

export const MODEL_OPTIONS: Record<LLMProviderId, { value: string; label: string }[]> = {
  // Names verified against OmniKey's GET /v1/models catalog. The catalog is long and
  // changes over time, so "Custom model ID" in the picker covers everything else.
  omnikey: [
    { value: 'google/gemma-4-26b-a4b-it:free', label: 'Gemma 4 26B (free)' },
    { value: 'gpt-4o', label: 'gpt-4o' },
    { value: 'openai/gpt-4.1', label: 'GPT-4.1' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { value: 'mistral-large-latest', label: 'Mistral Large' },
  ],
  anthropic: [
    { value: 'claude-sonnet-4-6', label: 'claude-sonnet-4-6' },
    { value: 'claude-opus-4-6', label: 'claude-opus-4-6' },
    { value: 'claude-haiku-4-5-20251001', label: 'claude-haiku-4-5' },
  ],
  openai: [
    { value: 'gpt-4o', label: 'gpt-4o' },
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini' },
    { value: 'gpt-4-turbo', label: 'gpt-4-turbo' },
    { value: 'o1', label: 'o1' },
    { value: 'o1-mini', label: 'o1-mini' },
  ],
};

export const PROVIDERS: { value: LLMProviderId; label: string; keyEnv: string }[] = [
  { value: 'omnikey', label: 'OmniKey', keyEnv: 'OMNIKEY_API_KEY' },
  { value: 'anthropic', label: 'Anthropic', keyEnv: 'ANTHROPIC_API_KEY' },
  { value: 'openai', label: 'OpenAI', keyEnv: 'OPENAI_API_KEY' },
];

export type RunForm = {
  urlsText: string;
  mode: 'focused' | 'explore';
  maxDepth: number;
  maxPages: number;
  sameDomainOnly: boolean;
  ignorePatternsText: string;
  categories: Record<BrowserCategoryKey, boolean>;
  devops: Record<DevopsCategoryKey, boolean>;
  postmanCollection: string;
  locustDuration: number;
  browsers: Record<BrowserName, boolean>;
  headless: boolean;
  viewportWidth: number;
  viewportHeight: number;
  timeoutMs: number;
  workers: number;
  rateLimit: number;
  maxInteractions: number;
  screenshots: { enabled: boolean; onError: boolean; onInteraction: boolean; fullPage: boolean };
  recording: boolean;
  outputFormats: { console: boolean; markdown: boolean; pdf: boolean };
  outputDir: string;
  auth: {
    mode: AuthMode;
    loginUrl: string;
    username: string;
    password: string;
    usernameSelector: string;
    passwordSelector: string;
    submitSelector: string;
    cookieName: string;
    cookieValue: string;
    cookieDomain: string;
    headerName: string;
    headerValue: string;
  };
  instructions: string;
  provider: LLMProviderId;
  model: string;
  usePlanCache: boolean;
};

export function defaultRunForm(provider: LLMProviderId = 'omnikey', model = ''): RunForm {
  return {
    urlsText: '',
    mode: 'focused',
    maxDepth: 3,
    maxPages: 50,
    sameDomainOnly: true,
    ignorePatternsText: '',
    categories: {
      test_keyboard: true,
      test_mouse: true,
      test_forms: true,
      test_accessibility: true,
      test_console_errors: true,
      test_network_errors: true,
      test_wcag_compliance: false,
    },
    devops: {
      test_api: false,
      test_web_security: false,
      run_security: false,
      run_code_quality: false,
      run_health: false,
      test_docker: false,
      test_container_security: false,
      test_performance: false,
    },
    postmanCollection: '',
    locustDuration: 5,
    browsers: { chromium: true, firefox: false, webkit: false },
    headless: true,
    viewportWidth: 1280,
    viewportHeight: 720,
    timeoutMs: 30000,
    workers: 1,
    rateLimit: 3,
    maxInteractions: 50,
    screenshots: { enabled: true, onError: true, onInteraction: false, fullPage: false },
    recording: false,
    outputFormats: { console: true, markdown: true, pdf: false },
    outputDir: '',
    auth: {
      mode: 'none',
      loginUrl: '',
      username: '',
      password: '',
      usernameSelector: '',
      passwordSelector: '',
      submitSelector: '',
      cookieName: '',
      cookieValue: '',
      cookieDomain: '',
      headerName: 'Authorization',
      headerValue: '',
    },
    instructions: '',
    provider,
    model: model || MODEL_OPTIONS[provider][0]?.value || '',
    usePlanCache: true,
  };
}

export function parseUrls(text: string): { valid: string[]; invalid: string[] } {
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const line of text.split(/[\n,]+/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const url = normalizeTargetUrl(trimmed);
    if (url) {
      if (!valid.includes(url)) valid.push(url);
    } else invalid.push(trimmed);
  }
  return { valid, invalid };
}

export type StudioStep = 'basic' | 'categories' | 'browser' | 'auth' | 'ai' | 'review';

export function validateStep(form: RunForm, step: StudioStep): string | null {
  switch (step) {
    case 'basic': {
      const { valid, invalid } = parseUrls(form.urlsText);
      if (invalid.length) return `Not a valid URL: ${invalid[0]}`;
      if (!valid.length) return 'Add at least one target URL.';
      if (form.mode === 'explore' && (form.maxPages < 1 || form.maxDepth < 1)) {
        return 'Max pages and depth must be at least 1.';
      }
      return null;
    }
    case 'categories': {
      const any = Object.values(form.categories).some(Boolean) || Object.values(form.devops).some(Boolean);
      return any ? null : 'Enable at least one test category.';
    }
    case 'browser': {
      if (!Object.values(form.browsers).some(Boolean)) return 'Select at least one browser.';
      if (form.viewportWidth < 200 || form.viewportHeight < 200) return 'Viewport must be at least 200×200.';
      if (form.timeoutMs < 1000) return 'Timeout must be at least 1000 ms.';
      return null;
    }
    case 'auth': {
      const a = form.auth;
      if (a.mode === 'form' && (!normalizeTargetUrl(a.loginUrl) || !a.username || !a.password)) {
        return 'Form login needs a login URL, username and password.';
      }
      if (a.mode === 'basic' && (!a.username || !a.password)) return 'Enter a username and password.';
      if (a.mode === 'cookie' && (!a.cookieName || !a.cookieValue)) return 'Enter the cookie name and value.';
      if (a.mode === 'header' && (!a.headerName || !a.headerValue)) return 'Enter the header name and value.';
      return null;
    }
    case 'ai':
    case 'review':
      return null;
  }
}

export function validateForm(form: RunForm): { step: StudioStep; message: string } | null {
  for (const step of ['basic', 'categories', 'browser', 'auth'] as StudioStep[]) {
    const message = validateStep(form, step);
    if (message) return { step, message };
  }
  return null;
}

function base64Utf8(input: string): string {
  const bytes = Array.from(unescapeUtf8(input));
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a = 0, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | (b << 8) | c;
    out += chars[(n >> 18) & 63]! + chars[(n >> 12) & 63]!;
    out += i + 1 < bytes.length ? chars[(n >> 6) & 63]! : '=';
    out += i + 2 < bytes.length ? chars[n & 63]! : '=';
  }
  return out;
}

function unescapeUtf8(input: string): Uint8Array {
  return new TextEncoder().encode(input);
}

function buildAuth(form: RunForm, firstUrl: string): RunPayload['auth'] | undefined {
  const a = form.auth;
  switch (a.mode) {
    case 'none':
      return undefined;
    case 'form':
      return {
        auth_url: normalizeTargetUrl(a.loginUrl) ?? a.loginUrl,
        username: a.username,
        password: a.password,
        ...(a.usernameSelector.trim() ? { username_selector: a.usernameSelector.trim() } : {}),
        ...(a.passwordSelector.trim() ? { password_selector: a.passwordSelector.trim() } : {}),
        ...(a.submitSelector.trim() ? { submit_selector: a.submitSelector.trim() } : {}),
      };
    case 'basic':
      // HTTP Basic is delivered through the supported `headers` field, which the
      // agent applies to every request via Playwright extra_http_headers.
      return { headers: { Authorization: `Basic ${base64Utf8(`${a.username}:${a.password}`)}` } };
    case 'cookie':
      return {
        cookies: [
          {
            name: a.cookieName.trim(),
            value: a.cookieValue,
            domain: a.cookieDomain.trim() || hostOf(firstUrl).split(':')[0],
            path: '/',
          },
        ],
      };
    case 'header':
      return { headers: { [a.headerName.trim()]: a.headerValue } };
  }
}

export function buildRunPayload(form: RunForm): RunPayload {
  const { valid: urls } = parseUrls(form.urlsText);
  const browsers = BROWSERS.filter((b) => form.browsers[b]);
  const formats: NonNullable<RunPayload['output_formats']> = ['json'];
  if (form.outputFormats.console) formats.unshift('console');
  if (form.outputFormats.markdown) formats.push('markdown');
  if (form.outputFormats.pdf) formats.push('pdf');
  const ss = form.screenshots;
  const instructions = form.instructions.trim();
  const auth = buildAuth(form, urls[0] ?? '');

  return {
    urls,
    mode: form.mode,
    browsers: browsers.length ? browsers : ['chromium'],
    output_formats: formats,
    ...(form.outputDir.trim() ? { output_dir: form.outputDir.trim() } : {}),
    headless: form.headless,
    viewport_width: Math.round(form.viewportWidth),
    viewport_height: Math.round(form.viewportHeight),
    timeout: Math.round(form.timeoutMs),
    max_depth: Math.round(form.maxDepth),
    max_pages: Math.round(form.maxPages),
    max_interactions_per_page: Math.round(form.maxInteractions),
    ...form.categories,
    ...form.devops,
    ...(form.devops.test_api && form.postmanCollection.trim()
      ? { postman_collection: form.postmanCollection.trim() }
      : {}),
    locust_duration: form.locustDuration,
    same_domain_only: form.sameDomainOnly,
    ignore_patterns: form.ignorePatternsText.split('\n').map((s) => s.trim()).filter(Boolean),
    ...(instructions ? { instructions } : {}),
    llm_provider: form.provider,
    ...(form.model.trim() ? { ai_model: form.model.trim() } : {}),
    use_plan_cache: form.usePlanCache,
    workers: Math.max(1, Math.min(16, Math.round(form.workers))),
    rate_limit: form.rateLimit,
    ...(auth ? { auth } : {}),
    screenshots: {
      enabled: ss.enabled,
      on_error: ss.enabled && ss.onError,
      on_interaction: ss.enabled && ss.onError && ss.onInteraction,
      full_page: ss.enabled && ss.fullPage,
    },
    recording: { enabled: form.recording },
  };
}

export function enabledCategoryLabels(form: RunForm): string[] {
  return [
    ...BROWSER_CATEGORIES.filter((c) => form.categories[c.key]).map((c) => c.label),
    ...DEVOPS_CATEGORIES.filter((c) => form.devops[c.key]).map((c) => c.label),
  ];
}

export type QuickTestInput = {
  url: string;
  instructions: string;
  provider: LLMProviderId;
  model: string;
  auth: { enabled: boolean; loginUrl: string; username: string; password: string };
};

/** Mirrors the payload the web Quick Test wizard sends (web/static/quick_test.js). */
export function buildQuickPayload(input: QuickTestInput): RunPayload {
  const instructions = input.instructions.trim();
  const payload: RunPayload = {
    urls: [input.url],
    mode: 'focused',
    ...(instructions ? { instructions } : {}),
    llm_provider: input.provider,
    ...(input.model ? { ai_model: input.model } : {}),
    output_formats: ['console', 'markdown', 'json', 'pdf'],
    test_keyboard: true,
    test_mouse: true,
    test_forms: true,
    test_accessibility: true,
    test_console_errors: true,
    test_network_errors: true,
    test_wcag_compliance: false,
    screenshots: { enabled: true, on_error: true, on_interaction: false, full_page: true },
  };
  if (input.auth.enabled) {
    payload.auth = {
      auth_url: normalizeTargetUrl(input.auth.loginUrl) ?? input.url,
      ...(input.auth.username ? { username: input.auth.username } : {}),
      ...(input.auth.password ? { password: input.auth.password } : {}),
    };
  }
  return payload;
}

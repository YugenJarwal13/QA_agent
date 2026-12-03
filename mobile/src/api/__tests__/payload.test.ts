import {
  buildQuickPayload,
  buildRunPayload,
  defaultRunForm,
  parseUrls,
  validateForm,
  validateStep,
  type RunForm,
} from '../payload';

const form = (patch: Partial<RunForm> = {}): RunForm => ({
  ...defaultRunForm('omnikey'),
  urlsText: 'example.com',
  ...patch,
});

describe('parseUrls', () => {
  it('normalises, de-duplicates and reports invalid lines', () => {
    expect(parseUrls('example.com\nhttps://example.com/, http://a.test/x\n\nnot a url')).toEqual({
      valid: ['https://example.com/', 'http://a.test/x'],
      invalid: ['not a url'],
    });
  });
});

describe('buildRunPayload', () => {
  it('produces the default request body the server expects', () => {
    const p = buildRunPayload(form());
    expect(p).toMatchObject({
      urls: ['https://example.com/'],
      mode: 'focused',
      browsers: ['chromium'],
      output_formats: ['console', 'json', 'markdown'],
      headless: true,
      viewport_width: 1280,
      viewport_height: 720,
      timeout: 30000,
      test_keyboard: true,
      test_console_errors: true,
      test_network_errors: true,
      test_wcag_compliance: false,
      test_api: false,
      llm_provider: 'omnikey',
      use_plan_cache: true,
      workers: 1,
      rate_limit: 3,
      screenshots: { enabled: true, on_error: true, on_interaction: false, full_page: false },
      recording: { enabled: false },
    });
    expect(p).not.toHaveProperty('auth');
    expect(p).not.toHaveProperty('instructions');
    expect(p).not.toHaveProperty('postman_collection');
  });

  it('clamps workers and enforces screenshot dependencies', () => {
    const p = buildRunPayload(
      form({
        workers: 40,
        screenshots: { enabled: true, onError: false, onInteraction: true, fullPage: true },
      }),
    );
    expect(p.workers).toBe(16);
    expect(p.screenshots).toEqual({ enabled: true, on_error: false, on_interaction: false, full_page: true });
    expect(buildRunPayload(form({ workers: 0 })).workers).toBe(1);
  });

  it('only sends a Postman collection when API testing is on', () => {
    const base = defaultRunForm();
    expect(buildRunPayload(form({ postmanCollection: 'c.json' }))).not.toHaveProperty('postman_collection');
    const p = buildRunPayload(form({ postmanCollection: ' c.json ', devops: { ...base.devops, test_api: true } }));
    expect(p.postman_collection).toBe('c.json');
  });

  it('encodes HTTP Basic auth as an Authorization header', () => {
    const base = defaultRunForm().auth;
    const p = buildRunPayload(form({ auth: { ...base, mode: 'basic', username: 'Aladdin', password: 'open sesame' } }));
    expect(p.auth).toEqual({ headers: { Authorization: 'Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==' } });
  });

  it('encodes non-ASCII Basic credentials as UTF-8', () => {
    const base = defaultRunForm().auth;
    const p = buildRunPayload(form({ auth: { ...base, mode: 'basic', username: 'ü', password: 'p' } }));
    expect(p.auth?.headers?.Authorization).toBe('Basic w7w6cA==');
  });

  it('defaults the cookie domain to the first target host without port', () => {
    const base = defaultRunForm().auth;
    const p = buildRunPayload(
      form({ urlsText: 'http://shop.test:8080/cart', auth: { ...base, mode: 'cookie', cookieName: ' sid ', cookieValue: 'abc' } }),
    );
    expect(p.auth).toEqual({ cookies: [{ name: 'sid', value: 'abc', domain: 'shop.test', path: '/' }] });
  });

  it('maps form login with optional selectors', () => {
    const base = defaultRunForm().auth;
    const p = buildRunPayload(
      form({
        auth: { ...base, mode: 'form', loginUrl: 'site.test/login', username: 'u', password: 'p', submitSelector: ' #go ' },
      }),
    );
    expect(p.auth).toEqual({ auth_url: 'https://site.test/login', username: 'u', password: 'p', submit_selector: '#go' });
  });

  it('maps a custom header', () => {
    const base = defaultRunForm().auth;
    const p = buildRunPayload(form({ auth: { ...base, mode: 'header', headerName: 'X-Token', headerValue: 't' } }));
    expect(p.auth).toEqual({ headers: { 'X-Token': 't' } });
  });
});

describe('validation', () => {
  it('flags the first failing step', () => {
    expect(validateForm(form({ urlsText: '' }))).toEqual({ step: 'basic', message: 'Add at least one target URL.' });
    expect(validateStep(form({ urlsText: 'bad url' }), 'basic')).toBe('Not a valid URL: bad url');
    expect(validateForm(form())).toBeNull();
  });

  it('requires at least one category and one browser', () => {
    const base = defaultRunForm();
    const noCats = Object.fromEntries(Object.keys(base.categories).map((k) => [k, false])) as RunForm['categories'];
    expect(validateStep(form({ categories: noCats }), 'categories')).toBe('Enable at least one test category.');
    expect(validateStep(form({ browsers: { chromium: false, firefox: false, webkit: false } }), 'browser')).toBe(
      'Select at least one browser.',
    );
    expect(validateStep(form({ timeoutMs: 10 }), 'browser')).toBe('Timeout must be at least 1000 ms.');
  });

  it('requires complete credentials for each auth mode', () => {
    const base = defaultRunForm().auth;
    expect(validateStep(form({ auth: { ...base, mode: 'form', loginUrl: 'x.test', username: 'u' } }), 'auth')).toMatch(
      /login URL, username and password/,
    );
    expect(validateStep(form({ auth: { ...base, mode: 'cookie', cookieName: 'a' } }), 'auth')).toMatch(/cookie/);
    expect(validateStep(form({ auth: { ...base, mode: 'header', headerValue: '' } }), 'auth')).toMatch(/header/);
  });
});

describe('buildQuickPayload', () => {
  const input = {
    url: 'https://example.com/',
    instructions: '  ',
    provider: 'omnikey' as const,
    model: 'gpt-4o',
    auth: { enabled: false, loginUrl: '', username: '', password: '' },
  };

  it('mirrors the web Quick Test request', () => {
    const p = buildQuickPayload(input);
    expect(p).toMatchObject({
      urls: ['https://example.com/'],
      mode: 'focused',
      llm_provider: 'omnikey',
      ai_model: 'gpt-4o',
      output_formats: ['console', 'markdown', 'json', 'pdf'],
      screenshots: { enabled: true, on_error: true, on_interaction: false, full_page: true },
    });
    expect(p).not.toHaveProperty('instructions');
    expect(p).not.toHaveProperty('auth');
  });

  it('adds sign-in details and falls back to the target as login URL', () => {
    const p = buildQuickPayload({
      ...input,
      instructions: 'Check login',
      auth: { enabled: true, loginUrl: '', username: 'u', password: 'p' },
    });
    expect(p.instructions).toBe('Check login');
    expect(p.auth).toEqual({ auth_url: 'https://example.com/', username: 'u', password: 'p' });
  });
});

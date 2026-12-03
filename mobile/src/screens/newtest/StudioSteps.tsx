import { Cookie, FileJson, KeyRound, Link, Lock, User } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  BROWSERS,
  BROWSER_CATEGORIES,
  DEVOPS_CATEGORIES,
  parseUrls,
  type AuthMode,
  type RunForm,
} from '@/api/payload';
import { FormSection, NumberStepper, OptionRow, ProviderPicker } from '@/components/form/FormControls';
import { Chip, Divider, Notice, Text, TextField, ToggleRow } from '@/components/ui';
import { useServerConfig } from '@/api/queries';

export type StepProps = {
  form: RunForm;
  update: (patch: Partial<RunForm>) => void;
};

export function BasicsStep({ form, update }: StepProps) {
  const { valid, invalid } = parseUrls(form.urlsText);
  return (
    <>
      <FormSection title="Target URLs" description="One per line. Each URL is tested in every selected browser.">
        <View style={styles.pad}>
          <TextField
            value={form.urlsText}
            onChangeText={(urlsText) => update({ urlsText })}
            placeholder={'https://example.com\nhttps://example.com/pricing'}
            multiline
            minLines={4}
            mono
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Target URLs"
            error={invalid.length ? `Not a valid URL: ${invalid[0]}` : null}
            helper={valid.length ? `${valid.length} valid URL${valid.length === 1 ? '' : 's'}` : undefined}
          />
        </View>
      </FormSection>

      <FormSection title="Mode">
        <OptionRow
          label="Focused"
          description="Test exactly the URLs above"
          selected={form.mode === 'focused'}
          onPress={() => update({ mode: 'focused' })}
        />
        <OptionRow
          label="Explore"
          description="Crawl from these URLs and discover linked pages"
          selected={form.mode === 'explore'}
          onPress={() => update({ mode: 'explore' })}
          divider
        />
      </FormSection>

      {form.mode === 'explore' ? (
        <Animated.View entering={FadeInDown.duration(220)}>
          <FormSection title="Crawl limits">
            <NumberStepper label="Max depth" hint="Link hops from the start URLs" value={form.maxDepth} min={1} max={10} onChange={(maxDepth) => update({ maxDepth })} />
            <NumberStepper label="Max pages" value={form.maxPages} min={1} max={1000} step={10} onChange={(maxPages) => update({ maxPages })} divider />
            <ToggleRow
              label="Same domain only"
              description="Don't follow links to other domains"
              value={form.sameDomainOnly}
              onValueChange={(sameDomainOnly) => update({ sameDomainOnly })}
              divider
            />
            <Divider />
            <View style={styles.pad}>
              <TextField
                label="Ignore patterns"
                value={form.ignorePatternsText}
                onChangeText={(ignorePatternsText) => update({ ignorePatternsText })}
                placeholder={'/logout\n/admin'}
                multiline
                minLines={2}
                mono
                autoCapitalize="none"
                autoCorrect={false}
                helper="URLs containing any of these patterns are skipped. One per line."
              />
            </View>
          </FormSection>
        </Animated.View>
      ) : null}
    </>
  );
}

export function TestsStep({ form, update }: StepProps) {
  const allBrowser = BROWSER_CATEGORIES.every((c) => form.categories[c.key]);
  return (
    <>
      <FormSection title="Browser checks" description="Run on every page with Playwright.">
        {BROWSER_CATEGORIES.map((c, i) => (
          <OptionRow
            key={c.key}
            multi
            label={c.label}
            description={c.hint}
            selected={form.categories[c.key]}
            onPress={() => update({ categories: { ...form.categories, [c.key]: !form.categories[c.key] } })}
            divider={i > 0}
          />
        ))}
      </FormSection>
      <View style={styles.inlineAction}>
        <Chip
          label={allBrowser ? 'Clear browser checks' : 'Select all browser checks'}
          onPress={() =>
            update({
              categories: Object.fromEntries(BROWSER_CATEGORIES.map((c) => [c.key, !allBrowser])) as RunForm['categories'],
            })
          }
        />
      </View>

      <FormSection title="DevOps, API & security" description="Run once per test on the QA Agent server.">
        {DEVOPS_CATEGORIES.map((c, i) => (
          <OptionRow
            key={c.key}
            multi
            label={c.label}
            description={c.hint}
            selected={form.devops[c.key]}
            onPress={() => update({ devops: { ...form.devops, [c.key]: !form.devops[c.key] } })}
            divider={i > 0}
          />
        ))}
      </FormSection>
      {Object.values(form.devops).some(Boolean) ? (
        <View style={styles.notice}>
          <Notice message="Some of these rely on tools installed on the server (Newman, Trivy, hadolint, OWASP ZAP). A missing tool is reported or skipped; it never fails the run." />
        </View>
      ) : null}

      {form.devops.test_api ? (
        <FormSection title="API testing">
          <View style={styles.pad}>
            <TextField
              label="Postman collection (optional)"
              icon={FileJson}
              value={form.postmanCollection}
              onChangeText={(postmanCollection) => update({ postmanCollection })}
              placeholder="/path/on/server/collection.json"
              autoCapitalize="none"
              autoCorrect={false}
              mono
              helper="A path on the QA Agent server. Runs through Newman when installed."
            />
          </View>
        </FormSection>
      ) : null}

      {form.devops.test_performance ? (
        <FormSection title="Latency benchmark" description="Requests each target URL one after another for this long.">
          <NumberStepper
            label="Duration"
            suffix="s"
            value={form.locustDuration}
            min={1}
            max={600}
            decimals={1}
            onChange={(locustDuration) => update({ locustDuration })}
          />
        </FormSection>
      ) : null}
    </>
  );
}

const VIEWPORTS = [
  { label: 'Desktop', w: 1280, h: 720 },
  { label: 'Laptop', w: 1440, h: 900 },
  { label: 'Tablet', w: 768, h: 1024 },
  { label: 'Mobile', w: 390, h: 844 },
];

export function BrowserStep({ form, update }: StepProps) {
  const server = useServerConfig();
  const workersMax = server.data?.workers_max ?? 16;
  const ss = form.screenshots;
  const selectedBrowsers = BROWSERS.filter((b) => form.browsers[b]).length;
  const setSS = (patch: Partial<RunForm['screenshots']>) => {
    const next = { ...ss, ...patch };
    if (!next.enabled) Object.assign(next, { onError: false, onInteraction: false, fullPage: false });
    if (!next.onError) next.onInteraction = false;
    update({ screenshots: next });
  };

  return (
    <>
      <FormSection title="Browsers" description={selectedBrowsers > 1 ? 'Results include a cross-browser comparison.' : 'Select several for a cross-browser comparison.'}>
        {BROWSERS.map((b, i) => (
          <OptionRow
            key={b}
            multi
            label={b === 'webkit' ? 'WebKit' : b === 'chromium' ? 'Chromium' : 'Firefox'}
            description={b === 'webkit' ? 'Safari engine' : b === 'firefox' ? 'Gecko engine' : 'Chrome and Edge engine'}
            selected={form.browsers[b]}
            onPress={() => update({ browsers: { ...form.browsers, [b]: !form.browsers[b] } })}
            divider={i > 0}
          />
        ))}
      </FormSection>

      <FormSection title="Viewport">
        <View style={[styles.chips, styles.pad]}>
          {VIEWPORTS.map((v) => (
            <Chip
              key={v.label}
              label={`${v.label} ${v.w}×${v.h}`}
              selected={form.viewportWidth === v.w && form.viewportHeight === v.h}
              onPress={() => update({ viewportWidth: v.w, viewportHeight: v.h })}
            />
          ))}
        </View>
        <NumberStepper label="Width" suffix="px" value={form.viewportWidth} min={200} max={3840} step={10} onChange={(viewportWidth) => update({ viewportWidth })} divider />
        <NumberStepper label="Height" suffix="px" value={form.viewportHeight} min={200} max={2160} step={10} onChange={(viewportHeight) => update({ viewportHeight })} divider />
      </FormSection>

      <FormSection title="Execution">
        <ToggleRow label="Headless" description="Run browsers without a visible window" value={form.headless} onValueChange={(headless) => update({ headless })} />
        <NumberStepper label="Workers" hint="Pages tested in parallel" value={form.workers} min={1} max={workersMax} onChange={(workers) => update({ workers })} divider />
        <NumberStepper label="Rate limit" hint="Navigations per second per host, 0 disables" suffix="/s" value={form.rateLimit} min={0} max={50} decimals={1} step={0.5} onChange={(rateLimit) => update({ rateLimit })} divider />
        <NumberStepper label="Page timeout" suffix="ms" value={form.timeoutMs} min={1000} max={180000} step={1000} onChange={(timeoutMs) => update({ timeoutMs })} divider />
        <NumberStepper label="Interactions per page" value={form.maxInteractions} min={1} max={500} step={5} onChange={(maxInteractions) => update({ maxInteractions })} divider />
      </FormSection>

      <FormSection title="Evidence">
        <ToggleRow label="Screenshots" value={ss.enabled} onValueChange={(enabled) => setSS({ enabled })} />
        <ToggleRow label="On errors" description="Capture when a finding is recorded" value={ss.onError} disabled={!ss.enabled} onValueChange={(onError) => setSS({ onError })} divider />
        <ToggleRow label="On every interaction" description="Requires screenshots on errors" value={ss.onInteraction} disabled={!ss.enabled || !ss.onError} onValueChange={(onInteraction) => setSS({ onInteraction })} divider />
        <ToggleRow label="Full page" value={ss.fullPage} disabled={!ss.enabled} onValueChange={(fullPage) => setSS({ fullPage })} divider />
        <ToggleRow label="Video recording" description="Record each browser session" value={form.recording} onValueChange={(recording) => update({ recording })} divider />
      </FormSection>

      <FormSection title="Reports" description="A JSON report is always written so the session appears in the app.">
        <ToggleRow label="Markdown" value={form.outputFormats.markdown} onValueChange={(markdown) => update({ outputFormats: { ...form.outputFormats, markdown } })} />
        <ToggleRow label="PDF" description="Requires WeasyPrint on the server" value={form.outputFormats.pdf} onValueChange={(pdf) => update({ outputFormats: { ...form.outputFormats, pdf } })} divider />
        <ToggleRow label="Console summary" description="Printed to the live log" value={form.outputFormats.console} onValueChange={(consoleOut) => update({ outputFormats: { ...form.outputFormats, console: consoleOut } })} divider />
        <Divider />
        <View style={styles.pad}>
          <TextField
            label="Output directory (optional)"
            value={form.outputDir}
            onChangeText={(outputDir) => update({ outputDir })}
            placeholder="Server default (qa-agent-output)"
            autoCapitalize="none"
            autoCorrect={false}
            mono
            helper="Sessions written outside the server's qa-agent-output folder won't appear in the app."
          />
        </View>
      </FormSection>
    </>
  );
}

const AUTH_OPTIONS: { value: AuthMode; label: string; description: string }[] = [
  { value: 'none', label: 'None', description: 'Public pages only' },
  { value: 'form', label: 'Login form', description: 'Fill and submit a login page before testing' },
  { value: 'basic', label: 'HTTP Basic', description: 'Send an Authorization: Basic header' },
  { value: 'cookie', label: 'Session cookie', description: 'Pre-set a cookie on the browser context' },
  { value: 'header', label: 'Custom header', description: 'Add a header such as a bearer token to every request' },
];

export function AuthStep({ form, update }: StepProps) {
  const a = form.auth;
  const setAuth = (patch: Partial<RunForm['auth']>) => update({ auth: { ...a, ...patch } });
  return (
    <>
      <FormSection title="Authentication">
        {AUTH_OPTIONS.map((o, i) => (
          <OptionRow key={o.value} label={o.label} description={o.description} selected={a.mode === o.value} onPress={() => setAuth({ mode: o.value })} divider={i > 0} />
        ))}
      </FormSection>

      {a.mode === 'form' ? (
        <Animated.View entering={FadeInDown.duration(220)}>
          <FormSection title="Login form">
            <View style={styles.fields}>
              <TextField label="Login page URL" icon={Link} value={a.loginUrl} onChangeText={(loginUrl) => setAuth({ loginUrl })} placeholder="https://example.com/login" autoCapitalize="none" autoCorrect={false} keyboardType="url" mono />
              <TextField label="Username" icon={User} value={a.username} onChangeText={(username) => setAuth({ username })} autoCapitalize="none" autoCorrect={false} textContentType="username" />
              <TextField label="Password" icon={Lock} value={a.password} onChangeText={(password) => setAuth({ password })} secure autoCapitalize="none" textContentType="password" />
            </View>
          </FormSection>
          <FormSection title="Custom selectors" description="Optional. Leave empty to let the agent detect the fields.">
            <View style={styles.fields}>
              <TextField label="Username field" value={a.usernameSelector} onChangeText={(usernameSelector) => setAuth({ usernameSelector })} placeholder="input#email" autoCapitalize="none" autoCorrect={false} mono />
              <TextField label="Password field" value={a.passwordSelector} onChangeText={(passwordSelector) => setAuth({ passwordSelector })} placeholder="input#password" autoCapitalize="none" autoCorrect={false} mono />
              <TextField label="Submit button" value={a.submitSelector} onChangeText={(submitSelector) => setAuth({ submitSelector })} placeholder="button[type=submit]" autoCapitalize="none" autoCorrect={false} mono />
            </View>
          </FormSection>
        </Animated.View>
      ) : null}

      {a.mode === 'basic' ? (
        <Animated.View entering={FadeInDown.duration(220)}>
          <FormSection title="HTTP Basic credentials">
            <View style={styles.fields}>
              <TextField label="Username" icon={User} value={a.username} onChangeText={(username) => setAuth({ username })} autoCapitalize="none" autoCorrect={false} />
              <TextField label="Password" icon={Lock} value={a.password} onChangeText={(password) => setAuth({ password })} secure autoCapitalize="none" />
            </View>
          </FormSection>
        </Animated.View>
      ) : null}

      {a.mode === 'cookie' ? (
        <Animated.View entering={FadeInDown.duration(220)}>
          <FormSection title="Session cookie">
            <View style={styles.fields}>
              <TextField label="Name" icon={Cookie} value={a.cookieName} onChangeText={(cookieName) => setAuth({ cookieName })} placeholder="sessionid" autoCapitalize="none" autoCorrect={false} mono />
              <TextField label="Value" icon={KeyRound} value={a.cookieValue} onChangeText={(cookieValue) => setAuth({ cookieValue })} secure autoCapitalize="none" autoCorrect={false} mono />
              <TextField label="Domain" value={a.cookieDomain} onChangeText={(cookieDomain) => setAuth({ cookieDomain })} placeholder="Defaults to the first target's host" autoCapitalize="none" autoCorrect={false} mono />
            </View>
          </FormSection>
        </Animated.View>
      ) : null}

      {a.mode === 'header' ? (
        <Animated.View entering={FadeInDown.duration(220)}>
          <FormSection title="Custom header">
            <View style={styles.fields}>
              <TextField label="Header name" value={a.headerName} onChangeText={(headerName) => setAuth({ headerName })} placeholder="Authorization" autoCapitalize="none" autoCorrect={false} mono />
              <TextField label="Value" icon={KeyRound} value={a.headerValue} onChangeText={(headerValue) => setAuth({ headerValue })} placeholder="Bearer …" secure autoCapitalize="none" autoCorrect={false} mono />
            </View>
          </FormSection>
        </Animated.View>
      ) : null}

      {a.mode !== 'none' ? (
        <View style={styles.notice}>
          <Notice message="Credentials are sent only to your QA Agent server for this run. Use a dedicated test account." />
        </View>
      ) : null}
    </>
  );
}

export function AIStep({ form, update }: StepProps) {
  return (
    <>
      <FormSection title="Instructions" description="Optional. Describe flows to verify and the AI planner generates extra test steps.">
        <View style={styles.pad}>
          <TextField
            value={form.instructions}
            onChangeText={(instructions) => update({ instructions })}
            placeholder="e.g. Sign up with a new account, then verify the onboarding checklist and settings page work."
            multiline
            minLines={5}
            accessibilityLabel="AI instructions"
          />
        </View>
      </FormSection>
      <FormSection title="Provider">
        <View style={styles.pad}>
          <ProviderPicker
            provider={form.provider}
            model={form.model}
            onProvider={(provider) => update({ provider })}
            onModel={(model) => update({ model })}
          />
        </View>
        <ToggleRow
          label="Reuse cached plan"
          description="Identical instructions and URLs reuse a plan for 24 hours"
          value={form.usePlanCache}
          onValueChange={(usePlanCache) => update({ usePlanCache })}
          divider
        />
      </FormSection>
      {!form.instructions.trim() ? (
        <View style={styles.notice}>
          <Text variant="secondary" color="tertiary">
            Without instructions only the selected test suites run; no AI calls are made.
          </Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  pad: { paddingVertical: 12 },
  fields: { gap: 14, paddingVertical: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inlineAction: { marginTop: 10, flexDirection: 'row' },
  notice: { marginTop: 12 },
});

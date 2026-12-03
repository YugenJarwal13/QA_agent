// Shapes mirror qa_agent/web/server.py responses and models.Finding.to_dict().

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type LLMProviderId = 'omnikey' | 'anthropic' | 'openai';

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'stopped';

export type SessionStatus = 'passed' | 'issues_found' | 'no_pages_tested' | string;

export type ServerConfig = {
  pool_size: number;
  pool_size_max: number;
  workers_max: number;
};

export type RunResponse = {
  job_id: string;
  status: string;
  stream_url: string;
};

export type Job = {
  job_id: string;
  status: JobStatus;
  session_id: string | null;
  domain: string | null;
  total_findings: number;
  pages_tested: number;
  current_url: string | null;
  error: string | null;
  created_at: string;
};

export type JobStatusResponse = Omit<Job, 'current_url' | 'created_at'>;

export type SeverityCounts = Partial<Record<Severity, number>>;

export type SessionSummary = {
  session_id: string;
  domain: string;
  start_time: string | null;
  end_time: string | null;
  duration_seconds: number | null;
  urls: string[];
  pages_tested: number;
  total_findings: number;
  findings_by_severity: SeverityCounts;
  status: SessionStatus;
};

export type SessionsResponse = {
  sessions: SessionSummary[];
  total: number;
  limit: number;
  offset: number;
};

export type Finding = {
  test_id: string;
  category: string;
  tool: string;
  status: string;
  severity: Severity | string;
  title: string;
  description: string;
  evidence: Record<string, unknown>;
  recommendation: string;
  url: string;
  timestamp: string;
  element_selector: string | null;
  element_text: string | null;
  screenshot_path: string | null;
  steps_to_reproduce: string[];
  expected_behavior: string | null;
  actual_behavior: string | null;
  raw_error: string | null;
  metadata: Record<string, unknown>;
  affected_urls: string[];
  browser: string | null;
  browser_version: string | null;
};

export type RootCauseCluster = {
  label: string;
  finding_titles: string[];
  root_cause: string;
  suggested_fix: string;
};

export type AISummary = {
  executive_summary: string;
  priority_recommendations: string[];
  root_cause_clusters: RootCauseCluster[];
  false_positive_candidates: string[];
  cross_browser_analysis: string | null;
};

export type BrowserMatrixEntry = {
  version: string | null;
  status: string;
  duration_seconds: number;
  pages_tested: number;
  total_findings: number;
  error: string | null;
};

export type CrossBrowserComparison = {
  tested_browsers: string[];
  successful_browsers: string[];
  total_common_findings: number;
  common_findings: (Finding & { affected_browsers?: string[] })[];
  browser_specific_findings: Record<string, (Finding & { affected_browsers?: string[] })[]>;
  browser_matrix: Record<string, BrowserMatrixEntry>;
};

export type SessionDetail = {
  session_id: string;
  domain: string;
  start_time: string | null;
  end_time: string | null;
  duration_seconds: number | null;
  config_summary: Record<string, unknown>;
  pages_tested: number;
  total_findings: number;
  unique_findings: number;
  findings_by_severity: SeverityCounts;
  findings_by_category: Record<string, number>;
  status: SessionStatus;
  findings: Finding[];
  reports: { markdown?: string; json?: string; pdf?: string };
  screenshots: string[];
  browser_results: Record<string, unknown>;
  cross_browser_comparison: CrossBrowserComparison | null;
  nl_execution_results: Record<string, unknown>[];
  nl_test_cases: Record<string, unknown>[];
  summary: AISummary | null;
  recording: string | null;
};

// Entry of the JSON report "pages" array (reporters/json_reporter.py).
export type PageRecord = {
  url: string;
  title: string;
  load_time_ms: number;
  interactive_elements: number;
  forms_count: number;
  links_count: number;
  images_count: number;
  console_errors: string[];
  network_errors: Record<string, unknown>[];
  findings_count: number;
  timestamp: string;
};

export type AnalyzeResponse = { status: 'ok'; summary: AISummary };

// POST /api/run body accepted by server._build_config().
export type RunPayload = {
  urls: string[];
  mode?: 'focused' | 'explore';
  browsers?: string[];
  output_formats?: ('console' | 'markdown' | 'json' | 'pdf')[];
  output_dir?: string;
  headless?: boolean;
  viewport_width?: number;
  viewport_height?: number;
  timeout?: number;
  max_depth?: number;
  max_pages?: number;
  max_interactions_per_page?: number;
  test_keyboard?: boolean;
  test_mouse?: boolean;
  test_forms?: boolean;
  test_accessibility?: boolean;
  test_console_errors?: boolean;
  test_network_errors?: boolean;
  test_wcag_compliance?: boolean;
  test_api?: boolean;
  postman_collection?: string;
  run_code_quality?: boolean;
  run_security?: boolean;
  run_health?: boolean;
  test_docker?: boolean;
  test_container_security?: boolean;
  test_web_security?: boolean;
  test_performance?: boolean;
  locust_users?: number;
  locust_duration?: number;
  ignore_patterns?: string[];
  same_domain_only?: boolean;
  instructions?: string;
  llm_provider?: LLMProviderId;
  ai_model?: string;
  use_plan_cache?: boolean;
  workers?: number;
  rate_limit?: number;
  auth?: {
    auth_url?: string;
    username?: string;
    password?: string;
    username_selector?: string;
    password_selector?: string;
    submit_selector?: string;
    cookies?: Record<string, unknown>[];
    headers?: Record<string, string>;
  };
  screenshots?: { enabled: boolean; on_error: boolean; on_interaction: boolean; full_page: boolean };
  recording?: { enabled: boolean };
};

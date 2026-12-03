export type ColorScheme = 'light' | 'dark';

export type SeverityTone = { fg: string; bg: string; solid: string };

export type ThemeColors = {
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentPressed: string;
  accentSubtle: string;
  accentText: string;
  onAccent: string;
  success: string;
  successSubtle: string;
  warning: string;
  warningSubtle: string;
  error: string;
  errorSubtle: string;
  scrim: string;
  shadow: string;
  skeleton: string;
  skeletonHighlight: string;
  terminalBg: string;
  terminalText: string;
  severity: Record<'critical' | 'high' | 'medium' | 'low' | 'info', SeverityTone>;
  chart: { grid: string; track: string };
};

const light: ThemeColors = {
  bg: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceElevated: '#F0F2F6',
  surfacePressed: '#E9ECF2',
  border: '#E4E7EC',
  borderStrong: '#D0D5DD',
  text: '#172033',
  textSecondary: '#667085',
  textTertiary: '#98A2B3',
  accent: '#536DFE',
  accentPressed: '#4259E0',
  accentSubtle: '#EEF1FF',
  accentText: '#3D54D8',
  onAccent: '#FFFFFF',
  success: '#15845A',
  successSubtle: '#E6F4EE',
  warning: '#C27A18',
  warningSubtle: '#FAF1E3',
  error: '#D34B54',
  errorSubtle: '#FCEDEE',
  scrim: 'rgba(16, 19, 27, 0.42)',
  shadow: '#172033',
  skeleton: '#ECEEF2',
  skeletonHighlight: '#F6F7F9',
  terminalBg: '#111521',
  terminalText: '#D7DCE8',
  severity: {
    critical: { fg: '#B4232E', bg: '#FCE9EA', solid: '#D34B54' },
    high: { fg: '#B4521D', bg: '#FDF0E7', solid: '#E07035' },
    medium: { fg: '#97600F', bg: '#FAF2E2', solid: '#C27A18' },
    low: { fg: '#2F6CA8', bg: '#EAF2FA', solid: '#4A8BD0' },
    info: { fg: '#526079', bg: '#EFF1F5', solid: '#8A94A8' },
  },
  chart: { grid: '#EDEFF3', track: '#EEF0F4' },
};

const dark: ThemeColors = {
  bg: '#10131B',
  surface: '#191E29',
  surfaceElevated: '#222A38',
  surfacePressed: '#283142',
  border: '#262E3C',
  borderStrong: '#344053',
  text: '#F1F3F9',
  textSecondary: '#A1AABC',
  textTertiary: '#6E7890',
  accent: '#8191FF',
  accentPressed: '#9AA7FF',
  accentSubtle: '#232A4D',
  accentText: '#A8B3FF',
  onAccent: '#0E1222',
  success: '#45D49A',
  successSubtle: '#15302A',
  warning: '#F4B85B',
  warningSubtle: '#33291B',
  error: '#FF777F',
  errorSubtle: '#3A1F26',
  scrim: 'rgba(4, 6, 10, 0.62)',
  shadow: '#000000',
  skeleton: '#202736',
  skeletonHighlight: '#29323F',
  terminalBg: '#0B0E15',
  terminalText: '#CDD3E1',
  severity: {
    critical: { fg: '#FF8A91', bg: '#3A1F26', solid: '#FF777F' },
    high: { fg: '#FFA772', bg: '#382419', solid: '#FF9157' },
    medium: { fg: '#F4C277', bg: '#33291B', solid: '#F4B85B' },
    low: { fg: '#8CC2F5', bg: '#182A3D', solid: '#6EAEEB' },
    info: { fg: '#AEB6C7', bg: '#232A37', solid: '#7D879B' },
  },
  chart: { grid: '#222A38', track: '#222A38' },
};

export const palettes: Record<ColorScheme, ThemeColors> = { light, dark };

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  full: 999,
} as const;

export const layout = {
  screenPadding: 20,
  touchTarget: 44,
  maxContentWidth: 640,
} as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 320,
} as const;

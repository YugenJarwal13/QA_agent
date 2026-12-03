import {
  Accessibility,
  Bolt,
  Boxes,
  Brain,
  Bug,
  Code,
  Container,
  Gauge,
  Globe,
  Keyboard,
  Layers,
  MousePointerClick,
  Network,
  ShieldExclamationPoint,
  Terminal,
  TextCursorInput,
  Image as ImageIcon,
  type LucideIcon,
} from 'lucide-react-native';

import { humanize } from './format';

const CATEGORY_META: Record<string, { label: string; icon: LucideIcon }> = {
  keyboard_navigation: { label: 'Keyboard', icon: Keyboard },
  mouse_interaction: { label: 'Mouse', icon: MousePointerClick },
  form_handling: { label: 'Forms', icon: TextCursorInput },
  accessibility: { label: 'Accessibility', icon: Accessibility },
  console_error: { label: 'Console', icon: Terminal },
  network_error: { label: 'Network', icon: Network },
  visual_issue: { label: 'Visual', icon: ImageIcon },
  performance: { label: 'Performance', icon: Gauge },
  unexpected_behavior: { label: 'Behavior', icon: Bug },
  functional: { label: 'Functional', icon: Layers },
  api: { label: 'API', icon: Globe },
  security: { label: 'Security', icon: ShieldExclamationPoint },
  code_quality: { label: 'Code quality', icon: Code },
  dependency: { label: 'Dependencies', icon: Boxes },
  container: { label: 'Container', icon: Container },
  ai: { label: 'AI steps', icon: Brain },
  infrastructure: { label: 'Infrastructure', icon: Bolt },
};

export function categoryLabel(category: string): string {
  return CATEGORY_META[category]?.label ?? humanize(category);
}

export function categoryIcon(category: string): LucideIcon {
  return CATEGORY_META[category]?.icon ?? Layers;
}

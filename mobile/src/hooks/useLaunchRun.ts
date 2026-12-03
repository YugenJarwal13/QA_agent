import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useStartRun } from '@/api/queries';
import type { RunPayload } from '@/api/types';
import type { RootStackParamList } from '@/navigation/types';
import { useActivity } from '@/store/activity';
import { useRuns, type TrackedRun } from '@/store/runs';
import { useSettings } from '@/store/settings';
import { haptic } from '@/utils/haptics';
import { displayUrl } from '@/utils/url';

type Meta = Pick<TrackedRun, 'source' | 'categories'>;

/** Starts a run via POST /api/run, records local context, and opens live monitoring. */
export function useLaunchRun() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const mutation = useStartRun();

  const launch = async (payload: RunPayload, meta: Meta) => {
    const baseUrl = useSettings.getState().baseUrl ?? '';
    const res = await mutation.mutateAsync(payload);
    haptic('success');
    useRuns.getState().addRun({
      jobId: res.job_id,
      baseUrl,
      urls: payload.urls,
      mode: payload.mode ?? 'focused',
      source: meta.source,
      browsers: payload.browsers ?? ['chromium'],
      categories: meta.categories,
      instructions: payload.instructions,
      provider: payload.llm_provider,
      model: payload.ai_model,
      maxPages: payload.max_pages,
      startedAt: Date.now(),
    });
    const target = displayUrl(payload.urls[0] ?? '');
    useActivity.getState().record({
      id: `run_started:${res.job_id}`,
      type: 'run_started',
      title: `Run started · ${target}${payload.urls.length > 1 ? ` +${payload.urls.length - 1}` : ''}`,
      detail: payload.instructions ? `“${payload.instructions.slice(0, 120)}”` : `${meta.categories.length} test categories`,
      baseUrl,
      jobId: res.job_id,
    });
    navigation.reset({
      index: 1,
      routes: [{ name: 'Tabs', params: { screen: 'Runs' } }, { name: 'Monitor', params: { jobId: res.job_id } }],
    });
    return res;
  };

  return { launch, isPending: mutation.isPending, error: mutation.error, reset: mutation.reset };
}

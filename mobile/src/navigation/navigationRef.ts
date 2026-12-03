import { createNavigationContainerRef } from '@react-navigation/native';

import type { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export function navigate<K extends keyof RootStackParamList>(
  ...args: undefined extends RootStackParamList[K]
    ? [screen: K, params?: RootStackParamList[K]]
    : [screen: K, params: RootStackParamList[K]]
): void {
  if (!navigationRef.isReady()) return;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (navigationRef.navigate as any)(...args);
}

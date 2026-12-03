import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);
  useEffect(() => NetInfo.addEventListener((s) => setOffline(s.isConnected === false)), []);
  return offline;
}

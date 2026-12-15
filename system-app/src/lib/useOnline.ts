import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/** Offline only when the device says so. "Unknown" counts as online, so the banner never flashes at launch. */
export function isOffline(
  state: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>,
): boolean {
  return state.isConnected === false || state.isInternetReachable === false;
}

/** True while the device has no internet connection. */
export function useOffline(): boolean {
  const [offline, setOffline] = useState(false);

  useEffect(() => NetInfo.addEventListener((state) => setOffline(isOffline(state))), []);

  return offline;
}

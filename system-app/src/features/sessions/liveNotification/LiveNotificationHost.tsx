import { useEffect } from 'react';

import { DEFAULT_REST_SECONDS } from '@/features/sessions/logic';
import { useAuthStore } from '@/store/auth';
import { useLiveNotificationStore } from '@/store/liveNotification';
import { selectActiveSession, useSessionStore } from '@/store/session';
import { getLiveController, listenForLiveActions } from './live';

/**
 * Renders nothing. Keeps the workout and rest notifications in step with the workout while the
 * app is open; button presses made while it is closed are handled in `live.ts`.
 */
export function LiveNotificationHost() {
  const uid = useAuthStore((s) => s.user?.uid);
  const restSeconds = useAuthStore((s) => s.profile?.settings?.restSeconds ?? DEFAULT_REST_SECONDS);
  const session = useSessionStore(selectActiveSession(uid));
  const enabled = useLiveNotificationStore((s) => s.enabled);
  const setRestSeconds = useLiveNotificationStore((s) => s.setRestSeconds);

  // A notification button works without the profile, so the rest length is kept on the device.
  useEffect(() => setRestSeconds(restSeconds), [restSeconds, setRestSeconds]);

  // Buttons pressed on the notification while the app is open.
  useEffect(() => listenForLiveActions(), []);

  useEffect(() => {
    void getLiveController().sync(session, enabled);
  }, [session, enabled]);

  return null;
}

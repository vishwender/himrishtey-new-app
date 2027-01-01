import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, Linking } from 'react-native';
import DeviceInfo from 'react-native-device-info';

import { getAppVersion } from '../api/appApi';
import { subscribeReturn } from '../services/appReturn';
import { isPutOff, putOff, updateStatus } from '../services/appVersion';
import { brand } from '../theme';

const AppUpdateContext = createContext({
  status: null,
  update: () => {},
  later: () => {},
});

// Whether this app must or can be updated: `status` 'required', 'available'
// (not put off) or null; `update()` opens the Play listing and `later()`
// hides the offer for LATER_FOR. Checked when the app opens and when it is
// opened again (appReturn); also on any return after a failed check or while
// an update is required, so it clears once staff lower the minimum. A failed
// check changes nothing: the app opens as usual.
export function AppUpdateProvider({ children }) {
  const [status, setStatus] = useState(null);
  const latestBuild = useRef(null);
  const required = useRef(false);

  useEffect(() => {
    let active = true;
    let checking = false;
    let failed = false;

    const check = async () => {
      if (checking) {
        return;
      }
      checking = true;
      try {
        const version = await getAppVersion();
        const next = updateStatus(version, DeviceInfo.getBuildNumber());
        const hidden =
          next === 'available' && (await isPutOff(version.latest_build));
        failed = false;
        if (active) {
          latestBuild.current = version?.latest_build ?? null;
          required.current = next === 'required';
          setStatus(hidden ? null : next);
        }
      } catch {
        failed = true;
      } finally {
        checking = false;
      }
    };

    check();
    const unsubscribe = subscribeReturn(reopened => {
      if (reopened || failed || required.current) {
        check();
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const update = useCallback(async () => {
    try {
      await Linking.openURL(brand.links.playStore);
      // Offered again on the next opening if they did not update.
      setStatus(current => (current === 'available' ? null : current));
    } catch {
      Alert.alert(
        'Unable to open Google Play',
        `Please open Google Play and search for ${brand.name}.`,
      );
    }
  }, []);

  const later = useCallback(() => {
    setStatus(null);
    putOff(latestBuild.current).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ status, update, later }),
    [status, update, later],
  );
  return (
    <AppUpdateContext.Provider value={value}>
      {children}
    </AppUpdateContext.Provider>
  );
}

export function useAppUpdate() {
  return useContext(AppUpdateContext);
}

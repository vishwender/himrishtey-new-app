import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';

import { subscribeIntroLogoShown } from '../hooks/useIntroAnimation';
import LoadingScreen from '../screens/LoadingScreen';

const FADE_DURATION = 250;
// If the Welcome logo never reports in, stop waiting after this long.
const LOGO_WAIT_TIMEOUT = 600;

// LoadingScreen on top of the app while the session is restored, then a
// short fade instead of a hard cut:
// - to the tabs (logged in): the whole loading screen fades out;
// - to Welcome: Welcome's logo starts exactly where this logo is, so once it
//   is on screen only the map and spinner fade (a fading second logo would
//   ghost).
// Never takes touches; unmounts when done. "Remove animations" skips fades.
export default function LoadingOverlay({ loading, toWelcome }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const [withoutLogo, setWithoutLogo] = useState(false);
  const [done, setDone] = useState(false);
  const logoShown = useRef(false);
  const onLogoShown = useRef(null);

  // Subscribe from the start: Welcome can report before the effect below.
  useEffect(
    () =>
      subscribeIntroLogoShown(() => {
        logoShown.current = true;
        onLogoShown.current?.();
      }),
    [],
  );

  useEffect(() => {
    if (loading) {
      return undefined;
    }
    let cancelled = false;
    let timer;

    const fadeOut = async () => {
      const reduceMotion =
        await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
      if (cancelled) {
        return;
      }
      if (reduceMotion) {
        setDone(true);
        return;
      }
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_DURATION,
        useNativeDriver: true,
      }).start(() => {
        if (!cancelled) {
          setDone(true);
        }
      });
    };

    if (!toWelcome) {
      fadeOut();
    } else {
      const handOver = () => {
        if (cancelled || onLogoShown.current === null) {
          return;
        }
        onLogoShown.current = null;
        clearTimeout(timer);
        setWithoutLogo(true);
        fadeOut();
      };
      onLogoShown.current = handOver;
      if (logoShown.current) {
        handOver();
      } else {
        timer = setTimeout(handOver, LOGO_WAIT_TIMEOUT);
      }
    }

    return () => {
      cancelled = true;
      onLogoShown.current = null;
      clearTimeout(timer);
    };
  }, [loading, toWelcome, opacity]);

  if (done) {
    return null;
  }
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity }]}
    >
      <LoadingScreen withoutLogo={withoutLogo} />
    </Animated.View>
  );
}

import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

const INTRO_DURATION = 600;
const CONTENT_SLIDE = 80;
// Never wait longer than this for a measurement, so content always appears.
const MEASURE_TIMEOUT = 200;

// Opening animation for the first screen after LoadingScreen: the logo
// starts in the centre of the screen, where LoadingScreen showed it, and
// glides up into place while the content slides up from below and fades in.
// Skipped when the phone's "Remove animations" setting is on. Runs once per
// mount.
//
// Usage: put rootRef on a full-screen View (collapsable={false}), and logoRef,
// onLayout={start} and logoStyle on an Animated.View around the logo; give
// contentStyle to the Animated.View(s) that should slide in.
// LoadingOverlay listens for the moment the intro logo is on screen, so it
// can drop its own copy of the logo in the same frame (no gap, no ghost).
const logoShownListeners = new Set();

export function subscribeIntroLogoShown(listener) {
  logoShownListeners.add(listener);
  return () => logoShownListeners.delete(listener);
}

export function notifyIntroLogoShown() {
  logoShownListeners.forEach(listener => listener());
}

export default function useIntroAnimation() {
  const rootRef = useRef(null);
  const logoRef = useRef(null);
  const started = useRef(false);
  const logoShift = useRef(new Animated.Value(0)).current;
  const content = useRef(new Animated.Value(0)).current;
  const [logoVisible, setLogoVisible] = useState(false);

  const start = useCallback(async () => {
    if (started.current) {
      return;
    }
    started.current = true;

    const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(
      () => false,
    );
    if (reduceMotion) {
      content.setValue(1);
      setLogoVisible(true);
      notifyIntroLogoShown();
      return;
    }

    const offset = await centreOffset(rootRef.current, logoRef.current);
    logoShift.setValue(offset);
    setLogoVisible(true);
    notifyIntroLogoShown();
    Animated.parallel([
      Animated.timing(logoShift, {
        toValue: 0,
        duration: INTRO_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(content, {
        toValue: 1,
        duration: INTRO_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [content, logoShift]);

  return {
    rootRef,
    logoRef,
    start,
    logoStyle: {
      opacity: logoVisible ? 1 : 0,
      transform: [{ translateY: logoShift }],
    },
    contentStyle: {
      opacity: content,
      transform: [
        {
          translateY: content.interpolate({
            inputRange: [0, 1],
            outputRange: [CONTENT_SLIDE, 0],
          }),
        },
      ],
    },
  };
}

// How far the logo is above the screen centre (0 if it cannot be measured).
function centreOffset(root, logo) {
  const measure = view =>
    new Promise(resolve => {
      if (!view?.measureInWindow) {
        resolve(null);
        return;
      }
      setTimeout(() => resolve(null), MEASURE_TIMEOUT);
      view.measureInWindow((x, y, width, height) => resolve({ y, height }));
    });
  return Promise.all([measure(root), measure(logo)]).then(([r, l]) =>
    r && l ? r.y + r.height / 2 - (l.y + l.height / 2) : 0,
  );
}

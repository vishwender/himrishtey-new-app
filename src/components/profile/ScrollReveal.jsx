import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { Animated, Easing } from 'react-native';

import useReduceMotion from '../../hooks/useReduceMotion';

// How far below its place a card starts, and how long it takes to rise.
const RISE = 48;
const RISE_DURATION = 450;
// A card rises once this much of its top has come into view.
const REVEAL_MARGIN = 40;

// Provided by a scrolling screen (ProfileScroll, the Profile Views list)
// through useScrollRevealHost: `getState()` → {y, viewport} (scroll position
// and the scroll area's height, null until measured), `getContent()` the
// scroll content's native view (to measure a card's place on the page),
// `subscribe(listener)` calls the listener on every scroll and when the
// viewport is measured (returns the unsubscribe), and `seen`, the
// `revealKey`s that have risen, so a list's card that is unmounted off
// screen and drawn again does not rise a second time.
export const ScrollRevealContext = createContext(null);

// For the scrolling screen: `value` for ScrollRevealContext.Provider,
// `scrollRef` for its ScrollView or FlatList, and `onScroll(y)` /
// `onViewport(height)` to call from its onScroll and onLayout.
export function useScrollRevealHost() {
  const scrollRef = useRef(null);
  const scrollY = useRef(0);
  const viewport = useRef(null);
  const listeners = useRef(new Set());
  const seen = useRef(new Set());
  return useMemo(() => {
    const notify = () => listeners.current.forEach(listener => listener());
    return {
      scrollRef,
      onScroll: y => {
        scrollY.current = y;
        notify();
      },
      onViewport: height => {
        viewport.current = height;
        notify();
      },
      value: {
        getState: () => ({ y: scrollY.current, viewport: viewport.current }),
        // A ScrollView's content view, or a FlatList's through its ScrollView.
        getContent: () => {
          const scroll = scrollRef.current;
          return (
            scroll?.getInnerViewRef?.() ??
            scroll?.getScrollRef?.()?.getInnerViewRef?.() ??
            null
          );
        },
        subscribe: listener => {
          listeners.current.add(listener);
          return () => listeners.current.delete(listener);
        },
        seen: seen.current,
      },
    };
  }, []);
}

// A card that slides up from below and fades in the first time it scrolls
// into view in a ProfileScroll, then stays (scrolling back up does not replay
// it). Cards already in view when the page opens rise at once. Outside a
// ProfileScroll, or with Remove animations on, it is drawn as it is.
// `revealKey` (e.g. a list item's key) remembers that it has risen.
export default function ScrollReveal({ children, style, revealKey }) {
  const scroll = useContext(ScrollRevealContext);
  const reduceMotion = useReduceMotion();
  const ref = useRef(null);
  // The card's top in the scroll content, once measured.
  const top = useRef(null);
  const shown = useRef(false);
  const progress = useRef(new Animated.Value(0)).current;
  const alreadySeen = revealKey != null && Boolean(scroll?.seen?.has(revealKey));
  const active = scroll != null && !reduceMotion && !alreadySeen;

  const reveal = () => {
    if (shown.current) {
      return;
    }
    shown.current = true;
    if (revealKey != null) {
      scroll?.seen?.add(revealKey);
    }
    Animated.timing(progress, {
      toValue: 1,
      duration: RISE_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const check = () => {
    if (shown.current || top.current == null || !scroll) {
      return;
    }
    const { y, viewport } = scroll.getState();
    if (viewport != null && top.current < y + viewport - REVEAL_MARGIN) {
      reveal();
    }
  };
  // The latest check, for the subscription made once.
  const checkRef = useRef(check);
  checkRef.current = check;

  useEffect(
    () => (scroll ? scroll.subscribe(() => checkRef.current()) : undefined),
    [scroll],
  );

  const measure = () => {
    const content = scroll?.getContent();
    if (!content || typeof ref.current?.measureLayout !== 'function') {
      // Cannot tell where it is: show it rather than leave it hidden.
      reveal();
      return;
    }
    ref.current.measureLayout(
      content,
      (_x, y) => {
        top.current = y;
        check();
      },
      reveal,
    );
  };

  if (!active) {
    return <Animated.View style={style}>{children}</Animated.View>;
  }
  return (
    <Animated.View
      ref={ref}
      onLayout={measure}
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [RISE, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

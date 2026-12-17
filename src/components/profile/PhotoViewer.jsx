import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  PanResponder,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import { colors, ICON_ROLES, spacing } from '../../theme';
import RoundButton from './RoundButton';
import {
  IDENTITY,
  distance,
  doubleTapTransform,
  fitSize,
  midpoint,
  panTransform,
  pinchTransform,
  releaseTransform,
} from './photoZoom';

// A tap shorter than this, moving less than TAP_SLOP, counts as a tap; two
// within DOUBLE_TAP_MS of each other and DOUBLE_TAP_SLOP apart are a double tap.
const TAP_MS = 250;
const TAP_SLOP = 10;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SLOP = 40;
const SETTLE_MS = 200;

// A profile photo shown whole (fitted, not cropped) over the full screen on
// a near-black background, with a round close button at the top left;
// Android's back gesture closes it too. Opened by tapping the photo in
// ProfileHero. Pinch zooms (1× to 4×, about the fingers), one finger drags
// a zoomed photo up to its edges, and a double tap zooms to 2× at that spot
// or back to fit. Built on PanResponder (no gesture packages); the maths is
// in photoZoom.js. The zoom resets each time it opens.
export default function PhotoViewer({ uri, visible, onClose, label }) {
  const insets = useSafeAreaInsets();
  const scale = useRef(new Animated.Value(1)).current;
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  // The transform as last set (the animated values cannot be read back
  // synchronously), the viewer's size and the photo's own size.
  const current = useRef(IDENTITY);
  const container = useRef({ width: 0, height: 0 });
  const imageSize = useRef(null);
  const gesture = useRef(null);
  const lastTap = useRef(null);

  const content = () => fitSize(container.current, imageSize.current);

  const set = next => {
    current.current = next;
    scale.setValue(next.scale);
    x.setValue(next.x);
    y.setValue(next.y);
  };

  const animateTo = next => {
    current.current = next;
    const timing = (value, toValue) =>
      Animated.timing(value, {
        toValue,
        duration: SETTLE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
    Animated.parallel([
      timing(scale, next.scale),
      timing(x, next.x),
      timing(y, next.y),
    ]).start();
  };

  // Each opening starts at fit.
  useEffect(() => {
    if (visible) {
      set(IDENTITY);
      lastTap.current = null;
    }
    // set only touches refs and animated values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, uri]);

  const responder = useMemo(() => {
    // Touch points measured from the viewer's centre.
    const points = touches =>
      Array.from(touches || []).map(t => ({
        x: t.pageX - container.current.width / 2,
        y: t.pageY - container.current.height / 2,
      }));

    // Starts (or restarts, when a finger is added or lifted) a gesture from
    // where the photo is now.
    const begin = touches => {
      const [a, b] = points(touches);
      const base = gesture.current || {};
      gesture.current = b
        ? {
            ...base,
            mode: 'pinch',
            start: current.current,
            mid: midpoint(a, b),
            distance: distance(a, b),
            multi: true,
          }
        : { ...base, mode: 'pan', start: current.current, point: a };
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => {
        scale.stopAnimation();
        x.stopAnimation();
        y.stopAnimation();
        const [first] = points(event.nativeEvent.touches);
        gesture.current = {
          startedAt: Date.now(),
          tapPoint: first,
          moved: false,
          multi: false,
        };
        begin(event.nativeEvent.touches);
      },
      onPanResponderMove: event => {
        const touches = event.nativeEvent.touches;
        const [a, b] = points(touches);
        if (!a) {
          return;
        }
        const g = gesture.current;
        if ((b ? 'pinch' : 'pan') !== g.mode) {
          begin(touches);
          return;
        }
        if (g.mode === 'pinch') {
          set(
            pinchTransform(
              g.start,
              g.mid,
              g.distance,
              midpoint(a, b),
              distance(a, b),
            ),
          );
          return;
        }
        if (g.tapPoint && distance(a, g.tapPoint) > TAP_SLOP) {
          g.moved = true;
        }
        set(panTransform(g.start, g.point, a, content(), container.current));
      },
      onPanResponderRelease: () => {
        const g = gesture.current || {};
        gesture.current = null;
        const now = Date.now();
        const isTap =
          g.tapPoint && !g.moved && !g.multi && now - g.startedAt < TAP_MS;
        if (!isTap) {
          lastTap.current = null;
          animateTo(
            releaseTransform(current.current, content(), container.current),
          );
          return;
        }
        const previous = lastTap.current;
        if (
          previous &&
          now - previous.at < DOUBLE_TAP_MS &&
          distance(previous.point, g.tapPoint) < DOUBLE_TAP_SLOP
        ) {
          lastTap.current = null;
          animateTo(
            doubleTapTransform(
              current.current,
              g.tapPoint,
              content(),
              container.current,
            ),
          );
          return;
        }
        lastTap.current = { at: now, point: g.tapPoint };
      },
      onPanResponderTerminate: () => {
        gesture.current = null;
        animateTo(
          releaseTransform(current.current, content(), container.current),
        );
      },
    });
    // The handlers read refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.screen}>
        <View
          style={styles.zoomArea}
          onLayout={event => {
            const { width, height } = event.nativeEvent.layout;
            container.current = { width, height };
          }}
          {...responder.panHandlers}
        >
          <Animated.View
            style={[
              styles.zoomArea,
              {
                transform: [{ translateX: x }, { translateY: y }, { scale }],
              },
            ]}
          >
            <Image
              source={{ uri }}
              style={styles.image}
              resizeMode="contain"
              onLoad={event => {
                const source = event?.nativeEvent?.source;
                if (source?.width && source?.height) {
                  imageSize.current = {
                    width: source.width,
                    height: source.height,
                  };
                }
              }}
              accessibilityLabel={label}
              accessibilityHint="Pinch to zoom. Double tap to zoom in or out."
            />
          </Animated.View>
        </View>
        <View
          style={[
            styles.close,
            { top: insets.top + spacing.sm, left: insets.left + spacing.md },
          ]}
        >
          <RoundButton
            label="Close photo"
            icon={X}
            color={ICON_ROLES.chrome}
            onPress={onClose}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.photoShade, overflow: 'hidden' },
  zoomArea: { flex: 1 },
  image: { flex: 1, width: '100%' },
  close: { position: 'absolute' },
});

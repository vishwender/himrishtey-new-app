import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';

import useReduceMotion from '../../hooks/useReduceMotion';
import { spacing } from '../../theme';
import RoundButton from './RoundButton';

// The height the arrows take at the page's bottom: a 44 dp button and the
// space around it (more below, for phones with no bottom inset).
const SPACE_BELOW = spacing.md + 2;
export const STEP_BUTTONS_SPACE = spacing.sm + 44 + SPACE_BELOW;

const SLIDE_TIME = 250;
// From its corner to just past the screen's edge.
const SLIDE_DISTANCE = 44 + spacing.md;

// The member profile's Previous and Next arrows, see-through round buttons
// floating in the page's bottom corners (touches between them reach the
// page), named for screen readers. While not `visible` they wait outside the
// screen's edges, out of reach of touches and screen readers; each then
// slides in from its own side (at once with Remove animations on). Previous is left out on the list's first profile (`onPrevious` null);
// Next stays, dimmed and disabled, when the list has no more (`ended`), read
// as "No more profiles". `busy` while the list loads its next page.
export default function ProfileStepButtons({
  onPrevious,
  onNext,
  busy = false,
  ended,
  visible = true,
}) {
  const reduceMotion = useReduceMotion();
  // 0: outside the screen, 1: in place.
  const shown = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    const toValue = visible ? 1 : 0;
    if (reduceMotion) {
      shown.setValue(toValue);
      return undefined;
    }
    const slide = Animated.timing(shown, {
      toValue,
      duration: SLIDE_TIME,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    slide.start();
    return () => slide.stop();
  }, [visible, reduceMotion, shown]);

  const slideFrom = distance => ({
    transform: [
      {
        translateX: shown.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
    ],
  });

  return (
    <Animated.View
      testID="profile-step-buttons"
      style={styles.row}
      pointerEvents={visible ? 'box-none' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      {onPrevious ? (
        <Animated.View style={slideFrom(-SLIDE_DISTANCE)}>
          <RoundButton
            glass="page"
            label="Previous profile"
            icon={ArrowLeft}
            onPress={onPrevious}
          />
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.next, slideFrom(SLIDE_DISTANCE)]}>
        <RoundButton
          glass="page"
          label={ended ? 'No more profiles' : 'Next profile'}
          icon={ArrowRight}
          onPress={onNext}
          busy={busy}
          disabled={Boolean(ended)}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: SPACE_BELOW,
    flexDirection: 'row',
  },
  // On the right, with or without Previous.
  next: { marginLeft: 'auto' },
});

import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';

import { colors, radius } from '../../theme';

// The member profile's Previous and Next buttons: see-through black round
// buttons with white arrows along the bottom, Previous at the left and Next
// at the right (the parent positions the row), named for screen readers.
// They fade in when shown. Previous is left out on the list's first profile
// (`onPrevious` null). `busy` while the list loads its next page; `ended`
// when the list has no more profiles: Next is then dimmed and disabled,
// read as "No more profiles".
export default function ProfileStepButtons({
  onPrevious,
  onNext,
  busy = false,
  ended,
  style,
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [opacity]);

  return (
    <Animated.View
      style={[styles.row, style, { opacity }]}
      pointerEvents="box-none"
    >
      {onPrevious ? (
        <StepButton
          label="Previous profile"
          icon={ArrowLeft}
          onPress={onPrevious}
        />
      ) : (
        <View />
      )}
      <StepButton
        label={ended ? 'No more profiles' : 'Next profile'}
        icon={ArrowRight}
        onPress={onNext}
        busy={busy}
        disabled={Boolean(ended)}
      />
    </Animated.View>
  );
}

function StepButton({ label, icon: Icon, onPress, busy, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || busy), busy }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.onPhoto} />
      ) : (
        <Icon size={24} color={colors.onPhoto} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  button: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.stepButton,
  },
  pressed: { backgroundColor: colors.stepButtonPressed },
  disabled: { opacity: 0.5 },
});

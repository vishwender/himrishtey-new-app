import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { BadgeCheck, Clock, MapPin, Sparkles } from 'lucide-react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import useReduceMotion from '../../hooks/useReduceMotion';
import { colors, radius, spacing, typography } from '../../theme';
import { ACTIVE_ICON_SCALE, springTo } from '../tabMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const ICON_SIZE = 16;
// The pills are 36 dp tall; this makes their touch area 48 dp.
const HIT_SLOP = { top: 6, bottom: 6 };
const SHADOW_HEIGHT = 6;

// Each tab's icon. `solid` ones are filled and come after the label.
const ICONS = {
  matches: { Icon: Sparkles },
  recent: { Icon: Clock },
  verified: { Icon: BadgeCheck, solid: true },
  nearby: { Icon: MapPin, solid: true },
};

// Stronger motion than the other tab rows (tabMotion). While pressed the
// icon and its pill shrink to these sizes, and bounce back on release.
const PRESSED_ICON = 0.7;
const PRESSED_PILL = 0.94;
const BOUNCE = { friction: 4, tension: 300, useNativeDriver: true };
// Once selected, the icon jumps to about 1.5 times its size (this share of
// ACTIVE_ICON_SCALE) with a twist, then settles at ACTIVE_ICON_SCALE.
const JUMP = 1.28;
const JUMP_TIME = 480;
const GROW_TIME = 140;

// Plays the jump when `active` turns on (not when the row first shows).
// Returns the icon's transform; `pressed` goes 0 → 1 while pressed.
function useIconJump(active, pressed, reduceMotion) {
  const size = useRef(new Animated.Value(active ? 1 : 0)).current;
  const jump = useRef(new Animated.Value(1)).current;
  const wasActive = useRef(active);
  useEffect(() => {
    const changed = wasActive.current !== active;
    wasActive.current = active;
    if (!changed || reduceMotion) {
      size.setValue(active ? 1 : 0);
      jump.setValue(1);
      return undefined;
    }
    jump.setValue(active ? 0 : 1);
    const animation = Animated.parallel([
      Animated.timing(size, {
        toValue: active ? 1 : 0,
        duration: GROW_TIME,
        useNativeDriver: true,
      }),
      Animated.timing(jump, {
        toValue: 1,
        duration: JUMP_TIME,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [active, reduceMotion, size, jump]);

  const grown = size.interpolate({
    inputRange: [0, 1],
    outputRange: [1, ACTIVE_ICON_SCALE],
  });
  const jumped = jump.interpolate({
    inputRange: [0, 0.3, 0.65, 1],
    outputRange: [1, JUMP, 0.92, 1],
  });
  const squeezed = pressed.interpolate({
    inputRange: [0, 1],
    outputRange: [1, PRESSED_ICON],
  });
  return [
    { scale: Animated.multiply(Animated.multiply(grown, jumped), squeezed) },
    {
      rotate: jump.interpolate({
        inputRange: [0, 0.2, 0.45, 0.7, 1],
        outputRange: ['0deg', '-20deg', '16deg', '-8deg', '0deg'],
      }),
    },
  ];
}

function TabIcon({ id, active }) {
  const { Icon, solid } = ICONS[id];
  if (!solid) {
    return (
      <Icon
        size={ICON_SIZE}
        color={active ? colors.onPrimary : colors.textSecondary}
      />
    );
  }
  // The fill, and the check or dot on it, swap colours when selected.
  const fill = active ? colors.onPrimary : colors.primary;
  // The mark is the pill's own colour, so the icon's outline does not show.
  const mark = active ? colors.primary : colors.surfaceSoft;
  return (
    <Icon size={ICON_SIZE + 2} color={mark} fill={fill}>
      {id === 'nearby' ? <Circle cx={12} cy={10} r={3} fill={mark} /> : null}
    </Icon>
  );
}

// One pill: it and its icon shrink while pressed, and the icon jumps when
// the pill becomes selected.
function CategoryTab({ tab, active, onSelect, reduceMotion }) {
  const pressed = useRef(new Animated.Value(0)).current;
  const iconTransform = useIconJump(active, pressed, reduceMotion);
  const pressTo = toValue => springTo(pressed, toValue, BOUNCE, reduceMotion);
  const pillScale = pressed.interpolate({
    inputRange: [0, 1],
    outputRange: [1, PRESSED_PILL],
  });

  const icon = ICONS[tab.id] ? (
    <Animated.View style={{ transform: iconTransform }}>
      <TabIcon id={tab.id} active={active} />
    </Animated.View>
  ) : null;
  const iconLast = ICONS[tab.id]?.solid;
  return (
    <AnimatedPressable
      onPress={() => onSelect(tab.id)}
      onPressIn={() => pressTo(1)}
      onPressOut={() => pressTo(0)}
      hitSlop={HIT_SLOP}
      style={[
        styles.pill,
        active && styles.pillActive,
        { transform: [{ scale: pillScale }] },
      ]}
      accessibilityRole="tab"
      accessibilityLabel={tab.short}
      accessibilityState={{ selected: active }}
    >
      {iconLast ? null : icon}
      <Text style={[styles.label, active && styles.labelActive]}>
        {tab.short}
      </Text>
      {iconLast ? icon : null}
    </AnimatedPressable>
  );
}

// Discover's categories (Matches, Recent, Verified, Near Me) as one row of
// pills, the selected one crimson. The pills spread across the row, which
// scrolls sideways when they do not fit (small phones, large text).
// tabs: [{id, short}], selected: id, onSelect(id).
export default function CategoryTabs({ tabs, selected, onSelect }) {
  const reduceMotion = useReduceMotion();
  const { width } = useWindowDimensions();
  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.row}
        accessibilityRole="tablist"
      >
        {tabs.map(tab => (
          <CategoryTab
            key={tab.id}
            tab={tab}
            active={tab.id === selected}
            onSelect={onSelect}
            reduceMotion={reduceMotion}
          />
        ))}
      </ScrollView>
      <View style={styles.line} />
      {/* A slight shadow below the line. Not an elevation shadow: Android
          also draws that above the bar, over the banner's fade. */}
      <Svg
        style={styles.shadow}
        width={Math.ceil(width) + 1}
        height={SHADOW_HEIGHT}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="tabsShadow" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.photoShade} stopOpacity="0.09" />
            <Stop
              offset="0.4"
              stopColor={colors.photoShade}
              stopOpacity="0.03"
            />
            <Stop offset="1" stopColor={colors.photoShade} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#tabsShadow)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  // The line and shadow separate the pills from the open category's title.
  bar: { backgroundColor: colors.surface },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider },
  shadow: { position: 'absolute', top: '100%', left: 0 },
  // A ScrollView grows to fill its column unless told not to.
  scroll: { flexGrow: 0, flexShrink: 0 },
  row: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 36,
    // Narrow enough for all four to fit a 411 dp wide phone.
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { ...typography.caption, color: colors.text },
  labelActive: { color: colors.onPrimary },
});

import React, { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { BadgeCheck, Clock, MapPin, Sparkles } from 'lucide-react-native';

import useReduceMotion from '../../hooks/useReduceMotion';
import { colors, spacing, typography } from '../../theme';
import {
  LINE_HEIGHT,
  PRESSED_ICON_SCALE,
  PRESS_SPRING,
  slidingLine,
  springTo,
  useIconPop,
  useSlidingIndex,
} from '../tabMotion';

const ICONS = {
  matches: Sparkles,
  recent: Clock,
  verified: BadgeCheck,
  nearby: MapPin,
};

// One tab: the icon pops when it becomes selected and shrinks while pressed.
function CategoryTab({ tab, active, onSelect, reduceMotion }) {
  const press = useRef(new Animated.Value(1)).current;
  const iconTransform = useIconPop(active, press, reduceMotion);
  const pressTo = toValue => springTo(press, toValue, PRESS_SPRING, reduceMotion);

  const Icon = ICONS[tab.id];
  const color = active ? colors.primary : colors.textSecondary;
  return (
    <Pressable
      onPress={() => onSelect(tab.id)}
      onPressIn={() => pressTo(PRESSED_ICON_SCALE)}
      onPressOut={() => pressTo(1)}
      style={styles.tab}
      accessibilityRole="tab"
      accessibilityLabel={tab.short}
      accessibilityState={{ selected: active }}
    >
      {Icon ? (
        <Animated.View style={{ transform: iconTransform }}>
          <Icon size={24} color={color} />
        </Animated.View>
      ) : null}
      <Text style={[styles.label, { color }]}>{tab.short}</Text>
      {/* Room for the shared underline, which CategoryTabs draws. */}
      <View style={styles.underlineSpace} />
    </Pressable>
  );
}

// One row of category tabs (Matches, Recent, Verified, Near Me), with one
// underline that slides to the selected tab. The tabs share the row equally,
// so the underline's place comes from the row's measured width.
// tabs: [{id, short}], selected: id, onSelect(id).
export default function CategoryTabs({ tabs, selected, onSelect }) {
  const reduceMotion = useReduceMotion();
  const [rowWidth, setRowWidth] = useState(0);
  const index = tabs.findIndex(tab => tab.id === selected);
  const position = useSlidingIndex(index, rowWidth > 0, reduceMotion);
  const line = slidingLine(position, rowWidth, tabs.length, spacing.md);

  return (
    <View
      style={styles.row}
      accessibilityRole="tablist"
      onLayout={event => setRowWidth(event.nativeEvent.layout.width)}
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
      {rowWidth > 0 && index >= 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.underline,
            { width: line.width, transform: [{ translateX: line.translateX }] },
          ]}
        />
      ) : null}
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
  },
  tab: { flex: 1, alignItems: 'center', gap: spacing.xs, minHeight: 48 },
  label: typography.caption,
  underlineSpace: { height: LINE_HEIGHT },
  underline: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: LINE_HEIGHT,
    backgroundColor: colors.primary,
  },
});

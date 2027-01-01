import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, X } from 'lucide-react-native';

import { colors, ICON_ROLES, radius, spacing, typography } from '../theme';
import FieldError, { fieldErrorStyle } from './FieldError';

const SEARCH_THRESHOLD = 10;
const OPEN_DURATION = 250;
const CLOSE_DURATION = 200;
const MAX_SHEET_HEIGHT = 0.7; // share of the screen
const DRAG_CLOSE_DISTANCE = 80;

// options: strings, or {value, label}. Labels are shown trimmed (some legacy
// values have stray spaces); the raw value is what onChange receives.
export function normalizeOptions(options = []) {
  return options.map(option =>
    typeof option === 'object' && option !== null
      ? {
          value: option.value,
          label: String(option.label ?? option.value).trim(),
        }
      : { value: option, label: String(option).trim() },
  );
}

// Multiple mode: the values toggled by `value` in `values`. Picking
// `exclusive` (e.g. 'Any') clears the rest, and picking another clears it.
export function toggleValue(values, value, exclusive) {
  if (values.includes(value)) {
    return values.filter(v => v !== value);
  }
  if (value === exclusive) {
    return [value];
  }
  return [...values.filter(v => v !== exclusive), value];
}

// Dropdown that opens as a bottom sheet: the screen dims, and a panel slides
// up holding the options (search box above SEARCH_THRESHOLD options). It is
// only as tall as the list needs, up to 70% of the screen. Closes on a pick,
// a tap on the dimmed area, the X, Back, or dragging the handle down.
// With `multiple` (see AppMultiSelect), value is an array, options toggle
// as checkboxes and the sheet stays open until Done (or the ways above).
// `emptyText` is shown in grey in the field while the value is '' (an "Any"
// option), instead of that option's label: "From: Any".
export default function AppSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  emptyText,
  error,
  disabled = false,
  style,
  multiple = false,
  exclusive,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const items = useMemo(() => normalizeOptions(options), [options]);
  const picked = multiple ? value || [] : [value];
  const isPicked = item => picked.includes(item.value);
  const shown = items
    .filter(isPicked)
    .map(item => item.label)
    .join(', ');
  const empty = Boolean(emptyText) && value === '';
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // 0 = closed (sheet below the screen), 1 = open.
  const progress = useRef(new Animated.Value(0)).current;
  // Extra downward offset while the handle is being dragged.
  const drag = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? items.filter(item => item.label.toLowerCase().includes(q))
      : items;
  }, [items, query]);

  useEffect(() => {
    if (!open) {
      return;
    }
    closing.current = false;
    drag.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: OPEN_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [open, progress, drag]);

  const close = () => {
    if (closing.current) {
      return;
    }
    closing.current = true;
    Animated.timing(progress, {
      toValue: 0,
      duration: CLOSE_DURATION,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setOpen(false);
      setQuery('');
    });
  };
  // Kept in a ref so the drag handler (created once) calls the latest close.
  const closeRef = useRef(close);
  closeRef.current = close;

  const dragHandler = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > DRAG_CLOSE_DISTANCE || g.vy > 0.5) {
          closeRef.current();
        } else {
          Animated.spring(drag, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () =>
        Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
    }),
  ).current;

  const sheetOffset = Animated.add(
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [screenHeight, 0],
    }),
    drag,
  );

  return (
    <View style={[styles.wrapper, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label || placeholder}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.field,
          error && styles.fieldError,
          disabled && styles.disabled,
        ]}
      >
        <Text
          style={[styles.value, (empty || !shown) && styles.placeholder]}
          numberOfLines={multiple ? 2 : 1}
        >
          {empty ? emptyText : shown || placeholder}
        </Text>
        <ChevronDown color={colors.textSecondary} size={20} />
      </Pressable>
      <FieldError message={error} />

      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={close}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.backdrop,
            { opacity: progress },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close list"
          />
        </Animated.View>
        <KeyboardAvoidingView
          // Padding on Android too: the Modal is edge-to-edge, so the window is
          // not resized for the keyboard.
          behavior="padding"
          style={[styles.sheetArea, { paddingTop: insets.top + spacing.xl }]}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheet,
              {
                maxHeight: screenHeight * MAX_SHEET_HEIGHT,
                paddingBottom: insets.bottom + spacing.sm,
                transform: [{ translateY: sheetOffset }],
              },
            ]}
          >
            <View {...dragHandler.panHandlers}>
              <View style={styles.handle} />
              <View style={styles.header}>
                <Text style={styles.title} numberOfLines={1}>
                  {label || placeholder}
                </Text>
                <Pressable
                  onPress={close}
                  accessibilityRole="button"
                  accessibilityLabel={multiple ? 'Done' : 'Close'}
                  hitSlop={12}
                >
                  {multiple ? (
                    <Text style={styles.done}>Done</Text>
                  ) : (
                    <X color={ICON_ROLES.close} size={24} />
                  )}
                </Pressable>
              </View>
            </View>
            {items.length > SEARCH_THRESHOLD ? (
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search"
                placeholderTextColor={colors.textSecondary}
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel={`Search ${label || ''}`.trim()}
                style={styles.search}
              />
            ) : null}
            <FlatList
              data={filtered}
              style={styles.list}
              keyExtractor={(item, index) => `${item.value}-${index}`}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={<Text style={styles.empty}>No matches</Text>}
              renderItem={({ item }) => {
                const isSelected = isPicked(item);
                return (
                  <Pressable
                    accessibilityRole={multiple ? 'checkbox' : 'button'}
                    accessibilityState={
                      multiple
                        ? { checked: isSelected }
                        : { selected: isSelected }
                    }
                    onPress={() => {
                      if (multiple) {
                        onChange(toggleValue(picked, item.value, exclusive));
                        return;
                      }
                      onChange(item.value);
                      close();
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.selectedText,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {isSelected ? (
                      <Check color={colors.primary} size={20} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.lg },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  field: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fieldError: fieldErrorStyle,
  disabled: { opacity: 0.5 },
  value: { ...typography.body, color: colors.text, flex: 1 },
  placeholder: { color: colors.textSecondary },
  // Positioned with StyleSheet.absoluteFill (absoluteFillObject is gone in
  // React Native 0.87).
  backdrop: { backgroundColor: colors.scrim },
  // Fills the screen; the sheet sits at the bottom and shrinks to fit.
  sheetArea: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    flexShrink: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    marginTop: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  // Grows with its options, shrinks (and scrolls) when space runs out.
  list: { flexGrow: 0, flexShrink: 1 },
  title: { ...typography.heading, color: colors.heading, flex: 1 },
  done: { ...typography.label, color: colors.primary },
  search: {
    ...typography.body,
    margin: spacing.lg,
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionPressed: { backgroundColor: colors.primarySoft },
  optionText: { ...typography.body, color: colors.text, flex: 1 },
  selectedText: {
    fontFamily: typography.label.fontFamily,
    color: colors.primary,
  },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    padding: spacing.xl,
  },
});

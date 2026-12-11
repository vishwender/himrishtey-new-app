import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown, X } from 'lucide-react-native';

import { colors, radius, spacing, typography } from '../theme';

const SEARCH_THRESHOLD = 10;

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

export default function AppSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  error,
  disabled = false,
  style,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const items = useMemo(() => normalizeOptions(options), [options]);
  const selected = items.find(item => item.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? items.filter(item => item.label.toLowerCase().includes(q))
      : items;
  }, [items, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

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
          style={[styles.value, !selected && styles.placeholder]}
          numberOfLines={1}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <ChevronDown color={colors.textSecondary} size={20} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={close}
        statusBarTranslucent
      >
        <SafeAreaView style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {label || placeholder}
            </Text>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={12}
            >
              <X color={colors.text} size={24} />
            </Pressable>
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
            keyExtractor={(item, index) => `${item.value}-${index}`}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            ListEmptyComponent={<Text style={styles.empty}>No matches</Text>}
            renderItem={({ item }) => {
              const isSelected = item.value === value;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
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
        </SafeAreaView>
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
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fieldError: { borderColor: colors.error },
  disabled: { opacity: 0.5 },
  value: { ...typography.body, color: colors.text, flex: 1 },
  placeholder: { color: colors.textSecondary },
  error: { ...typography.caption, color: colors.error, marginTop: spacing.xs },
  sheet: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { ...typography.heading, color: colors.heading, flex: 1 },
  search: {
    ...typography.body,
    margin: spacing.lg,
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.border,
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

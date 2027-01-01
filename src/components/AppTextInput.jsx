import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';

import { colors, radius, spacing, typography } from '../theme';
import FieldError, { fieldErrorStyle } from './FieldError';

// Password fields (secureTextEntry) get an eye button to show or hide the
// text. Each field starts hidden and toggles on its own. icon is an optional
// lucide icon component shown at the left inside the field. A `multiline`
// field is a textarea: about five lines tall, text from the top left, growing
// with its text up to twice that, then scrolling.
export default function AppTextInput({
  label,
  error,
  icon: Icon,
  style,
  onFocus,
  onBlur,
  secureTextEntry,
  multiline,
  ...inputProps
}) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isPassword = Boolean(secureTextEntry);
  const EyeIcon = revealed ? EyeOff : Eye;

  return (
    <View style={[styles.wrapper, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          multiline && styles.fieldMultiline,
          focused && styles.fieldFocused,
          error && styles.fieldError,
        ]}
      >
        {Icon ? (
          <View style={styles.icon} pointerEvents="none">
            <Icon
              size={20}
              color={focused ? colors.primary : colors.textSecondary}
            />
          </View>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          style={[
            styles.input,
            Icon && styles.inputWithIcon,
            multiline && styles.inputMultiline,
          ]}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : undefined}
          onFocus={event => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={event => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...inputProps}
          secureTextEntry={isPassword && !revealed}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setRevealed(r => !r)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={spacing.xs}
            style={styles.eye}
          >
            <EyeIcon size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      <FieldError message={error} />
    </View>
  );
}

// About five lines of body text with the padding.
const TEXTAREA_HEIGHT = 128;

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.lg },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  fieldMultiline: { alignItems: 'stretch' },
  fieldFocused: { borderColor: colors.primary },
  fieldError: fieldErrorStyle,
  input: {
    ...typography.body,
    flex: 1,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    color: colors.text,
  },
  icon: { paddingLeft: spacing.lg },
  inputWithIcon: { paddingLeft: spacing.md },
  inputMultiline: {
    minHeight: TEXTAREA_HEIGHT,
    maxHeight: TEXTAREA_HEIGHT * 2,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  eye: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
});

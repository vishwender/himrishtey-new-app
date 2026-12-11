import React, { useContext } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HeaderHeightContext } from '@react-navigation/elements';

import { colors, spacing } from '../theme';

// Scrolling screens (forms) keep their fields above the keyboard. The app is
// edge-to-edge, so Android does not resize the window for the keyboard
// (adjustResize has no effect): KeyboardAvoidingView shrinks the scroll area
// instead, and Android's ScrollView scrolls the focused field into view. The
// header height is the offset because the view's position is measured from
// below the navigation header.
export default function Screen({
  children,
  scroll = false,
  edges = ['top', 'left', 'right'],
  style,
}) {
  const headerHeight = useContext(HeaderHeightContext) ?? 0;

  if (!scroll) {
    return (
      <SafeAreaView style={styles.safe} edges={edges}>
        <View style={[styles.content, styles.fill, style]}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      <SafeAreaView style={styles.safe} edges={edges}>
        <ScrollView
          contentContainerStyle={[styles.content, style]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: { padding: spacing.lg },
});

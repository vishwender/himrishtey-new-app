import React, { useContext, useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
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
// instead, and Android's ScrollView scrolls the focused field into view. On
// Android the view's measured position already includes the navigation
// header, so there is no offset: adding the header height left an empty gap
// of that height above the keyboard. iOS (not set up yet) measures from below
// the header, so there the header height is the offset.
//
// header and footer are drawn full width (no padding) above and below the
// content, inside the safe area, and do not scroll (e.g. BorderBand). The
// footer is hidden while the keyboard is open so it does not take room from
// the form.
export default function Screen({
  children,
  scroll = false,
  edges = ['top', 'left', 'right'],
  style,
  header = null,
  footer = null,
}) {
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const keyboardOpen = useKeyboardOpen(Boolean(footer));
  const shownFooter = keyboardOpen ? null : footer;

  if (!scroll) {
    return (
      <SafeAreaView style={styles.safe} edges={edges}>
        {header}
        <View style={[styles.content, styles.fill, style]}>{children}</View>
        {shownFooter}
      </SafeAreaView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
    >
      <SafeAreaView style={styles.safe} edges={edges}>
        {header}
        <ScrollView
          contentContainerStyle={[styles.content, style]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {shownFooter}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

// True while the on-screen keyboard is shown. Only listens when enabled.
function useKeyboardOpen(enabled) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled) {
      setOpen(false);
      return undefined;
    }
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [enabled]);
  return open;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: { padding: spacing.lg },
});

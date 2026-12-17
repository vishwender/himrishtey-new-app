import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { colors, ICON_ROLES, spacing } from '../theme';

const BAR_HEIGHT = 56;
const BACK_SIZE = 48;

// Header for the signed-out screens (native stack `header` option): a bar
// with the back arrow, right below the status bar.
// The stack measures this view, so HeaderHeightContext (and Screen's
// keyboard offset) stay correct. The back arrow only shows when there is a
// screen to go back to.
export default function BandHeader({ navigation, back }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        {back ? (
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            android_ripple={{
              color: colors.primarySoft,
              borderless: true,
              radius: BACK_SIZE / 2,
            }}
            style={styles.back}
          >
            <ArrowLeft size={24} color={ICON_ROLES.chrome} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The divider marks where scrolled content goes under the bar.
  root: {
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  back: {
    width: BACK_SIZE,
    height: BACK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

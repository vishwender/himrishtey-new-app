import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { colors, ICON_ROLES, spacing, typography } from '../theme';

const BAR_HEIGHT = 56;
const BACK_SIZE = 48;

// Header for the detail and signed-out screens (native stack `header`
// option): a bar right below the status bar with the back arrow and the
// page's title (the `title` option, see pageTitles; none on the signed-out
// forms), which so stays in view while the page scrolls. A long title
// shrinks a little to fit small phones.
// The stack measures this view, so HeaderHeightContext (and Screen's
// keyboard offset) stay correct. The back arrow only shows when there is a
// screen to go back to.
export default function BandHeader({ navigation, back, options }) {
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
        {options?.title ? (
          <Text
            style={[styles.title, !back && styles.titleAlone]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            accessibilityRole="header"
          >
            {options.title}
          </Text>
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
  title: {
    ...typography.heading,
    flex: 1,
    color: colors.heading,
    marginLeft: spacing.xs,
    marginRight: spacing.md,
  },
  titleAlone: { marginLeft: spacing.md },
  back: {
    width: BACK_SIZE,
    height: BACK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

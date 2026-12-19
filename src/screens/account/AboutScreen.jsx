import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import DeviceInfo from 'react-native-device-info';
import {
  FileText,
  Info,
  RotateCcw,
  // Scale, // Open source licences: hidden for now, see below.
  Shield,
  ShieldCheck,
} from 'lucide-react-native';

import BrandLogo, { useLogoSize } from '../../components/BrandLogo';
import Screen from '../../components/Screen';
import AccountRow, {
  ROW_OPEN_DELAY,
} from '../../components/account/AccountRow';
import {
  brand,
  colors,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { ABOUT_PAGES } from './aboutView';
import { SETTINGS_SHAKE, versionLabel } from './settingsView';

const ICONS = {
  about: Info,
  file: FileText,
  shield: Shield,
  refund: RotateCcw,
  child: ShieldCheck,
};

// The logo here is smaller than on the signed-out screens.
const LOGO_SCALE = 0.7;

// About (signed-in stack, from Settings' About row): the logo and the app's
// version (selectable, for support), the brand's policy pages (ABOUT_PAGES,
// each opening Information) and Open source licences (Licences; hidden for
// now, commented out below until the legal team decides). Rows shake
// their icon and open ROW_OPEN_DELAY later, as in Settings.
export default function AboutScreen() {
  const navigation = useNavigation();
  const logo = useLogoSize();
  const version = versionLabel(
    DeviceInfo.getVersion(),
    DeviceInfo.getBuildNumber(),
  );

  const row = (icon, title, subtitle, onPress) => (
    <AccountRow
      icon={icon}
      iconAnimation={SETTINGS_SHAKE}
      pressDelay={ROW_OPEN_DELAY}
      title={title}
      subtitle={subtitle}
      onPress={onPress}
    />
  );

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <View style={styles.identity}>
        <BrandLogo
          style={{
            width: logo.width * LOGO_SCALE,
            height: logo.height * LOGO_SCALE,
          }}
        />
        <Text style={styles.title} accessibilityRole="header">
          About {brand.name}
        </Text>
        <Text style={styles.version} selectable>
          {version}
        </Text>
      </View>

      <Text style={styles.sectionTitle} accessibilityRole="header">
        Policies
      </Text>
      <View style={styles.card}>
        {ABOUT_PAGES.map((page, index) => (
          <View key={page.key} style={index ? styles.divided : null}>
            {row(ICONS[page.icon], page.title, undefined, () =>
              navigation.navigate('Information', { page: page.page }),
            )}
          </View>
        ))}
      </View>

      {/* Open source licences: hidden until the legal team decides whether
          to show them. To bring it back, uncomment this block and the Scale
          import above; the Licences screen, its route and licences.json are
          still in place.
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Software
      </Text>
      <View style={styles.card}>
        {row(
          Scale,
          'Open source licences',
          'Packages and fonts this app is built with',
          () => navigation.navigate('Licences'),
        )}
      </View>
      */}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  identity: { alignItems: 'center', paddingTop: spacing.md },
  title: {
    ...typography.title,
    color: colors.heading,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  version: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.xl,
  },
  // As Settings' cards.
  card: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.border },
});

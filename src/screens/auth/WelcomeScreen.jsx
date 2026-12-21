import React from 'react';
import {
  Animated,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LogIn, UserPlus } from 'lucide-react-native';

import AppButton from '../../components/AppButton';
import BorderBand from '../../components/BorderBand';
import BrandLogo from '../../components/BrandLogo';
import Ornament from '../../components/Ornament';
import Screen from '../../components/Screen';
import { cardStyle } from '../../components/profile/ProfileSectionCard';
import useIntroAnimation from '../../hooks/useIntroAnimation';
import { brand, colors, spacing, typography } from '../../theme';

// First screen when nobody is logged in. Headline and tagline are the
// himrishtey.com hero text.
export default function WelcomeScreen({ navigation }) {
  const intro = useIntroAnimation();

  return (
    <View ref={intro.rootRef} style={styles.root} collapsable={false}>
      <Screen edges={['top', 'bottom', 'left', 'right']} style={styles.content}>
        <View style={styles.body}>
          <View style={styles.hero}>
            <Animated.View
              ref={intro.logoRef}
              onLayout={intro.start}
              collapsable={false}
              style={[styles.logo, intro.logoStyle]}
            >
              <BrandLogo />
            </Animated.View>
            <Animated.View style={intro.contentStyle}>
              <Text style={styles.title} accessibilityRole="header">
                {'We Connect Hearts,\nNot Just Relationships'}
              </Text>
              <Text style={styles.subtitle}>
                Find your forever from the hills.
              </Text>
              <Ornament style={styles.ornament} />
            </Animated.View>
          </View>

          <Animated.View style={intro.contentStyle}>
            <View style={styles.card}>
              <AppButton
                title="Log in"
                icon={LogIn}
                onPress={() => navigation.navigate('Login')}
              />
              <AppButton
                title="Sign up"
                icon={UserPlus}
                variant="secondary"
                onPress={() => navigation.navigate('SignUp')}
                style={styles.register}
              />
            </View>

            <View style={styles.linkRow}>
              <TextLink title="Terms & Conditions" url={brand.links.terms} />
              <Text style={styles.separator}> · </Text>
              <TextLink title="Privacy Policy" url={brand.links.privacy} />
            </View>
            <View style={styles.linkRow}>
              <Text style={styles.muted}>Need help? </Text>
              <TextLink
                title="Contact Support"
                onPress={() => navigation.navigate('Help')}
              />
            </View>
          </Animated.View>
        </View>
        {/* The band fades in with the content (no slide). */}
        <Animated.View style={{ opacity: intro.contentStyle.opacity }}>
          <BorderBand />
        </Animated.View>
      </Screen>
    </View>
  );
}

// A website link, opened in the phone's browser.
// Opens `url` in the browser, or runs `onPress` instead.
function TextLink({ title, url, onPress }) {
  return (
    <Pressable
      onPress={onPress || (() => Linking.openURL(url).catch(() => {}))}
      accessibilityRole={onPress ? 'button' : 'link'}
      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
    >
      {({ pressed }) => (
        <Text style={[styles.link, pressed && styles.linkPressed]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // The band runs edge to edge; the padding is on the body above it.
  content: { padding: 0 },
  body: { flex: 1, padding: spacing.lg, paddingBottom: spacing.xl },
  hero: { flex: 1, justifyContent: 'center' },
  logo: { alignSelf: 'center', marginBottom: spacing.xxl },
  title: {
    ...typography.display,
    color: colors.heading,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  ornament: { marginTop: spacing.md },
  // The two buttons are one card with the soft shadow; the links stay below.
  card: { ...cardStyle, gap: 0 },
  register: { marginTop: spacing.md },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: spacing.md,
  },
  link: { ...typography.label, color: colors.primary },
  linkPressed: { color: colors.primaryPressed },
  separator: { ...typography.label, color: colors.textSecondary },
  muted: { ...typography.label, color: colors.textSecondary },
});

import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import AppButton from '../../components/AppButton';
import BrandLogo from '../../components/BrandLogo';
import Screen from '../../components/Screen';
import useIntroAnimation from '../../hooks/useIntroAnimation';
import { colors, spacing, typography } from '../../theme';

// First screen when nobody is logged in. Headline and tagline are the
// himrishtey.com hero text.
export default function WelcomeScreen({ navigation }) {
  const intro = useIntroAnimation();

  return (
    <View ref={intro.rootRef} style={styles.root} collapsable={false}>
      <Screen
        edges={['top', 'bottom', 'left', 'right']}
        style={styles.content}
      >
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
              We Connect Hearts, Not Just Relationships
            </Text>
            <Text style={styles.subtitle}>
              Find your forever from the hills.
            </Text>
          </Animated.View>
        </View>

        <Animated.View style={intro.contentStyle}>
          <AppButton
            title="Log in"
            onPress={() => navigation.navigate('Login')}
          />
          <AppButton
            title="Register"
            variant="secondary"
            onPress={() => navigation.navigate('SignUp')}
            style={styles.register}
          />
        </Animated.View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: spacing.xl },
  hero: { flex: 1, justifyContent: 'center' },
  logo: { alignSelf: 'center', marginBottom: spacing.xxl },
  title: {
    ...typography.title,
    color: colors.heading,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  register: { marginTop: spacing.md },
});

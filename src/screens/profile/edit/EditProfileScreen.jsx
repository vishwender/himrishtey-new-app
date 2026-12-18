import React, { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  CalendarDays,
  GraduationCap,
  Heart,
  Leaf,
  MapPin,
  Sparkles,
  User,
  Users,
} from 'lucide-react-native';

import { getCurrentMember } from '../../../api/authApi';
import Screen from '../../../components/Screen';
import CompletionBar from '../../../components/CompletionBar';
import AccountRow from '../../../components/account/AccountRow';
import { useAuth } from '../../../context/AuthContext';
import { colors, radius, shadows, spacing, typography } from '../../../theme';
import { completionPercent } from '../../account/accountView';
import {
  EDIT_SECTIONS,
  missingByForm,
  optionalByForm,
} from './editProfileForm';

const ICONS = {
  user: User,
  calendar: CalendarDays,
  sparkles: Sparkles,
  education: GraduationCap,
  location: MapPin,
  family: Users,
  leaf: Leaf,
  heart: Heart,
};

// Edit My Profile: the old app's hub awaiting redesign. Profile Completion
// and one row per section (EDIT_SECTIONS); rows whose form is not built yet
// say "Coming soon". Each row lists the fields it still needs for 100%
// (missingByForm, from the API's profile_completion_sections), and under it
// the empty fields that do not count (optionalByForm), as "Optional: …".
// Each form saves on its own. The completion is read
// with getCurrentMember on focus (read only, never refreshUser), so it
// updates after a form saves; the session's `user` is shown until then.
export default function EditProfileScreen() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const version = useRef(0);
  const memberId = user?.id;

  const load = useCallback(async () => {
    const current = ++version.current;
    setLoading(true);
    setError('');
    try {
      const member = await getCurrentMember();
      if (current !== version.current) {
        return;
      }
      if (String(member?.id) !== String(memberId)) {
        throw new Error('');
      }
      setProfile(member);
    } catch (err) {
      if (current === version.current) {
        setError(err?.message || 'Unable to refresh your profile.');
      }
    } finally {
      if (current === version.current) {
        setLoading(false);
      }
    }
  }, [memberId]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        version.current += 1;
      };
    }, [load]),
  );

  const completion = completionPercent(profile || user);
  const missing = missingByForm(profile || user);
  const optional = optionalByForm(profile || user);
  const hasMissing = Object.keys(missing).length > 0;

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={load}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.title} accessibilityRole="header">
          Edit My Profile
        </Text>
        <Text style={styles.muted}>
          Keep your matrimonial profile complete and up to date.
        </Text>

        <View style={[styles.card, styles.cardTinted]}>
          <View style={styles.completionRow}>
            <Text style={styles.label}>Profile Completion</Text>
            <Text style={styles.percent}>{`${completion}%`}</Text>
          </View>
          <CompletionBar value={completion} />
          {completion >= 100 ? (
            <Text style={styles.hint}>Your profile is complete.</Text>
          ) : hasMissing ? (
            <Text style={styles.hint}>
              Fill in the details listed under each section below to reach 100%.
            </Text>
          ) : null}
          {missing.other ? (
            <Text style={styles.hint}>
              {`Also needed: ${missing.other.join(', ')}.`}
            </Text>
          ) : null}
        </View>

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Text style={styles.error}>{error}</Text>
            <Pressable
              onPress={load}
              disabled={loading}
              style={styles.retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading your profile"
            >
              <Text style={styles.link}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.sectionTitle} accessibilityRole="header">
          Profile Sections
        </Text>
        <View style={[styles.card, styles.list]}>
          {EDIT_SECTIONS.map((section, index) => (
            <View key={section.key} style={index ? styles.divided : null}>
              <AccountRow
                icon={ICONS[section.icon]}
                title={section.title}
                subtitle={section.subtitle}
                noteLabel="To complete"
                note={missing[section.key]?.join(', ')}
                optionalNote={
                  optional[section.key]
                    ? `Optional: ${optional[section.key].join(', ')}`
                    : undefined
                }
                onPress={
                  section.route
                    ? () => navigation.navigate(section.route)
                    : undefined
                }
              />
            </View>
          ))}
        </View>

        <Text style={styles.footer}>
          Changes to each section are saved separately.
        </Text>
      </ScrollView>
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  label: { ...typography.label, color: colors.heading },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error },
  errorBox: { marginTop: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  card: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  // The completion card stands out with the soft crimson tint (as the
  // Account tab's profile card).
  cardTinted: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.divider,
  },
  completionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  percent: { ...typography.label, color: colors.primary },
  hint: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.xl,
  },
  list: { paddingVertical: 0 },
  divided: { borderTopWidth: 1, borderTopColor: colors.border },
  footer: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
});

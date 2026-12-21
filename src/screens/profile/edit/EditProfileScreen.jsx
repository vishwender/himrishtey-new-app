import React, { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  CalendarDays,
  Camera,
  GraduationCap,
  Heart,
  Leaf,
  MapPin,
  Sparkles,
  User,
  Users,
} from 'lucide-react-native';

import Screen from '../../../components/Screen';
import AccountRow, {
  ROW_OPEN_DELAY,
} from '../../../components/account/AccountRow';

export { ROW_OPEN_DELAY };
import { useAuth } from '../../../context/AuthContext';
import useRefetchOnFocus from '../../../hooks/useRefetchOnFocus';
import useCurrentMember from '../../../query/useCurrentMember';
import { colors, radius, shadows, spacing, typography } from '../../../theme';
import {
  EDIT_SECTIONS,
  missingByForm,
  optionalByForm,
} from './editProfileForm';

const ICONS = {
  camera: Camera,
  user: User,
  calendar: CalendarDays,
  sparkles: Sparkles,
  education: GraduationCap,
  location: MapPin,
  family: Users,
  leaf: Leaf,
  heart: Heart,
};

// Edit Profile: the old app's hub awaiting redesign. One row per section
// (EDIT_SECTIONS: My Photos, then the forms); rows whose form is not built yet say "Coming soon". Each
// row lists the fields it still needs for 100% (missingByForm, from the
// API's profile_completion_sections), and under it the empty fields that do
// not count (optionalByForm), as "Optional: …"; fields no form here edits
// are listed below the rows as "Also needed: …". Each form saves on its
// own. The profile is the shared useCurrentMember query, reread each time the
// hub is shown again (read only, never refreshUser) and updated by each
// form's save, so the notes update after a save; the session's
// `user` is shown until then.
export default function EditProfileScreen() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const [refreshing, setRefreshing] = useState(false);
  // The shared profile query: refetched each time the screen is shown
  // again; a form's save puts its result there (useStoreMember).
  const profileQuery = useCurrentMember();
  const profile = profileQuery.data ?? null;
  const loading = profileQuery.isFetching;
  const error = profileQuery.isError
    ? profileQuery.error?.message || 'Unable to refresh your profile.'
    : '';
  const load = () => profileQuery.refetch();
  useRefetchOnFocus(load);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const missing = missingByForm(profile || user);
  const optional = optionalByForm(profile || user);

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.title} accessibilityRole="header">
          Edit Profile
        </Text>
        <Text style={styles.muted}>
          Keep your matrimonial profile complete and up to date.
        </Text>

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
                iconAnimation="shake"
                pressDelay={ROW_OPEN_DELAY}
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
        {missing.other ? (
          <Text style={styles.hint}>
            {`Also needed: ${missing.other.join(', ')}.`}
          </Text>
        ) : null}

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

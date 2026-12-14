import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Bookmark,
  Briefcase,
  Check,
  Flag,
  GraduationCap,
  Heart,
  MapPin,
  Ruler,
  Send,
  Share2,
  User,
  X,
} from 'lucide-react-native';

import { addShortlist, sendInterest } from '../../api/discoverApi';
import {
  cancelInterest,
  getInterestStatus,
  getLikeStatus,
  getMemberProfile,
  getShortlistStatus,
  removeShortlist,
  setLiked,
} from '../../api/memberApi';
import AppButton from '../../components/AppButton';
import ProfileIdBadge from '../../components/ProfileIdBadge';
import SectionTitle from '../../components/profile/SectionTitle';
import Screen from '../../components/Screen';
import VerifiedBadge from '../../components/VerifiedBadge';
import ContactDetails from '../../components/profile/ContactDetails';
import ReportProfileSheet from '../../components/profile/ReportProfileSheet';
import { memberPhotoUrl } from '../../config/images';
import { notifyMemberActed } from '../../services/memberEvents';
import {
  colors,
  ICON_ROLES,
  iconColor,
  radius,
  spacing,
  typography,
} from '../../theme';
import { isVerifiedMember, memberAge } from '../home/discoverFeed';
import {
  display,
  interestButton,
  profileLocation,
  profileSections,
  shareMessage,
} from './memberProfile';

// Status of one of the member's relations to this profile (interest,
// shortlist, like): loading until checked, saving while changing it.
const UNKNOWN = { value: null, loading: true, saving: false, error: '' };

// Another member's full profile, opened with route.params.profileId:
// photo (Verified and profile ID badges, Share and Like), summary, detail
// sections with data, contact details (unlock with coins), Report, and a
// bottom bar with the interest and shortlist buttons. Interest and
// shortlist changes are announced with notifyMemberActed so the Discover
// feed drops or keeps the card.
export default function MemberProfileScreen({ route }) {
  const profileId = route?.params?.profileId;
  const { width } = useWindowDimensions();
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [interest, setInterest] = useState(UNKNOWN);
  const [shortlist, setShortlist] = useState(UNKNOWN);
  const [like, setLike] = useState(UNKNOWN);
  const [reportOpen, setReportOpen] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const alive = useRef(true);
  // Synchronous lock so a double tap cannot start two changes.
  const busy = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Checks one relation and stores it with its setter.
  const check = useCallback(async (request, setState) => {
    setState(previous => ({ ...previous, loading: true, error: '' }));
    try {
      const value = await request();
      if (alive.current) {
        setState({ value, loading: false, saving: false, error: '' });
      }
    } catch (err) {
      if (alive.current) {
        setState({
          ...UNKNOWN,
          loading: false,
          error: err?.message || 'Unable to check.',
        });
      }
    }
  }, []);

  useEffect(() => {
    let current = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (!profileId) {
          throw new Error('Profile ID is missing.');
        }
        const profile = await getMemberProfile(profileId);
        if (!current) {
          return;
        }
        setMember(profile);
        setLoading(false);
        if (profile?.id) {
          check(() => getInterestStatus(profile.id), setInterest);
          check(() => getShortlistStatus(profile.id), setShortlist);
          check(() => getLikeStatus(profile.id), setLike);
        }
      } catch (err) {
        if (current) {
          setError(err?.message || 'Unable to load profile.');
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      current = false;
    };
  }, [profileId, attempt, check]);

  // Runs a change on one relation, one change at a time. On failure it
  // alerts and asks for a status recheck before another try.
  const change = async (setState, run, failureTitle) => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setState(previous => ({ ...previous, saving: true }));
    try {
      await run();
    } catch (err) {
      Alert.alert(failureTitle, err?.message || 'Please try again.');
      // The change may have happened before the error (e.g. a timeout):
      // ask the member to recheck before trying again.
      if (alive.current) {
        setState(previous => ({
          ...previous,
          error: 'Please check the status before trying again.',
        }));
      }
    } finally {
      busy.current = false;
      if (alive.current) {
        setState(previous => ({ ...previous, saving: false }));
      }
    }
  };

  const doSendInterest = () =>
    change(
      setInterest,
      async () => {
        const data = await sendInterest(member.id);
        if (data?.sent !== true) {
          throw new Error('The interest was not confirmed.');
        }
        setInterest(previous => ({
          ...previous,
          value: {
            sent: true,
            interest: { id: data.id, status: String(data.status ?? '0') },
          },
        }));
        notifyMemberActed(member.id, true);
        Alert.alert('Interest sent', 'Your interest has been sent.');
      },
      'Unable to send interest',
    );

  const doCancelInterest = () => {
    const id = interest.value?.interest?.id;
    if (!id) {
      return;
    }
    Alert.alert('Cancel interest', 'Cancel your pending interest?', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel interest',
        style: 'destructive',
        onPress: () =>
          change(
            setInterest,
            async () => {
              if (!(await cancelInterest(id))) {
                throw new Error('The cancellation was not confirmed.');
              }
              setInterest(previous => ({
                ...previous,
                value: { sent: false, interest: null },
              }));
              notifyMemberActed(member.id, false);
              Alert.alert('Interest cancelled', 'Your interest was cancelled.');
            },
            'Unable to cancel',
          ),
      },
    ]);
  };

  const toggleShortlist = () =>
    change(
      setShortlist,
      async () => {
        const next = !shortlist.value;
        if (next) {
          const data = await addShortlist(member.id);
          if (data?.shortlisted !== true) {
            throw new Error('The shortlist was not confirmed.');
          }
        } else if (await removeShortlist(member.id)) {
          throw new Error('The removal was not confirmed.');
        }
        setShortlist(previous => ({ ...previous, value: next }));
        notifyMemberActed(member.id, next);
      },
      'Shortlist',
    );

  const toggleLike = () =>
    change(
      setLike,
      async () => {
        const liked = await setLiked(member.id, !like.value);
        setLike(previous => ({ ...previous, value: liked }));
      },
      'Like unavailable',
    );

  const share = async () => {
    try {
      await Share.share({ message: shareMessage(member) });
    } catch {
      Alert.alert('Unable to share', 'Please try sharing this profile again.');
    }
  };

  if (loading) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.muted}>Loading profile...</Text>
      </Screen>
    );
  }

  if (error || !member) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        <Text style={styles.error}>{error || 'Profile unavailable.'}</Text>
        <AppButton title="Retry" onPress={() => setAttempt(n => n + 1)} />
      </Screen>
    );
  }

  const age = memberAge(member);
  const location = profileLocation(member);
  const photo = memberPhotoUrl(member.photo);
  const interestInfo = interestButton(interest.value);
  const interestBusy = interest.loading || interest.saving;
  const shortlistBusy = shortlist.loading || shortlist.saving;
  const InterestIcon =
    interestInfo.action === 'cancel' ? X : interestInfo.action ? Send : Check;

  const bottomBar = (
    <View style={styles.bottomBar}>
      <AppButton
        title={interestInfo.label}
        icon={InterestIcon}
        onPress={
          interestInfo.action === 'cancel' ? doCancelInterest : doSendInterest
        }
        loading={interestBusy}
        disabled={!interestInfo.action || Boolean(interest.error)}
        style={styles.barButton}
      />
      <AppButton
        title={shortlist.value ? 'Shortlisted' : 'Shortlist'}
        icon={Bookmark}
        iconFilled={Boolean(shortlist.value)}
        variant="secondary"
        onPress={toggleShortlist}
        loading={shortlistBusy}
        disabled={Boolean(shortlist.error)}
        style={styles.barButton}
      />
    </View>
  );

  return (
    <Screen
      scroll
      edges={['left', 'right', 'bottom']}
      style={styles.content}
      footer={bottomBar}
    >
      <View style={[styles.hero, { height: Math.min(width * 1.1, 520) }]}>
        {photo && failedPhoto !== photo ? (
          <Image
            source={{ uri: photo }}
            style={styles.heroImage}
            resizeMode="cover"
            onError={() => setFailedPhoto(photo)}
            accessibilityLabel="Member profile photo"
          />
        ) : (
          <User size={96} color={ICON_ROLES.placeholder} />
        )}
        <View style={styles.badges} pointerEvents="none">
          {isVerifiedMember(member) ? <VerifiedBadge /> : <View />}
          {display(member.profile_id) ? (
            <ProfileIdBadge profileId={display(member.profile_id)} />
          ) : null}
        </View>
        <View style={styles.heroActions}>
          <Pressable
            onPress={share}
            style={styles.roundButton}
            accessibilityRole="button"
            accessibilityLabel="Share profile"
            disabled={!member.profile_id}
          >
            <Share2 size={22} color={iconColor(Share2)} />
          </Pressable>
          <Pressable
            onPress={
              like.error
                ? () => check(() => getLikeStatus(member.id), setLike)
                : toggleLike
            }
            style={styles.roundButton}
            accessibilityRole="button"
            accessibilityLabel={
              like.error
                ? 'Retry like status'
                : like.value
                ? 'Unlike profile'
                : 'Like profile'
            }
            accessibilityState={{
              selected: Boolean(like.value),
              busy: like.loading || like.saving,
            }}
            disabled={like.loading || like.saving}
          >
            {like.loading || like.saving ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Heart
                size={22}
                color={iconColor(Heart)}
                fill={like.value ? iconColor(Heart) : 'transparent'}
              />
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={styles.name}>
            {display(member.full_name) || 'Member'}
            {age ? `, ${age}` : ''}
          </Text>
          <View style={styles.inline}>
            <MapPin size={16} color={iconColor(MapPin)} />
            <Text style={styles.muted}>
              {location || 'Location not specified'}
            </Text>
          </View>
          <View style={styles.stats}>
            <Stat icon={Ruler} label="Height" value={member.height} />
            <Stat
              icon={GraduationCap}
              label="Education"
              value={member.education}
            />
            <Stat
              icon={Briefcase}
              label="Profession"
              value={member.occupation}
            />
          </View>
        </View>

        {profileSections(member, age).map(section => (
          <View key={section.title} style={styles.card}>
            <SectionTitle title={section.title} />
            {section.description ? (
              <Text style={styles.description}>{section.description}</Text>
            ) : null}
            {section.rows.map(row => (
              <View key={row.label} style={styles.row}>
                <Text style={styles.rowLabel}>{row.label}</Text>
                <Text style={styles.rowValue}>{row.value}</Text>
              </View>
            ))}
          </View>
        ))}

        <ContactDetails memberId={member.id} />

        <StatusError
          state={interest}
          label="Retry interest status"
          onRetry={() => check(() => getInterestStatus(member.id), setInterest)}
        />
        <StatusError
          state={shortlist}
          label="Retry shortlist status"
          onRetry={() =>
            check(() => getShortlistStatus(member.id), setShortlist)
          }
        />

        <Pressable
          onPress={() => setReportOpen(true)}
          style={styles.report}
          accessibilityRole="button"
          accessibilityLabel="Report profile"
        >
          <Flag size={17} color={iconColor(Flag)} />
          <Text style={styles.reportText}>Report Profile</Text>
        </Pressable>
      </View>

      {reportOpen ? (
        <ReportProfileSheet
          profileId={member.profile_id}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </Screen>
  );
}

function Stat({ icon: Icon, label, value }) {
  const text = display(value);
  if (!text) {
    return null;
  }
  return (
    <View style={styles.stat}>
      <Icon size={18} color={iconColor(Icon)} />
      <Text style={styles.statValue} numberOfLines={2}>
        {text}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function StatusError({ state, label, onRetry }) {
  if (!state.error) {
    return null;
  }
  return (
    <View style={styles.statusError}>
      <Text style={styles.error}>{state.error}</Text>
      <Pressable
        onPress={onRetry}
        disabled={state.loading}
        accessibilityRole="button"
      >
        <Text style={styles.retry}>{label}</Text>
      </Pressable>
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  content: { padding: 0 },
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  heroImage: { ...StyleSheet.absoluteFill },
  badges: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing.md,
  },
  heroActions: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roundButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  body: { padding: spacing.lg, gap: spacing.md },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  name: { ...typography.title, color: colors.heading },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
  },
  statValue: { ...typography.label, color: colors.text, textAlign: 'center' },
  statLabel: { ...typography.caption, color: colors.textSecondary },
  description: { ...typography.body, color: colors.text },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: {
    ...typography.label,
    color: colors.text,
    flexShrink: 1,
    textAlign: 'right',
  },
  muted: { ...typography.body, color: colors.textSecondary },
  error: { ...typography.body, color: colors.error, textAlign: 'center' },
  statusError: { alignItems: 'center', gap: spacing.xs },
  retry: { ...typography.label, color: colors.primary },
  report: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
  },
  reportText: { ...typography.label, color: colors.error },
  bottomBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  barButton: { flex: 1, paddingHorizontal: spacing.sm },
});

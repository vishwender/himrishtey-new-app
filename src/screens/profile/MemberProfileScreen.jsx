import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  LIKE_ADDED_MESSAGE,
  LIKE_REMOVED_MESSAGE,
  SHORTLIST_ADDED_MESSAGE,
} from '../../components/home/memberActions';
import {
  Bookmark,
  Briefcase,
  Check,
  Flag,
  GraduationCap,
  Heart,
  HeartHandshake,
  IdCard,
  MapPin,
  Send,
  Sparkles,
  Share2,
  Users,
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
import { memberPhotoUrl, photoBlurRadius } from '../../config/images';
import { notifyMemberActed } from '../../services/memberEvents';
import {
  colors,
  iconColor,
  iconTone,
  radius,
  spacing,
  typography,
} from '../../theme';
import { isVerifiedMember, memberAge } from '../home/discoverFeed';
import {
  display,
  glanceFacts,
  inRows,
  interestButton,
  profileLocation,
  profileSections,
  shareMessage,
} from './memberProfile';
import MemberPlaceholder from '../../components/MemberPlaceholder';
import PhotoShade, { photoTextShadow } from '../../components/PhotoShade';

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
        if (next) {
          ToastAndroid.show(SHORTLIST_ADDED_MESSAGE, ToastAndroid.LONG);
        }
      },
      'Shortlist',
    );

  const toggleLike = () =>
    change(
      setLike,
      async () => {
        const liked = await setLiked(member.id, !like.value);
        setLike(previous => ({ ...previous, value: liked }));
        ToastAndroid.show(
          liked ? LIKE_ADDED_MESSAGE : LIKE_REMOVED_MESSAGE,
          ToastAndroid.SHORT,
        );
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
  const facts = glanceFacts(member);
  const photo = memberPhotoUrl(member.photo);
  const interestInfo = interestButton(interest.value);
  const interestBusy = interest.loading || interest.saving;
  const shortlistBusy = shortlist.loading || shortlist.saving;
  const InterestIcon =
    interestInfo.action === 'cancel' ? X : interestInfo.action ? Send : Check;

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <View style={[styles.hero, { height: Math.min(width * 1.2, 560) }]}>
        {photo && failedPhoto !== photo ? (
          <Image
            source={{ uri: photo }}
            style={styles.heroImage}
            resizeMode="cover"
            blurRadius={photoBlurRadius(member)}
            onError={() => setFailedPhoto(photo)}
            accessibilityLabel="Member profile photo"
          />
        ) : (
          <MemberPlaceholder
            gender={member.gender}
            iconSize={96}
            resizeMode="cover"
          />
        )}
        {/* Name and location over the photo's lower part, on a shade. */}
        <PhotoShade height="55%" />
        <View style={styles.badges} pointerEvents="none">
          {isVerifiedMember(member) ? <VerifiedBadge /> : <View />}
          {display(member.profile_id) ? (
            <ProfileIdBadge profileId={display(member.profile_id)} />
          ) : null}
        </View>
        <View style={styles.heroInfo}>
          <View style={styles.heroText}>
            <Text style={styles.name} accessibilityRole="header">
              {display(member.full_name) || 'Member'}
              {age ? `, ${age}` : ''}
            </Text>
            <View style={styles.inline}>
              <View style={styles.detailIcon}>
                <MapPin size={13} color={iconColor(MapPin)} />
              </View>
              <Text style={styles.heroLocation}>
                {location || 'Location not specified'}
              </Text>
            </View>
          </View>
          {/* Actions, top to bottom: Send/Cancel Interest (the main one,
              crimson while it sends), Shortlist, Like, Share. */}
          <View style={styles.heroActions}>
            <RoundButton
              label={interestInfo.label}
              icon={InterestIcon}
              primary={interestInfo.action === 'send'}
              onPress={
                interestInfo.action === 'cancel'
                  ? doCancelInterest
                  : doSendInterest
              }
              busy={interestBusy}
              disabled={!interestInfo.action || Boolean(interest.error)}
            />
            <RoundButton
              label={shortlist.value ? 'Shortlisted' : 'Shortlist'}
              icon={Bookmark}
              filled={Boolean(shortlist.value)}
              selected={Boolean(shortlist.value)}
              onPress={toggleShortlist}
              busy={shortlistBusy}
              disabled={Boolean(shortlist.error)}
            />
            <RoundButton
              label={
                like.error
                  ? 'Retry like status'
                  : like.value
                  ? 'Unlike profile'
                  : 'Like profile'
              }
              icon={Heart}
              filled={Boolean(like.value)}
              selected={Boolean(like.value)}
              onPress={
                like.error
                  ? () => check(() => getLikeStatus(member.id), setLike)
                  : toggleLike
              }
              busy={like.loading || like.saving}
            />
            <RoundButton
              label="Share profile"
              icon={Share2}
              onPress={share}
              disabled={!member.profile_id}
            />
          </View>
        </View>
      </View>

      <View style={styles.body}>
        {facts.length ? (
          <View style={styles.card}>
            <SectionTitle title="Profile Highlights" icon={IdCard} />
            <View style={styles.separator} />
            <View style={styles.facts}>
              {inRows(facts).map(row => (
                <View key={row[0].key} style={styles.factRow}>
                  {row.map(fact => (
                    <Fact key={fact.key} fact={fact} />
                  ))}
                  {row.length < 2 ? <View style={styles.fact} /> : null}
                </View>
              ))}
            </View>
          </View>
        ) : null}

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

// One "at a glance" fact: its icon in a tinted square, the label and the
// value.
function Fact({ fact }) {
  const Icon = FACT_ICONS[fact.key];
  return (
    <View
      style={styles.fact}
      accessible
      accessibilityLabel={`${fact.label}: ${fact.value}`}
    >
      <View style={[styles.factIcon, { backgroundColor: iconTone(Icon).soft }]}>
        <Icon size={17} color={iconColor(Icon)} />
      </View>
      <View style={styles.factText}>
        <Text style={styles.factLabel}>{fact.label}</Text>
        <Text style={styles.factValue} numberOfLines={2}>
          {fact.value}
        </Text>
      </View>
    </View>
  );
}

// A round icon button over the photo. `primary`: crimson with a white
// icon (Send Interest); otherwise white with the icon in its own colour,
// `filled` for an on state (Shortlisted, Liked). The label is read by
// screen readers.
function RoundButton({
  label,
  icon: Icon,
  primary = false,
  filled = false,
  selected,
  busy = false,
  disabled = false,
  onPress,
}) {
  const color = primary ? colors.onPrimary : iconColor(Icon);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.roundButton,
        primary && styles.roundPrimary,
        pressed && (primary ? styles.roundPrimaryPressed : styles.roundPressed),
        disabled && styles.roundDisabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy, selected }}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={primary ? colors.onPrimary : colors.primary}
        />
      ) : (
        <Icon size={22} color={color} fill={filled ? color : 'none'} />
      )}
    </Pressable>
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

// Icons of the "at a glance" facts, by glanceFacts key.
const FACT_ICONS = {
  marital: HeartHandshake,
  religion: Sparkles,
  caste: Users,
  education: GraduationCap,
  profession: Briefcase,
};

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  content: { padding: 0 },
  // The photo fills the hero; the name, location and the Share and Like
  // buttons sit over its lower part on PhotoShade, as on the Discover card.
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    overflow: 'hidden',
  },
  heroInfo: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    padding: spacing.lg,
  },
  heroText: { flex: 1, gap: spacing.sm },
  detailIcon: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  heroLocation: {
    ...typography.body,
    color: colors.onPhotoMuted,
    flex: 1,
    ...photoTextShadow,
  },
  heroImage: { ...StyleSheet.absoluteFill },
  badges: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing.md,
  },
  heroActions: { gap: spacing.sm },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  roundPressed: { backgroundColor: colors.primarySoft },
  roundPrimary: { backgroundColor: colors.primary },
  roundPrimaryPressed: { backgroundColor: colors.primaryPressed },
  roundDisabled: { opacity: 0.6 },
  body: { padding: spacing.lg, gap: spacing.md },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  name: { ...typography.title, color: colors.onPhoto, ...photoTextShadow },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  // At a glance: two facts a row.
  // A line between a card's title and its content.
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  facts: { gap: spacing.md },
  factRow: { flexDirection: 'row', gap: spacing.md },
  fact: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  factIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factText: { flex: 1 },
  factLabel: { ...typography.caption, color: colors.textSecondary },
  factValue: { ...typography.label, color: colors.text },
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
});

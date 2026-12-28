import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  PanResponder,
  Pressable,
  Share,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import DuotoneIcon from '../../components/DuotoneIcon';
import {
  LIKE_ADDED_MESSAGE,
  LIKE_REMOVED_MESSAGE,
  SHORTLIST_ADDED_MESSAGE,
} from '../../components/home/memberActions';
import {
  Bookmark,
  Check,
  Flag,
  Heart,
  Send,
  Share2,
  X,
} from 'lucide-react-native';

import { useQuery } from '@tanstack/react-query';

import {
  getInterestStatus,
  getLikeStatus,
  getMemberProfile,
  getShortlistStatus,
} from '../../api/memberApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import TopiLoader from '../../components/TopiLoader';
import ContactDetails from '../../components/profile/ContactDetails';
import ProfileHero from '../../components/profile/ProfileHero';
import ProfileHighlights from '../../components/profile/ProfileHighlights';
import ProfileSectionCard, {
  cardStyle,
} from '../../components/profile/ProfileSectionCard';
import ProfileStepButtons from '../../components/profile/ProfileStepButtons';
import PlainBackButton from '../../components/profile/PlainBackButton';
import ProfileScroll from '../../components/profile/ProfileScroll';
import ReportProfileSheet from '../../components/profile/ReportProfileSheet';
import RoundButton from '../../components/profile/RoundButton';
import ScrollReveal from '../../components/profile/ScrollReveal';
import { photoBlurRadius } from '../../config/images';
import { useAuth } from '../../context/AuthContext';
import { queryKeys } from '../../query/keys';
import { useRelationActions } from '../../query/relations';
import {
  isSideways,
  nextProfileId,
  previousProfileId,
  profileList,
  swipeStep,
} from '../../services/profileQueue';
import { colors, spacing, typography } from '../../theme';
import { memberAge } from '../home/discoverFeed';
import {
  display,
  glanceFacts,
  interestButton,
  lastSeenInfo,
  profileLocation,
  profileSections,
  shareMessage,
} from './memberProfile';

const ALL_EDGES = ['top', 'left', 'right', 'bottom'];
// Previous and Next show once the page has scrolled this far.
const STEP_BUTTONS_AFTER = 100;

const RECHECK_MESSAGE = 'Please check the status before trying again.';

// One of the member's relations to this profile (interest, shortlist,
// like), a cached query checked afresh each time the profile opens
// (`staleTime: 0`: another screen may have changed it meanwhile); the
// relation mutations (query/relations.js) store each change in it. `state`
// is {value, loading, saving, error}: loading while it is checked, so the
// button waits for the answer; saving while it is changed. After a failed
// change the status is unsure (it may have changed before a timeout) until
// it is rechecked.
function useRelation(memberId, otherId, kind, request) {
  const queryKey = queryKeys.memberRelation(memberId, otherId, kind);
  const query = useQuery({
    queryKey,
    queryFn: () => request(otherId),
    enabled: Boolean(otherId),
    staleTime: 0,
  });
  const [saving, setSaving] = useState(false);
  const [unsure, setUnsure] = useState(false);
  const loading = query.isFetching || query.isPending;

  let error = '';
  if (query.isError) {
    error = query.error?.message || 'Unable to check.';
  } else if (unsure && !loading) {
    error = RECHECK_MESSAGE;
  }

  return {
    state: {
      value: query.isError ? null : query.data ?? null,
      loading,
      saving,
      error,
    },
    setSaving,
    setUnsure,
    recheck: async () => {
      const result = await query.refetch();
      if (result.isSuccess) {
        setUnsure(false);
      }
    },
  };
}

// Another member's full profile, opened with route.params.profileId. No
// header: the photo fills the screen (ProfileScroll, ProfileHero) with the
// back button, badges and the round Interest, Shortlist, Like and Share
// buttons; then Profile Highlights, detail sections, contact details
// (unlock with coins) and Report. Interest, shortlist and like changes go
// through the relation mutations (query/relations.js), which store them in
// the relation queries this screen reads, so every card shows them too (the
// Discover feed drops or keeps the card). Opened from a list (route.params.listKey,
// see profileQueue), swiping left opens the list's next profile and swiping
// right the previous one, and once the page has scrolled Previous and Next
// buttons show along the bottom. Each replaces this screen (so Back still
// returns to the list); Next loads the list's next page when needed.
export default function MemberProfileScreen({ route, navigation }) {
  const profileId = route?.params?.profileId;
  const listKey = route?.params?.listKey;
  const goBack = () => navigation?.goBack();

  const { user } = useAuth();
  const memberId = user?.id ?? null;
  // The profile, cached: stepping back to a profile seen a moment ago shows
  // it at once (refetched in the background once 30 s old).
  const profileQuery = useQuery({
    queryKey: queryKeys.memberProfile(memberId, profileId),
    queryFn: () => getMemberProfile(profileId),
    enabled: Boolean(profileId),
  });
  const member = profileQuery.data ?? null;
  const loading = Boolean(profileId) && profileQuery.isPending;
  let error = '';
  if (!profileId) {
    error = 'Profile ID is missing.';
  } else if (!member && profileQuery.isError) {
    error = profileQuery.error?.message || 'Unable to load profile.';
  }
  const interestRelation = useRelation(
    memberId,
    member?.id,
    'interest',
    getInterestStatus,
  );
  const shortlistRelation = useRelation(
    memberId,
    member?.id,
    'shortlist',
    getShortlistStatus,
  );
  const likeRelation = useRelation(memberId, member?.id, 'like', getLikeStatus);
  const actions = useRelationActions();
  const interest = interestRelation.state;
  const shortlist = shortlistRelation.state;
  const like = likeRelation.state;
  const [reportOpen, setReportOpen] = useState(false);
  const [nextBusy, setNextBusy] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const alive = useRef(true);
  // The list as it was when this profile opened, so Next still knows where
  // it was if this member leaves the list meanwhile (see nextProfileId).
  const snapshot = useRef(null);
  if (snapshot.current === null) {
    snapshot.current = profileList(listKey)?.ids() || [];
  }
  // Synchronous lock so a double tap cannot start two changes.
  const busy = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Runs a change on one relation, one change at a time. On failure it
  // alerts and asks for a status recheck before another try.
  const change = async (relation, run, failureTitle) => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    relation.setSaving(true);
    try {
      await run();
    } catch (err) {
      Alert.alert(failureTitle, err?.message || 'Please try again.');
      // The change may have happened before the error (e.g. a timeout):
      // ask the member to recheck before trying again.
      relation.setUnsure(true);
    } finally {
      busy.current = false;
      relation.setSaving(false);
    }
  };

  const doSendInterest = () =>
    change(
      interestRelation,
      async () => {
        await actions.sendInterest(member.id);
        Alert.alert('Interest sent', 'Your interest has been sent.');
      },
      'Unable to send interest',
    );

  const doCancelInterest = () => {
    const id = interest.value?.interest?.id;
    if (!id) {
      return;
    }
    Alert.alert('Cancel interest?', 'Cancel your pending interest?', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel interest',
        style: 'destructive',
        onPress: () =>
          change(
            interestRelation,
            async () => {
              await actions.cancelInterest({
                otherId: member.id,
                interestId: id,
              });
              Alert.alert('Interest cancelled', 'Your interest was cancelled.');
            },
            'Unable to cancel',
          ),
      },
    ]);
  };

  const toggleShortlist = () =>
    change(
      shortlistRelation,
      async () => {
        const next = !shortlist.value;
        if (next) {
          await actions.addShortlist(member.id);
        } else {
          await actions.removeShortlist(member.id);
        }
        if (next) {
          ToastAndroid.show(SHORTLIST_ADDED_MESSAGE, ToastAndroid.LONG);
        }
      },
      'Shortlist',
    );

  const toggleLike = () =>
    change(
      likeRelation,
      async () => {
        const liked = await actions.setLike({
          otherId: member.id,
          liked: !like.value,
        });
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

  const goNext = async () => {
    const list = profileList(listKey);
    if (!list || nextBusy) {
      return;
    }
    let id = nextProfileId(list.ids(), profileId, snapshot.current);
    if (!id && list.hasMore()) {
      setNextBusy(true);
      try {
        await list.loadMore();
      } catch {
        // The list shows its own error; Next stays to try again.
      }
      if (!alive.current) {
        return;
      }
      setNextBusy(false);
      id = nextProfileId(list.ids(), profileId, snapshot.current);
    }
    if (id) {
      navigation?.replace('MemberProfile', {
        profileId: id,
        listKey,
        step: 'next',
      });
    }
  };

  const goPrevious = () => {
    const list = profileList(listKey);
    const id = list
      ? previousProfileId(list.ids(), profileId, snapshot.current)
      : null;
    if (id) {
      // `step: 'previous'` makes the stack animate it like going back.
      navigation?.replace('MemberProfile', {
        profileId: id,
        listKey,
        step: 'previous',
      });
    }
  };

  // Swipes left and right step through the list. The latest handlers are
  // read through a ref, as the responder is made once.
  const steps = useRef({});
  steps.current = { next: goNext, previous: goPrevious };
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => isSideways(g),
      onPanResponderTerminationRequest: () => true,
      onPanResponderRelease: (_, g) => {
        const which = swipeStep(g);
        if (which && profileList(listKey)) {
          steps.current[which]();
        }
      },
    }),
  ).current;

  const onScrollY = y => {
    const next = y > STEP_BUTTONS_AFTER;
    setScrolled(current => (current === next ? current : next));
  };

  // Shown only when opened from a list that is still there; on a loaded
  // profile only once the page has scrolled.
  const stepList = profileList(listKey);
  const stepButtons = visible =>
    stepList && visible ? (
      <ProfileStepButtons
        style={styles.steps}
        onPrevious={
          previousProfileId(stepList.ids(), profileId, snapshot.current)
            ? goPrevious
            : null
        }
        onNext={goNext}
        busy={nextBusy}
        ended={
          !nextBusy &&
          !nextProfileId(stepList.ids(), profileId, snapshot.current) &&
          !stepList.hasMore()
        }
      />
    ) : null;
  const swipeHandlers = stepList ? swipe.panHandlers : {};

  // No header on this screen: the loading and error states have their own
  // back arrow, and the profile has one on its photo.
  if (loading) {
    return (
      <Screen edges={ALL_EDGES} style={styles.plain}>
        <PlainBackButton onPress={goBack} />
        <View style={styles.center}>
          <TopiLoader message="Loading profile..." />
        </View>
      </Screen>
    );
  }

  if (error || !member) {
    return (
      <Screen edges={ALL_EDGES} style={styles.plain}>
        <View style={styles.fill} {...swipeHandlers}>
          <PlainBackButton onPress={goBack} />
          <View style={styles.center}>
            <Text style={styles.error}>{error || 'Profile unavailable.'}</Text>
            <AppButton title="Retry" onPress={() => profileQuery.refetch()} />
          </View>
          {stepButtons(true)}
        </View>
      </Screen>
    );
  }

  const age = memberAge(member);
  const location = profileLocation(member);
  const facts = glanceFacts(member);
  const interestInfo = interestButton(interest.value);
  const interestBusy = interest.loading || interest.saving;
  const shortlistBusy = shortlist.loading || shortlist.saving;
  const InterestIcon =
    interestInfo.action === 'cancel' ? X : interestInfo.action ? Send : Check;

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.content}>
      <View style={styles.fill} {...swipeHandlers}>
        <ProfileScroll
          onBack={goBack}
          onScrollY={onScrollY}
          renderHero={height => (
            <ProfileHero
              member={member}
              age={age}
              location={location}
              blurRadius={photoBlurRadius(member)}
              height={height}
              onBack={goBack}
            >
              {/* Actions, top to bottom: Send/Cancel Interest (the main one,
            crimson while it sends), Shortlist, Like, Share. */}
              <RoundButton
                label={interestInfo.label}
                icon={InterestIcon}
                primary={interestInfo.action === 'send'}
                animation={interestInfo.action === 'send' ? 'fly' : 'pop'}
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
                animation="pop"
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
                animation="beat"
                filled={Boolean(like.value)}
                selected={Boolean(like.value)}
                onPress={like.error ? likeRelation.recheck : toggleLike}
                busy={like.loading || like.saving}
              />
              <RoundButton
                label="Share profile"
                icon={Share2}
                animation="wiggle"
                onPress={share}
                disabled={!member.profile_id}
              />
            </ProfileHero>
          )}
        >
          <View style={[styles.body, stepList && styles.bodyWithSteps]}>
            {/* Each card rises into view as the page scrolls to it. */}
            <ScrollReveal>
              <ProfileHighlights
                facts={facts}
                profileId={display(member.profile_id)}
                lastSeen={lastSeenInfo(member.last_active_date)}
                style={styles.card}
              />
            </ScrollReveal>

            {profileSections(member, age).map(section => (
              <ScrollReveal key={section.key}>
                <ProfileSectionCard
                  title={section.title}
                  description={section.description}
                  rows={section.rows}
                  emptyText={section.emptyText}
                />
              </ScrollReveal>
            ))}

            <ScrollReveal>
              <ContactDetails memberId={member.id} />
            </ScrollReveal>

            <StatusError
              state={interest}
              label="Retry interest status"
              onRetry={interestRelation.recheck}
            />
            <StatusError
              state={shortlist}
              label="Retry shortlist status"
              onRetry={shortlistRelation.recheck}
            />

            <Pressable
              onPress={() => setReportOpen(true)}
              style={styles.report}
              accessibilityRole="button"
              accessibilityLabel="Report profile"
            >
              <DuotoneIcon icon={Flag} size={17} />
              <Text style={styles.reportText}>Report Profile</Text>
            </Pressable>
          </View>
        </ProfileScroll>
        {stepButtons(scrolled)}
      </View>

      {reportOpen ? (
        <ReportProfileSheet
          memberId={member.id}
          profileId={member.profile_id}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </Screen>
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
  plain: { padding: spacing.xs },
  fill: { flex: 1 },
  body: { padding: spacing.lg, gap: spacing.md },
  // Room below Report Profile for the Previous and Next buttons (48 dp).
  bodyWithSteps: { paddingBottom: 48 + spacing.lg * 2 },
  steps: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
  },
  card: cardStyle,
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

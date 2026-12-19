import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bookmark, BookmarkX, Send, X } from 'lucide-react-native';

import AppButton from '../AppButton';
import { spacing } from '../../theme';
import { interestAction, shortlistAction } from './memberActions';

const INTEREST_ICONS = { send: Send, cancel: X };
// Each icon's tap animation (tapMotion): the paper plane flies, the rest pop.
const INTEREST_ANIMATIONS = { send: 'fly', cancel: 'pop' };

// The Send Interest and Shortlist buttons of a member card, from the
// member's state (memberActionState). The interest button shows Send
// Interest, Cancel Interest, or a disabled Accepted / Interest Rejected;
// the shortlist button Shortlist or Shortlisted, or Remove when
// `removeLabel` is set (the Shortlisted list). `onPhoto` draws them small
// for a photo card: Send Interest stays crimson, the rest are glass.
// `size` ('regular' or 'small') overrides the button size, e.g. small on
// the Activities cards.
export default function MemberActionButtons({
  state,
  busy = false,
  removeLabel,
  onInterest,
  onShortlist,
  onPhoto = false,
  size: sizeProp,
  style,
}) {
  const quiet = onPhoto ? 'glass' : 'secondary';
  const size = sizeProp || (onPhoto ? 'small' : 'regular');
  const interest = interestAction(state?.interestStatus);
  const shortlist = shortlistAction(Boolean(state?.shortlisted));
  const removing = shortlist.action === 'remove';
  const shortlistLabel =
    removing && removeLabel ? removeLabel : shortlist.label;
  // Shortlisted: a filled bookmark; Shortlist an outline one.
  const shortlistIcon = removing && removeLabel ? BookmarkX : Bookmark;
  const shortlistFilled = removing && !removeLabel;

  return (
    <View style={[styles.actions, style]}>
      <AppButton
        title={interest.label}
        icon={INTEREST_ICONS[interest.action]}
        iconAnimation={INTEREST_ANIMATIONS[interest.action]}
        variant={interest.action === 'send' ? 'primary' : quiet}
        size={size}
        onPress={onInterest}
        disabled={busy || !interest.action}
        style={styles.action}
      />
      <AppButton
        title={shortlistLabel}
        icon={shortlistIcon}
        iconFilled={shortlistFilled}
        iconAnimation="pop"
        variant={quiet}
        size={size}
        onPress={onShortlist}
        disabled={busy}
        style={styles.action}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, paddingHorizontal: spacing.sm },
});

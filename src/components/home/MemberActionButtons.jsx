import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bookmark, BookmarkX, Send, X } from 'lucide-react-native';

import AppButton from '../AppButton';
import { spacing } from '../../theme';
import { interestAction, shortlistAction } from './memberActions';

const INTEREST_ICONS = { send: Send, cancel: X };

// The Send Interest and Shortlist buttons of a member card, from the
// member's state (memberActionState). The interest button shows Send
// Interest, Cancel Interest, or a disabled Accepted / Interest Rejected;
// the shortlist button Shortlist or Shortlisted, or Remove when
// `removeLabel` is set (the Shortlisted list).
export default function MemberActionButtons({
  state,
  busy = false,
  removeLabel,
  onInterest,
  onShortlist,
  style,
}) {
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
        variant={interest.action === 'send' ? 'primary' : 'secondary'}
        onPress={onInterest}
        disabled={busy || !interest.action}
        style={styles.action}
      />
      <AppButton
        title={shortlistLabel}
        icon={shortlistIcon}
        iconFilled={shortlistFilled}
        variant="secondary"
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

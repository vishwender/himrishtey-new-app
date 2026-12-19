import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';

import AppButton from '../AppButton';
import AppChipGroup from '../AppChipGroup';
import AppTextInput from '../AppTextInput';
import { cardStyle } from './ProfileSectionCard';
import { reportProfile } from '../../api/memberApi';
import {
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  validateReport,
} from '../../screens/profile/memberProfile';
import { colors, ICON_ROLES, radius, spacing, typography } from '../../theme';

// Report form for another member's profile (`memberId`, the numeric
// members.id; `profileId` is shown): a reason and what happened, saved by
// the API for staff (POST profiles/{id}/report). The API knows who is
// reporting. Render it only while open.
export default function ReportProfileSheet({ memberId, profileId, onClose }) {
  const [form, setForm] = useState({ reason: '', details: '' });
  const [sentMessage, setSentMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const update = field => value => {
    setForm(previous => ({ ...previous, [field]: value }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
  };

  const submit = async () => {
    if (sending) {
      return;
    }
    const found = validateReport(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) {
      return;
    }
    setSending(true);
    try {
      setSentMessage(await reportProfile({ memberId, ...form }));
      setSent(true);
    } catch (error) {
      const fields = error?.fieldErrors || {};
      const fieldError = key =>
        fields[key] ? [].concat(fields[key])[0] : undefined;
      setErrors({
        reason: fieldError('reason'),
        details: fieldError('details'),
      });
      setFormError(
        Object.keys(fields).length
          ? ''
          : error?.message ||
              'The report could not be confirmed. It may have reached support; check before sending again.',
      );
    } finally {
      setSending(false);
    }
  };

  const close = () => {
    if (!sending) {
      onClose();
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.overlay} behavior="padding">
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {sent ? 'Report received' : 'Report Profile'}
            </Text>
            <Pressable
              onPress={close}
              disabled={sending}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close report"
            >
              <X size={24} color={ICON_ROLES.navigation} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {sent ? (
              <>
                <Text style={styles.body}>
                  {sentMessage ||
                    `Your report about ${profileId} has been received.`}
                </Text>
                <AppButton title="Done" onPress={onClose} />
              </>
            ) : (
              <>
                <Text style={styles.body}>
                  Reporting profile {profileId}. Tell support what happened.
                  Please do not include passwords, payment details or identity
                  documents.
                </Text>
                <View style={styles.card}>
                  <AppChipGroup
                    label="Reason"
                    value={form.reason}
                    options={REPORT_REASONS}
                    onChange={update('reason')}
                    error={errors.reason}
                  />
                  <AppTextInput
                    label="Details"
                    accessibilityLabel="Report details"
                    value={form.details}
                    onChangeText={update('details')}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    maxLength={REPORT_DETAILS_MAX}
                    editable={!sending}
                    error={errors.details}
                  />
                  {formError ? (
                    <Text style={styles.error} accessibilityLiveRegion="polite">
                      {formError}
                    </Text>
                  ) : null}
                  <AppButton
                    title="Send report"
                    onPress={submit}
                    loading={sending}
                  />
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.scrim,
  },
  // The form is a card (cardStyle, with its shadow) inside the sheet. Its
  // gap is dropped: each field already has its margin.
  card: { ...cardStyle, gap: 0 },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.xl,
    paddingRight: spacing.sm,
    paddingTop: spacing.sm,
  },
  title: { ...typography.heading, color: colors.heading, flex: 1 },
  close: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { gap: spacing.md, padding: spacing.xl, paddingTop: spacing.sm },
  body: { ...typography.body, color: colors.textSecondary },
  error: { ...typography.caption, color: colors.error },
});

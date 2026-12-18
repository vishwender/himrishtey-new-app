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
import { useAuth } from '../../context/AuthContext';
import {
  REPORT_REASONS,
  validateReport,
} from '../../screens/profile/memberProfile';
import { colors, ICON_ROLES, radius, spacing, typography } from '../../theme';

// Report form for another member's profile, sent to support. Name and
// email start from the signed-in member. Render it only while open.
export default function ReportProfileSheet({ profileId, onClose }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: user?.full_name || '',
    email: user?.email || '',
    reason: '',
    details: '',
  });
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
      await reportProfile({
        ...form,
        reporterProfileId: user?.profile_id,
        profileId,
      });
      setSent(true);
    } catch (error) {
      const fields = error?.fieldErrors || {};
      const fieldError = key =>
        fields[key] ? [].concat(fields[key])[0] : undefined;
      setErrors({
        name: fieldError('name'),
        email: fieldError('email'),
        details: fieldError('message'),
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
                  Your concern about {profileId} has been sent to support.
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
                  <AppTextInput
                    label="Your name"
                    accessibilityLabel="Your name"
                    value={form.name}
                    onChangeText={update('name')}
                    maxLength={255}
                    editable={!sending}
                    error={errors.name}
                  />
                  <AppTextInput
                    label="Your email"
                    accessibilityLabel="Your email"
                    value={form.email}
                    onChangeText={update('email')}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    maxLength={255}
                    editable={!sending}
                    error={errors.email}
                  />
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
                    maxLength={4000}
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

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react-native';

import {
  getDeletionRequests,
  requestAccountDeletion,
} from '../../api/accountApi';
import AppButton from '../../components/AppButton';
import AppCheckbox from '../../components/AppCheckbox';
import AppChipGroup from '../../components/AppChipGroup';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import { colors, radius, shadows, spacing, typography } from '../../theme';
import { firstFieldErrors } from '../profile/edit/editProfileForm';
import {
  DELETE_REASONS,
  MAX_REASON_LENGTH,
  OTHER_REASON,
  deletionReason,
  pendingRequest,
  requestView,
  validateDeletion,
} from './deleteAccount';

// Delete Account: the old app's structure awaiting redesign. The API only
// takes a deletion request (POST profile/delete-request), which staff
// approve or reject later; the member stays signed in. The member's
// requests (GET profile/delete-request) are a cached query, refetched each
// time the screen is shown again. With one pending it shows
// that request and no form; otherwise the latest earlier request, a reason,
// a confirmation checkbox and Request Account Deletion, confirmed once more.
// A 409 (already pending) reloads the list.
export default function DeleteAccountScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = queryKeys.deletionRequests(user?.id);
  const requestsQuery = useQuery({ queryKey, queryFn: getDeletionRequests });
  const requests = requestsQuery.data ?? null;
  const loadError = requestsQuery.isError
    ? requestsQuery.error?.message || 'Unable to load your deletion requests.'
    : '';
  const load = () => requestsQuery.refetch();
  useRefetchOnFocus(load);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const clearError = key =>
    setFieldErrors(current => {
      const next = { ...current };
      delete next[key];
      return next;
    });

  const send = async text => {
    setSending(true);
    try {
      const created = await requestAccountDeletion(text);
      queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, current => [
        created,
        ...(current || []).filter(item => item?.id !== created?.id),
      ]);
      if (!mounted.current) {
        return;
      }
      setConfirmed(false);
      Alert.alert(
        'Request submitted',
        'Your account deletion request has been submitted.',
      );
    } catch (err) {
      if (!mounted.current) {
        return;
      }
      if (err?.status === 409) {
        Alert.alert(
          'Request already pending',
          err.message || 'You already have a pending deletion request.',
        );
        load();
        return;
      }
      const apiErrors = firstFieldErrors(err?.fieldErrors);
      if (apiErrors.reason) {
        const key = reason === OTHER_REASON ? 'details' : 'reason';
        setFieldErrors({ [key]: apiErrors.reason });
      } else {
        setError(
          err?.message || 'Unable to submit your request. Please try again.',
        );
      }
    } finally {
      if (mounted.current) {
        setSending(false);
      }
    }
  };

  const submit = () => {
    if (sending) {
      return;
    }
    Keyboard.dismiss();
    setError('');
    const errors = validateDeletion({ reason, details, confirmed });
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }
    const text = deletionReason(reason, details);
    Alert.alert(
      'Request account deletion?',
      'Your request will be sent for processing. Your account will not be deleted immediately.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit Request',
          style: 'destructive',
          onPress: () => send(text),
        },
      ],
    );
  };

  if (!requests) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        {loadError ? (
          <>
            <Text style={styles.error}>{loadError}</Text>
            <AppButton title="Retry" onPress={load} style={styles.retry} />
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.muted}>Checking your deletion requests...</Text>
          </>
        )}
      </Screen>
    );
  }

  const pending = pendingRequest(requests);
  const latest = requests[0] ? requestView(requests[0]) : null;

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Delete Account
      </Text>
      <Text style={styles.muted}>Request deletion of your account.</Text>

      {pending ? (
        <RequestCard title="Request pending" view={requestView(pending)}>
          <Text style={styles.body}>
            You have already asked for your account to be deleted. It will be
            processed soon.
          </Text>
        </RequestCard>
      ) : (
        <>
          {latest ? (
            <RequestCard title="Previous request" view={latest} />
          ) : null}

          <View style={styles.note}>
            <Text style={styles.noteTitle}>Before you continue</Text>
            <Text style={styles.body}>
              This sends a request to delete your account. Your account is not
              deleted immediately: the request is processed first.
            </Text>
          </View>

          <AppChipGroup
            label="Why are you leaving?"
            value={reason}
            options={DELETE_REASONS}
            onChange={value => {
              setReason(value);
              clearError('reason');
              clearError('details');
            }}
            error={fieldErrors.reason}
          />
          {reason === OTHER_REASON ? (
            <AppTextInput
              label="Additional details (optional)"
              value={details}
              onChangeText={text => {
                setDetails(text);
                clearError('details');
              }}
              placeholder="Tell us more"
              maxLength={MAX_REASON_LENGTH}
              multiline
              textAlignVertical="top"
              editable={!sending}
              error={fieldErrors.details}
            />
          ) : null}
          <AppCheckbox
            checked={confirmed}
            onChange={value => {
              setConfirmed(value);
              clearError('confirmed');
            }}
            error={fieldErrors.confirmed}
          >
            I understand that this will submit an account deletion request.
          </AppCheckbox>

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <AppButton
            title="Request Account Deletion"
            icon={Trash2}
            onPress={submit}
            loading={sending}
            style={styles.button}
          />
        </>
      )}
    </Screen>
  );
}

function RequestCard({ title, view, children }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
      <Detail label="Request ID" value={`#${view.id}`} />
      <Detail label="Submitted" value={view.date} />
      <Detail label="Status" value={view.status} />
      {view.reason ? (
        <View style={styles.reason}>
          <Text style={styles.caption}>Reason</Text>
          <Text style={styles.body}>{view.reason}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Detail({ label, value }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.caption}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  body: { ...typography.body, color: colors.text },
  caption: { ...typography.caption, color: colors.textSecondary },
  value: { ...typography.label, color: colors.text },
  error: {
    ...typography.body,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  retry: { alignSelf: 'stretch', marginHorizontal: spacing.xl },
  card: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  cardTitle: {
    ...typography.heading,
    color: colors.heading,
    marginBottom: spacing.sm,
  },
  detail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  reason: { marginTop: spacing.md, gap: spacing.xs },
  note: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  noteTitle: {
    ...typography.label,
    color: colors.heading,
    marginBottom: spacing.xs,
  },
  button: { marginTop: spacing.sm },
});

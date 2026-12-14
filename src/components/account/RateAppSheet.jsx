import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Star, X } from 'lucide-react-native';

import AppButton from '../AppButton';
import AppTextInput from '../AppTextInput';
import FieldError from '../FieldError';
import { rateApp } from '../../api/appApi';
import {
  MAX_RATING_COMMENT,
  validateRating,
} from '../../screens/account/settingsView';
import {
  brand,
  colors,
  ICON_ROLES,
  iconColor,
  radius,
  spacing,
  typography,
} from '../../theme';

const STARS = [1, 2, 3, 4, 5];

// Rate the App: 1–5 stars and a comment, sent to POST rate-us. After
// sending it shows the API's message and offers the Play Store listing.
// Render it only while open.
export default function RateAppSheet({ onClose }) {
  const [rating, setRating] = useState(0);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [sentMessage, setSentMessage] = useState('');

  const submit = async () => {
    if (sending) {
      return;
    }
    const found = validateRating({ rating, description });
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) {
      return;
    }
    setSending(true);
    try {
      const message = await rateApp(rating, description.trim());
      setSentMessage(message || 'Thank you for your feedback.');
    } catch (error) {
      const fields = error?.fieldErrors || {};
      const first = key =>
        fields[key] ? [].concat(fields[key])[0] : undefined;
      const fieldErrors = {
        rating: first('rating'),
        description: first('description'),
      };
      setErrors(fieldErrors);
      setFormError(
        fieldErrors.rating || fieldErrors.description
          ? ''
          : error?.message || 'Unable to send your rating. Please try again.',
      );
    } finally {
      setSending(false);
    }
  };

  const openStore = async () => {
    try {
      await Linking.openURL(brand.links.playStore);
    } catch {
      Alert.alert('Unable to open Play Store', 'Please try again later.');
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
              {sentMessage ? 'Thank you' : 'Rate the App'}
            </Text>
            <Pressable
              onPress={close}
              disabled={sending}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close rating"
            >
              <X size={24} color={ICON_ROLES.navigation} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {sentMessage ? (
              <>
                <Text style={styles.body}>{sentMessage}</Text>
                <Text style={styles.body}>
                  You can also rate us on the Play Store.
                </Text>
                <AppButton title="Rate on Play Store" onPress={openStore} />
                <AppButton title="Done" variant="secondary" onPress={onClose} />
              </>
            ) : (
              <>
                <Text style={styles.body}>
                  How do you like {brand.name}? Your feedback helps us improve.
                </Text>
                <View>
                  <View
                    style={styles.stars}
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Rating"
                  >
                    {STARS.map(value => {
                      const on = value <= rating;
                      return (
                        <Pressable
                          key={value}
                          onPress={() => {
                            setRating(value);
                            setErrors(previous => ({
                              ...previous,
                              rating: undefined,
                            }));
                          }}
                          disabled={sending}
                          hitSlop={spacing.xs}
                          style={styles.star}
                          accessibilityRole="radio"
                          accessibilityLabel={`${value} ${
                            value === 1 ? 'star' : 'stars'
                          }`}
                          accessibilityState={{
                            selected: value === rating,
                            checked: value === rating,
                          }}
                        >
                          <Star
                            size={36}
                            color={iconColor(Star)}
                            fill={on ? iconColor(Star) : 'none'}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                  <FieldError message={errors.rating} />
                </View>
                <AppTextInput
                  label="Your comments"
                  value={description}
                  onChangeText={text => {
                    setDescription(text);
                    setErrors(previous => ({
                      ...previous,
                      description: undefined,
                    }));
                  }}
                  placeholder="What do you like, and what could be better?"
                  multiline
                  textAlignVertical="top"
                  maxLength={MAX_RATING_COMMENT}
                  editable={!sending}
                  error={errors.description}
                />
                {formError ? (
                  <Text style={styles.error} accessibilityLiveRegion="polite">
                    {formError}
                  </Text>
                ) : null}
                <AppButton
                  title="Send Rating"
                  onPress={submit}
                  loading={sending}
                />
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.scrim,
  },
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
  stars: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  star: { padding: spacing.xs },
  error: { ...typography.body, color: colors.error, textAlign: 'center' },
});

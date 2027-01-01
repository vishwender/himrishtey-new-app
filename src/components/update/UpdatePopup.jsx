import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import AppButton from '../AppButton';
import { useAppUpdate } from '../../context/AppUpdateContext';
import { brand, colors, radius, spacing, typography } from '../../theme';

// "Update available": offered when a newer version is on Google Play
// (useAppUpdate). Later, or the back button, hides it for 3 days.
export default function UpdatePopup() {
  const { status, update, later } = useAppUpdate();
  if (status !== 'available') {
    return null;
  }
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={later}
    >
      <View style={styles.overlay}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            Update available
          </Text>
          <Text style={styles.text}>
            A new version of {brand.name} is on Google Play. Update to get the
            latest features and fixes.
          </Text>
          <AppButton title="Update" onPress={update} style={styles.update} />
          <AppButton title="Later" variant="secondary" onPress={later} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.scrim,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  title: { ...typography.title, color: colors.heading, textAlign: 'center' },
  text: { ...typography.body, color: colors.text, textAlign: 'center' },
  update: { marginTop: spacing.sm },
});

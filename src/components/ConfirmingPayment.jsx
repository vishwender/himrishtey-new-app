import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { colors, spacing } from '../theme';
import TopiLoader from './TopiLoader';

// Covers the whole screen while the API confirms a payment already made
// (Wallet's Add Money, Membership Plans' Buy). The back button does not
// close it, so nobody leaves or pays again meanwhile. Hide it before showing
// the result.
export default function ConfirmingPayment({ visible }) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={() => {}}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.page} accessibilityLiveRegion="polite">
        <TopiLoader message="Confirming your payment..." />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
});

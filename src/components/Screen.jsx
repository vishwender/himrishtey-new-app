import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '../theme';

export default function Screen({
  children,
  scroll = false,
  edges = ['top', 'left', 'right'],
  style,
}) {
  const Container = scroll ? ScrollView : View;
  const containerProps = scroll
    ? {
        contentContainerStyle: [styles.content, style],
        keyboardShouldPersistTaps: 'handled',
      }
    : { style: [styles.content, styles.fill, style] };

  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <Container {...containerProps}>{children}</Container>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: { padding: spacing.lg },
});

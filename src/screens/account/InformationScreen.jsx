import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getInformationPage } from '../../api/informationApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import { colors, radius, shadows, spacing, typography } from '../../theme';
import { membershipDate } from '../membership/membershipFeed';
import { informationPage } from './information';

// "Information" (signed-in stack, {page}: a key of INFORMATION_PAGES): one
// of the brand's pages from the API, as selectable plain text with its last
// update date. Spinner while loading; the error with Retry (an AppButton,
// as the error fills the screen) when it fails; pull to refresh reloads.
// A version ref drops late results.
export default function InformationScreen({ route }) {
  const page = informationPage(route?.params?.page);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const version = useRef(0);

  const load = useCallback(async () => {
    const current = ++version.current;
    if (!page) {
      setLoading(false);
      setError('This page is not available.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await getInformationPage(page.path);
      if (current === version.current) {
        setData(result);
      }
    } catch (err) {
      if (current === version.current) {
        setError(err?.message || 'Unable to load this page.');
      }
    } finally {
      if (current === version.current) {
        setLoading(false);
      }
    }
  }, [page]);

  useEffect(() => {
    load();
    return () => {
      version.current += 1;
    };
  }, [load]);

  const updated = data?.updatedAt ? membershipDate(data.updatedAt) : '';

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={load}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.title} accessibilityRole="header">
          {page?.title || 'Information'}
        </Text>
        {updated && updated !== 'Unavailable' ? (
          <Text style={styles.muted}>{`Last updated ${updated}.`}</Text>
        ) : null}

        {loading && !data ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loader}
            accessibilityLabel="Loading page"
          />
        ) : null}

        {error && !data ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Text style={styles.error}>{error}</Text>
            {page ? (
              <AppButton title="Retry" onPress={load} style={styles.retry} />
            ) : null}
          </View>
        ) : null}

        {data ? (
          <View style={styles.card}>
            {data.blocks?.length ? (
              data.blocks.map((item, index) => (
                <Text
                  // Paragraphs never reorder, so the index is a stable key.
                  key={index}
                  style={[
                    item.heading ? styles.heading : styles.body,
                    index > 0 &&
                      (item.heading ? styles.headingGap : styles.gap),
                  ]}
                  accessibilityRole={item.heading ? 'header' : undefined}
                  selectable
                >
                  {item.text}
                </Text>
              ))
            ) : (
              <Text style={styles.body} selectable>
                {data.content || 'This page has no content yet.'}
              </Text>
            )}
          </View>
        ) : null}
        {/* A failed reload keeps the page shown and says so. */}
        {error && data ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  loader: { marginVertical: spacing.xl },
  errorBox: { marginTop: spacing.lg, gap: spacing.md },
  error: { ...typography.body, color: colors.error, marginTop: spacing.md },
  retry: { alignSelf: 'flex-start' },
  card: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  body: { ...typography.body, color: colors.text },
  // Body size in the semibold font (Android needs the weight's own file).
  heading: {
    ...typography.body,
    fontFamily: typography.heading.fontFamily,
    color: colors.heading,
  },
  gap: { marginTop: spacing.md },
  headingGap: { marginTop: spacing.lg },
});

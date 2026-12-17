import React, { useCallback, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme';

// How much of the page shows below the photo on opening: the Profile
// Highlights card's title and its first row (the card comes right after the
// photo on both profile screens).
export const HIGHLIGHTS_PEEK = 140;

// The scrolling body of a profile screen without a header (the member
// profile and My Profile). `renderHero(height)` draws the photo
// (ProfileHero) at the scroll area's measured height less HIGHLIGHTS_PEEK,
// so it fills the screen above the start of Profile Highlights, and the
// rest scrolls up after it. While the photo is behind the status bar, the status
// bar has light icons; once it has scrolled away, a strip in the page
// colour covers the status bar and the icons turn dark again.
export default function ProfileScroll({
  renderHero,
  children,
  refreshControl,
}) {
  const insets = useSafeAreaInsets();
  const [viewport, setViewport] = useState(null);
  const height = viewport == null ? null : viewport - HIGHLIGHTS_PEEK;
  const [overPhoto, setOverPhoto] = useState(true);
  useStatusBarStyle(overPhoto ? 'light-content' : 'dark-content');

  const onScroll = event => {
    const y = event.nativeEvent.contentOffset.y;
    setOverPhoto(height == null || y < height - insets.top);
  };

  return (
    <View style={styles.fill}>
      <ScrollView
        onLayout={event => {
          const next = Math.round(event.nativeEvent.layout.height);
          setViewport(current => (current === next ? current : next));
        }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={refreshControl}
      >
        {renderHero(height)}
        {children}
      </ScrollView>
      {overPhoto ? null : (
        <View
          style={[styles.strip, { height: insets.top }]}
          pointerEvents="none"
        />
      )}
    </View>
  );
}

// Sets the status bar style while the screen is focused, and puts back the
// previous one when it loses focus (e.g. a screen opened on top).
function useStatusBarStyle(barStyle) {
  useFocusEffect(
    useCallback(() => {
      const entry = StatusBar.pushStackEntry({ barStyle, animated: true });
      return () => StatusBar.popStackEntry(entry);
    }, [barStyle]),
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  strip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
  },
});

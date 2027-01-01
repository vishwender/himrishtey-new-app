import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { colors, radius, spacing } from '../../theme';
import RoundButton from './RoundButton';
import { ScrollRevealContext, useScrollRevealHost } from './ScrollReveal';

// How much of the page shows below the photo on opening: the Profile
// Highlights card's title and its first row (the card comes right after the
// photo on both profile screens).
export const HIGHLIGHTS_PEEK = 140;

// The photo's own back button (ProfileHero) is 44 dp tall, spacing.sm below
// the status bar: scrolled further than this, it is out of view.
const PHOTO_BACK_GONE = spacing.sm + 44;
// How far the page must move one way before the floating back button shows
// (up) or hides (down), so small finger jitters do not make it flicker.
const DIRECTION_STEP = 8;

// The scrolling body of a profile screen without a header (the member
// profile and My Profile). `renderHero(height)` draws the photo
// (ProfileHero) at the scroll area's measured height less HIGHLIGHTS_PEEK,
// so it fills the screen above the start of Profile Highlights, and the
// rest scrolls up after it. While the photo is behind the status bar, the status
// bar has light icons; once it has scrolled away, a strip in the page
// colour covers the status bar and the icons turn dark again. With `onBack`,
// once the photo's back button has scrolled out of view, scrolling up shows
// a floating back button at the same place (scrolling down hides it), so
// the member need not scroll back to the top to leave. `bottomSpace` is
// the height of buttons floating over the page's bottom, which the page ends
// above. `onPastPhoto` is called once, the first time the photo has
// scrolled away (or the page's end is reached, if that comes first). Cards wrapped in ScrollReveal
// rise into view as the page scrolls down to them.
export default function ProfileScroll({
  renderHero,
  children,
  refreshControl,
  onBack,
  bottomSpace = 0,
  onPastPhoto,
}) {
  const insets = useSafeAreaInsets();
  const [viewport, setViewport] = useState(null);
  const height = viewport == null ? null : viewport - HIGHLIGHTS_PEEK;
  const [overPhoto, setOverPhoto] = useState(true);
  const [showBack, setShowBack] = useState(false);
  // Where the scroll last changed direction.
  const anchor = useRef(0);
  // For ScrollReveal: the scroll position and viewport, shared with cards.
  const reveal = useScrollRevealHost();
  useStatusBarStyle(overPhoto ? 'light-content' : 'dark-content');

  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const photoPassed = useRef(false);
  const checkPhoto = () => {
    // Until the photo has its height, the page is not its full length.
    if (
      photoPassed.current ||
      height == null ||
      contentHeight.current <= height
    ) {
      return;
    }
    const scrollable = contentHeight.current - viewport;
    if (scrollY.current >= Math.min(height - insets.top, scrollable)) {
      photoPassed.current = true;
      onPastPhoto?.();
    }
  };

  const onScroll = event => {
    const y = event.nativeEvent.contentOffset.y;
    scrollY.current = y;
    checkPhoto();
    reveal.onScroll(y);
    setOverPhoto(height == null || y < height - insets.top);
    if (y < PHOTO_BACK_GONE) {
      setShowBack(false);
      anchor.current = y;
      return;
    }
    const moved = y - anchor.current;
    if (moved > DIRECTION_STEP) {
      setShowBack(false);
      anchor.current = y;
    } else if (moved < -DIRECTION_STEP) {
      setShowBack(true);
      anchor.current = y;
    }
  };

  return (
    <View style={styles.fill}>
      <ScrollView
        ref={reveal.scrollRef}
        onLayout={event => {
          const next = Math.round(event.nativeEvent.layout.height);
          setViewport(current => (current === next ? current : next));
          reveal.onViewport(next);
        }}
        onContentSizeChange={(_, size) => {
          contentHeight.current = size;
          checkPhoto();
        }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={refreshControl}
        contentContainerStyle={{ paddingBottom: bottomSpace }}
      >
        <ScrollRevealContext.Provider value={reveal.value}>
          {renderHero(height)}
          {children}
        </ScrollRevealContext.Provider>
      </ScrollView>
      {overPhoto ? null : (
        <View
          style={[styles.strip, { height: insets.top }]}
          pointerEvents="none"
        />
      )}
      {onBack && showBack ? (
        <FloatingBack top={insets.top + spacing.sm} onPress={onBack} />
      ) : null}
    </View>
  );
}

// The back button that floats over the page while scrolling up: a crimson
// RoundButton (`primary`, white arrow) with a shadow, so it stands out on
// the page (the photo's own back button stays white). It fades in, and is removed at once when hidden.
function FloatingBack({ top, onPress }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [opacity]);
  return (
    <Animated.View style={[styles.floatingBack, { top, opacity }]}>
      <RoundButton label="Go back" icon={ArrowLeft} primary onPress={onPress} />
    </Animated.View>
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
  floatingBack: {
    position: 'absolute',
    left: spacing.md,
    borderRadius: radius.pill,
    // Crimson like the button, so the elevation shadow has a matching shape.
    backgroundColor: colors.primary,
    shadowColor: colors.scrim,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 8,
  },
});

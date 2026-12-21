import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Linking,
  StyleSheet,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import WelcomeScreen from '../src/screens/auth/WelcomeScreen';
import LoadingScreen from '../src/screens/LoadingScreen';

const { act } = ReactTestRenderer;
const HEADLINE = 'We Connect Hearts,\nNot Just Relationships';

let mounted;
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  jest.restoreAllMocks();
});

// Current opacity of the animated view that holds the headline. Reads the
// Animated value itself: with the native driver, Jest does not update props.
function contentOpacity(r) {
  const title = r.root.find(
    n => n.type === 'Text' && n.props.children === HEADLINE,
  );
  let node = title.parent;
  while (node && node.props.style?.opacity?.__getValue === undefined) {
    node = node.parent;
  }
  return node.props.style.opacity.__getValue();
}

const button = (r, title) =>
  r.root.find(
    n =>
      n.props.accessibilityRole === 'button' &&
      n.props.onPress &&
      n.findAll(t => t.type === 'Text' && t.props.children === title).length,
  );

async function renderWelcome() {
  const navigation = { navigate: jest.fn() };
  await act(async () => {
    mounted = ReactTestRenderer.create(
      <SafeAreaProvider>
        <WelcomeScreen navigation={navigation} />
      </SafeAreaProvider>,
      {
        createNodeMock: () => ({
          measureInWindow: cb => cb(0, 100, 300, 100),
        }),
      },
    );
  });
  const logo = mounted.root.find(n => typeof n.props.onLayout === 'function');
  await act(async () => {
    await logo.props.onLayout({ nativeEvent: { layout: {} } });
  });
  return { r: mounted, navigation };
}

test('the loading screen shows the logo over the map', () => {
  act(() => {
    mounted = ReactTestRenderer.create(<LoadingScreen />);
  });
  const labels = mounted.root
    .findAllByType(Image)
    .map(image => image.props.accessibilityLabel);
  // The map, the logo, then the topi (its label is on the view around it).
  expect(labels).toEqual([undefined, 'HimRishtey', undefined]);
});

test('Log in and Sign up open their screens', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  const { r, navigation } = await renderWelcome();

  act(() => button(r, 'Log in').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('Login');

  act(() => button(r, 'Sign up').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('SignUp');
  // Help is in the app, as from Login.
  await act(async () => button(r, 'Contact Support').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('Help');
});

test('the content slides in and ends fully visible', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(false);
  // Jest has no native animation driver: run the same animation in JS.
  const timing = Animated.timing;
  jest
    .spyOn(Animated, 'timing')
    .mockImplementation((value, config) =>
      timing(value, { ...config, useNativeDriver: false }),
    );
  const { r } = await renderWelcome();
  expect(contentOpacity(r)).toBe(0);
  expect(Animated.timing).toHaveBeenCalledTimes(2);

  await act(async () => {
    // The animation runs for 600 ms.
    await new Promise(resolve => setTimeout(resolve, 800));
  });
  expect(contentOpacity(r)).toBe(1);
});

test('with Remove animations on, the content shows at once', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  const { r } = await renderWelcome();
  expect(contentOpacity(r)).toBe(1);
});

test.each([
  ['Terms & Conditions', 'https://himrishtey.com/terms-and-conditions'],
  ['Privacy Policy', 'https://himrishtey.com/privacy-policy'],
])('%s opens the website page', async (title, url) => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const { r } = await renderWelcome();
  const link = r.root.find(
    n =>
      n.props.accessibilityRole === 'link' &&
      n.props.onPress &&
      n.findAll(t => t.type === 'Text' && t.props.children === title).length,
  );
  await act(async () => link.props.onPress());
  expect(Linking.openURL).toHaveBeenCalledWith(url);
});

test('shows the heart ornament, hidden from screen readers', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  const { r } = await renderWelcome();
  const ornament = r.root.find(
    n => n.props.testID === 'ornament' && typeof n.type === 'string',
  );
  expect(ornament.props.importantForAccessibility).toBe('no-hide-descendants');
  // The heart icon (lucide renders as a View named Heart in Jest).
  expect(ornament.findAll(n => n.type.displayName === 'Heart')).toHaveLength(1);
});

test('shows the border band at the bottom only, hidden from screen readers', async () => {
  const { r } = await renderWelcome();
  const bands = r.root.findAll(
    n => n.type === 'View' && n.props.testID === 'border-band',
  );
  expect(bands).toHaveLength(1);
  const [band] = bands;
  expect(band.props.importantForAccessibility).toBe('no-hide-descendants');
  // 28 tall, filled with enough copies of the artwork for the width.
  expect(StyleSheet.flatten(band.props.style).height).toBe(28);

  // The last thing on the screen, below the buttons and links.
  const images = r.root.findAllByType(Image);
  expect(band.findAllByType(Image)).toContain(images[images.length - 1]);
  expect(band.findAllByType(Image)).not.toContain(images[0]);
});

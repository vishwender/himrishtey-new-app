import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo, Animated, Image } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import LoginScreen from '../src/screens/auth/LoginScreen';
import LoadingScreen from '../src/screens/LoadingScreen';

jest.mock('../src/api/authApi', () => ({ login: jest.fn() }));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ signIn: jest.fn() }),
}));

const { act } = ReactTestRenderer;

let mounted;
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  jest.restoreAllMocks();
});

// Current opacity of the animated view that holds the "Welcome back" title.
function formOpacity(r) {
  const title = r.root.find(
    n => n.type === 'Text' && n.props.children === 'Welcome back',
  );
  let node = title.parent;
  while (node && node.props.style?.opacity?.__getValue === undefined) {
    node = node.parent;
  }
  return node.props.style.opacity.__getValue();
}

async function renderLogin() {
  await act(async () => {
    mounted = ReactTestRenderer.create(
      <SafeAreaProvider>
        <LoginScreen navigation={{ navigate: jest.fn() }} />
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
  return mounted;
}

test('the loading screen shows the logo', () => {
  act(() => {
    mounted = ReactTestRenderer.create(<LoadingScreen />);
  });
  const logo = mounted.root.findByType(Image);
  expect(logo.props.accessibilityLabel).toBe('HimRishtey');
});

test('the login form slides in and ends fully visible', async () => {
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
  const r = await renderLogin();
  expect(formOpacity(r)).toBe(0);
  expect(Animated.timing).toHaveBeenCalledTimes(2);

  await act(async () => {
    // The animation runs for 600 ms.
    await new Promise(resolve => setTimeout(resolve, 800));
  });
  expect(formOpacity(r)).toBe(1);
});

test('with Remove animations on, the form shows at once', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  const r = await renderLogin();
  expect(formOpacity(r)).toBe(1);
});

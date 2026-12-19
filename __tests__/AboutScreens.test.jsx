import React from 'react';
import { AccessibilityInfo } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AboutScreen from '../src/screens/account/AboutScreen';
import LicencesScreen from '../src/screens/account/LicencesScreen';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const { act } = ReactTestRenderer;

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  // Rows act at once with Remove animations on.
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function render(element) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>{element}</SafeAreaProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const press = async label => {
    const [node] = root.findAll(
      n =>
        typeof n.props.onPress === 'function' &&
        n.props.accessibilityRole === 'button' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
    await act(async () => node.props.onPress());
  };
  return { root, texts, press };
}

describe('About', () => {
  test('shows the version and opens each policy page', async () => {
    const screen = await render(<AboutScreen />);
    const text = screen.texts();
    expect(text).toContain('About HimRishtey');
    expect(text).toContain('Version 1.0 (1)');

    for (const [label, page] of [
      ['About Application', 'about'],
      ['Terms & Conditions', 'terms'],
      ['Privacy Policy', 'privacy'],
      ['Refund & Cancellation Policy', 'refund'],
      ['Child Safety Standards', 'childSafety'],
    ]) {
      await screen.press(label);
      expect(mockNavigate).toHaveBeenLastCalledWith('Information', { page });
    }
    // Open source licences is hidden for now (commented out).
    expect(screen.texts()).not.toContain('Open source licences');
  });
});

describe('Licences', () => {
  test('lists packages and fonts, and shows a licence when tapped', async () => {
    const screen = await render(<LicencesScreen />);
    expect(screen.texts()).toContain('Open source licences');
    expect(screen.texts()).toContain('@babel/runtime');
    expect(screen.texts()).toMatch(/@babel\/runtime \| [0-9.]+ · MIT/);
    expect(screen.texts()).not.toContain('Permission is hereby granted');

    const babel = screen.root.find(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.startsWith('@babel/runtime,'),
    );
    await act(async () => babel.props.onPress());
    expect(screen.texts()).toContain('Permission is hereby granted');

    await act(async () => babel.props.onPress());
    expect(screen.texts()).not.toContain('Permission is hereby granted');
  });
});

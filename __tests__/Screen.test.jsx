import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeaderHeightContext } from '@react-navigation/elements';

import Screen from '../src/components/Screen';

const { act } = ReactTestRenderer;

function render(element) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(
      <SafeAreaProvider>{element}</SafeAreaProvider>,
    );
  });
  return r;
}

test('a scrolling screen keeps its fields above the keyboard', () => {
  const r = render(
    <Screen scroll>
      <Text>Form</Text>
    </Screen>,
  );
  const kav = r.root.findByType(KeyboardAvoidingView);
  expect(kav.props.behavior).toBe('padding');
  expect(kav.props.keyboardVerticalOffset).toBe(0); // no header
  act(() => r.unmount());
});

// Android's measured position already includes the header (adding it left
// an empty gap above the keyboard); iOS measures from below it.
test.each([
  ['android', 0],
  ['ios', 80],
])('under a header, the keyboard offset on %s is %d', (os, offset) => {
  const original = Platform.OS;
  Platform.OS = os;
  try {
    const r = render(
      <HeaderHeightContext.Provider value={80}>
        <Screen scroll>
          <Text>Form</Text>
        </Screen>
      </HeaderHeightContext.Provider>,
    );
    expect(
      r.root.findByType(KeyboardAvoidingView).props.keyboardVerticalOffset,
    ).toBe(offset);
    act(() => r.unmount());
  } finally {
    Platform.OS = original;
  }
});

test('a non-scrolling screen has no keyboard handling', () => {
  const r = render(
    <Screen>
      <Text>Tabs</Text>
    </Screen>,
  );
  expect(r.root.findAllByType(KeyboardAvoidingView)).toHaveLength(0);
  act(() => r.unmount());
});

describe('header and footer', () => {
  const Band = ({ id }) => <Text testID={id}>band</Text>;
  const shown = (r, id) => r.root.findAllByProps({ testID: id }).length > 0;

  test.each([false, true])(
    'are drawn outside the content (scroll: %s)',
    scroll => {
      const r = render(
        <Screen
          scroll={scroll}
          header={<Band id="top" />}
          footer={<Band id="bottom" />}
        >
          <Text testID="body">Form</Text>
        </Screen>,
      );
      expect(shown(r, 'top')).toBe(true);
      expect(shown(r, 'bottom')).toBe(true);
      if (scroll) {
        // They stay put while the form scrolls.
        const scrollView = r.root.findByType(ScrollView);
        expect(scrollView.findAllByProps({ testID: 'top' })).toHaveLength(0);
        expect(scrollView.findAllByProps({ testID: 'bottom' })).toHaveLength(0);
      }
      act(() => r.unmount());
    },
  );

  test('the footer hides while the keyboard is open', () => {
    const listeners = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation((name, cb) => {
      listeners[name] = cb;
      return { remove: jest.fn() };
    });
    const r = render(
      <Screen scroll header={<Band id="top" />} footer={<Band id="bottom" />}>
        <Text>Form</Text>
      </Screen>,
    );

    act(() => listeners.keyboardDidShow());
    expect(shown(r, 'bottom')).toBe(false);
    expect(shown(r, 'top')).toBe(true);

    act(() => listeners.keyboardDidHide());
    expect(shown(r, 'bottom')).toBe(true);
    act(() => r.unmount());
    jest.restoreAllMocks();
  });
});

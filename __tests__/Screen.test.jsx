import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { KeyboardAvoidingView, Text } from 'react-native';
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

test('under a header, the header height is the keyboard offset', () => {
  const r = render(
    <HeaderHeightContext.Provider value={80}>
      <Screen scroll>
        <Text>Form</Text>
      </Screen>
    </HeaderHeightContext.Provider>,
  );
  expect(
    r.root.findByType(KeyboardAvoidingView).props.keyboardVerticalOffset,
  ).toBe(80);
  act(() => r.unmount());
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

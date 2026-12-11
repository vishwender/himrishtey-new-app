import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { StyleSheet, Text, View } from 'react-native';

import AppTextInput from '../src/components/AppTextInput';
import FieldError, { fieldErrorStyle } from '../src/components/FieldError';
import { colors } from '../src/theme';

const { act } = ReactTestRenderer;

function render(element) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(element);
  });
  return r;
}

test('shows a message, announced to screen readers', () => {
  const r = render(<FieldError message="Enter your password." />);
  const row = r.root.findByProps({ accessibilityLiveRegion: 'polite' });
  expect(row.findByType(Text).props.children).toBe('Enter your password.');
  act(() => r.unmount());
});

test.each([undefined, '', true, false])('renders nothing for %p', message => {
  const r = render(<FieldError message={message} />);
  expect(r.toJSON()).toBeNull();
  act(() => r.unmount());
});

test('a text field with an error gets the red outline and fill', () => {
  const r = render(<AppTextInput label="Email" error="Enter email." />);
  const outlined = r.root.findAll(
    n =>
      n.type === View &&
      StyleSheet.flatten(n.props.style)?.borderColor === colors.error,
  );
  expect(outlined).toHaveLength(1);
  expect(StyleSheet.flatten(outlined[0].props.style)).toMatchObject(
    fieldErrorStyle,
  );
  expect(colors.errorSoft).not.toBe(colors.error);
  act(() => r.unmount());
});

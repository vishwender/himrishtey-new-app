import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { TextInput, View } from 'react-native';

import AppTextInput from '../src/components/AppTextInput';
import { colors } from '../src/theme';

const { act } = ReactTestRenderer;

function render(element) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(element);
  });
  return r;
}

const eyeButton = (r, label) =>
  r.root.find(
    n => n.props.accessibilityLabel === label && n.props.onPress,
  );

test('a password starts hidden and the eye button toggles it', () => {
  const r = render(<AppTextInput label="Password" secureTextEntry />);
  const input = () => r.root.findByType(TextInput);

  expect(input().props.secureTextEntry).toBe(true);

  act(() => eyeButton(r, 'Show password').props.onPress());
  expect(input().props.secureTextEntry).toBe(false);

  act(() => eyeButton(r, 'Hide password').props.onPress());
  expect(input().props.secureTextEntry).toBe(true);
  act(() => r.unmount());
});

test('a normal field has no eye button', () => {
  const r = render(<AppTextInput label="Email" />);
  expect(r.root.findByType(TextInput).props.secureTextEntry).toBe(false);
  expect(
    r.root.findAll(n => n.props.accessibilityLabel === 'Show password'),
  ).toHaveLength(0);
  act(() => r.unmount());
});

test('shows the icon, crimson while the field is focused', () => {
  const MailIcon = props => <View testID="field-icon" {...props} />;
  const r = render(<AppTextInput label="Email" icon={MailIcon} />);
  const icon = () => r.root.findByProps({ testID: 'field-icon' });
  const input = () => r.root.findByType(TextInput);

  expect(icon().props.color).toBe(colors.textSecondary);
  act(() => input().props.onFocus());
  expect(icon().props.color).toBe(colors.primary);
  act(() => input().props.onBlur());
  expect(icon().props.color).toBe(colors.textSecondary);
  act(() => r.unmount());
});

test('a field without an icon renders no icon', () => {
  const r = render(<AppTextInput label="Email" />);
  expect(r.root.findAllByProps({ testID: 'field-icon' })).toHaveLength(0);
  act(() => r.unmount());
});

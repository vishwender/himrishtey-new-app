import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, View } from 'react-native';

import AppButton from '../src/components/AppButton';
import { colors } from '../src/theme';

const { act } = ReactTestRenderer;

const TestIcon = props => <View testID="button-icon" {...props} />;

function render(element) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(element);
  });
  return r;
}

test('shows the icon before the title in the text colour', () => {
  const r = render(<AppButton title="Log in" icon={TestIcon} />);
  const icon = r.root.findByProps({ testID: 'button-icon' });
  expect(icon.props.color).toBe(colors.onPrimary);
  expect(r.root.findByType(Text).props.children).toBe('Log in');
  act(() => r.unmount());
});

test('a secondary button uses the primary colour for its icon', () => {
  const r = render(
    <AppButton title="Register" icon={TestIcon} variant="secondary" />,
  );
  expect(r.root.findByProps({ testID: 'button-icon' }).props.color).toBe(
    colors.primary,
  );
  act(() => r.unmount());
});

test('hides the icon while loading', () => {
  const r = render(<AppButton title="Log in" icon={TestIcon} loading />);
  expect(r.root.findAllByProps({ testID: 'button-icon' })).toHaveLength(0);
  act(() => r.unmount());
});

test('iconFilled draws the icon solid in its colour; off by default', () => {
  const plain = render(<AppButton title="Shortlist" icon={TestIcon} />);
  expect(plain.root.findByProps({ testID: 'button-icon' }).props.fill).toBe(
    'none',
  );
  act(() => plain.unmount());

  const filled = render(
    <AppButton
      title="Shortlisted"
      icon={TestIcon}
      variant="secondary"
      iconFilled
    />,
  );
  expect(filled.root.findByProps({ testID: 'button-icon' }).props.fill).toBe(
    colors.primary,
  );
  act(() => filled.unmount());
});

test('a button without an icon still shows its title', () => {
  const r = render(<AppButton title="Back" />);
  expect(r.root.findAllByProps({ testID: 'button-icon' })).toHaveLength(0);
  expect(r.root.findByType(Text).props.children).toBe('Back');
  act(() => r.unmount());
});

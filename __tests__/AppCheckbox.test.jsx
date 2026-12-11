import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';

import AppCheckbox from '../src/components/AppCheckbox';

const { act } = ReactTestRenderer;

function Harness({ error }) {
  const [checked, setChecked] = useState(false);
  return (
    <AppCheckbox
      checked={checked}
      onChange={setChecked}
      error={error}
      accessibilityLabel="Accept"
    >
      I agree
    </AppCheckbox>
  );
}

function render(element) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(element);
  });
  return r;
}

const box = r =>
  r.root.find(
    n =>
      n.props.accessibilityRole === 'checkbox' &&
      typeof n.props.onPress === 'function',
  );

test('toggles and reports its state to screen readers', () => {
  const r = render(<Harness />);
  expect(box(r).props.accessibilityState).toEqual({ checked: false });
  expect(box(r).props.accessibilityLabel).toBe('Accept');

  act(() => box(r).props.onPress());
  expect(box(r).props.accessibilityState).toEqual({ checked: true });

  act(() => box(r).props.onPress());
  expect(box(r).props.accessibilityState).toEqual({ checked: false });
  act(() => r.unmount());
});

test('shows its label and an error', () => {
  const r = render(<Harness error="Please accept." />);
  const texts = r.root
    .findAllByType(Text)
    .map(t => [].concat(t.props.children).join(''));
  expect(texts).toContain('I agree');
  expect(texts).toContain('Please accept.');
  act(() => r.unmount());
});

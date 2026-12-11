import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';

import AppChipGroup from '../src/components/AppChipGroup';

const { act } = ReactTestRenderer;

function Harness({ options, error, initial = '' }) {
  const [value, setValue] = useState(initial);
  return (
    <AppChipGroup
      label="Profile created for"
      value={value}
      options={options}
      onChange={setValue}
      error={error}
    />
  );
}

function render(element) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(element);
  });
  return r;
}

const radios = r =>
  r.root.findAll(
    n =>
      n.props.accessibilityRole === 'radio' &&
      typeof n.props.onPress === 'function',
  );
const selected = r =>
  radios(r)
    .filter(n => n.props.accessibilityState.selected)
    .map(n => n.props.accessibilityLabel);

test('shows one pill per option, labels trimmed, as a radio group', () => {
  const r = render(
    <Harness
      options={[
        { value: 'Self', label: 'Self' },
        { value: 'Client', label: ' Client (Marriage bureau) ' },
      ]}
    />,
  );
  expect(radios(r).map(n => n.props.accessibilityLabel)).toEqual([
    'Self',
    'Client (Marriage bureau)',
  ]);
  const group = r.root.find(n => n.props.accessibilityRole === 'radiogroup');
  expect(group.props.accessibilityLabel).toBe('Profile created for');
  expect(selected(r)).toEqual([]);
  act(() => r.unmount());
});

test('selects the tapped option and sends its value', () => {
  const onChange = jest.fn();
  const r = render(
    <AppChipGroup
      label="Profile created for"
      value=""
      options={[{ value: 'Client', label: 'Client (Marriage bureau)' }]}
      onChange={onChange}
    />,
  );
  act(() => radios(r)[0].props.onPress());
  expect(onChange).toHaveBeenCalledWith('Client');
  act(() => r.unmount());
});

test('only one option is selected at a time', () => {
  const r = render(<Harness options={['Male', 'Female']} />);
  act(() => radios(r)[0].props.onPress());
  expect(selected(r)).toEqual(['Male']);
  act(() => radios(r)[1].props.onPress());
  expect(selected(r)).toEqual(['Female']);
  act(() => r.unmount());
});

test('shows an error', () => {
  const r = render(
    <Harness options={['Male', 'Female']} error="Choose a gender." />,
  );
  const texts = r.root
    .findAllByType(Text)
    .map(t => [].concat(t.props.children).join(''));
  expect(texts).toContain('Choose a gender.');
  act(() => r.unmount());
});

import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AppSelect, { normalizeOptions } from '../src/components/AppSelect';

const { act } = ReactTestRenderer;

test('normalizeOptions trims labels but keeps raw values', () => {
  expect(
    normalizeOptions([
      ' B.Tech',
      { value: 'Client', label: 'Client (Bureau)' },
    ]),
  ).toEqual([
    { value: ' B.Tech', label: 'B.Tech' },
    { value: 'Client', label: 'Client (Bureau)' },
  ]);
});

test('picks an option, with search for long lists', async () => {
  const onChange = jest.fn();
  const options = Array.from({ length: 12 }, (_, i) => `Option ${i + 1}`);
  function Harness() {
    const [value, setValue] = useState('');
    return (
      <AppSelect
        label="Pick"
        value={value}
        options={options}
        onChange={v => {
          setValue(v);
          onChange(v);
        }}
      />
    );
  }
  let r;
  await act(async () => {
    r = ReactTestRenderer.create(
      <SafeAreaProvider>
        <Harness />
      </SafeAreaProvider>,
    );
  });
  const root = r.root;
  await act(async () =>
    root
      .find(n => n.props.accessibilityLabel === 'Pick' && n.props.onPress)
      .props.onPress(),
  );
  const search = root.find(
    n => n.type === 'TextInput' && n.props.placeholder === 'Search',
  );
  await act(async () => search.props.onChangeText('11'));
  const visible = root
    .findAll(n => n.type === 'Text')
    .map(n => n.props.children);
  expect(visible).toContain('Option 11');
  expect(visible).not.toContain('Option 2');
  const option = root.find(
    n =>
      n.props.accessibilityRole === 'button' &&
      n.props.onPress &&
      n.findAll(t => t.type === 'Text' && t.props.children === 'Option 11')
        .length > 0 &&
      n.props.accessibilityLabel === undefined,
  );
  await act(async () => option.props.onPress());
  expect(onChange).toHaveBeenCalledWith('Option 11');
  await act(async () => r.unmount());
});

import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Modal } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AppMultiSelect from '../src/components/AppMultiSelect';
import { toggleValue } from '../src/components/AppSelect';

const { act } = ReactTestRenderer;

test('toggleValue adds, removes and keeps the exclusive option alone', () => {
  expect(toggleValue([], 'Hindu', 'Any')).toEqual(['Hindu']);
  expect(toggleValue(['Hindu'], 'Sikh', 'Any')).toEqual(['Hindu', 'Sikh']);
  expect(toggleValue(['Hindu', 'Sikh'], 'Hindu', 'Any')).toEqual(['Sikh']);
  expect(toggleValue(['Hindu', 'Sikh'], 'Any', 'Any')).toEqual(['Any']);
  expect(toggleValue(['Any'], 'Hindu', 'Any')).toEqual(['Hindu']);
  expect(toggleValue(['Any'], 'Hindu')).toEqual(['Any', 'Hindu']);
});

test('picks several as checkboxes and stays open until Done', async () => {
  const onChange = jest.fn();
  function Harness() {
    const [value, setValue] = useState(['Hindu']);
    return (
      <AppMultiSelect
        label="Religion"
        value={value}
        options={['Any', 'Hindu', 'Sikh']}
        exclusive="Any"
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
  const fieldText = () =>
    root.find(
      n => n.props.accessibilityLabel === 'Religion' && n.props.onPress,
    );
  expect(
    fieldText()
      .findAll(n => n.type === 'Text')
      .map(n => n.props.children),
  ).toContain('Hindu');
  await act(async () => fieldText().props.onPress());

  const option = label =>
    root.find(
      n =>
        n.props.accessibilityRole === 'checkbox' &&
        n.props.onPress &&
        n.findAll(t => t.type === 'Text' && t.props.children === label).length >
          0,
    );
  expect(option('Hindu').props.accessibilityState).toEqual({ checked: true });
  await act(async () => option('Sikh').props.onPress());
  expect(onChange).toHaveBeenLastCalledWith(['Hindu', 'Sikh']);
  expect(root.findByType(Modal).props.visible).toBe(true);
  expect(
    fieldText()
      .findAll(n => n.type === 'Text')
      .map(n => n.props.children),
  ).toContain('Hindu, Sikh');

  await act(async () => option('Any').props.onPress());
  expect(onChange).toHaveBeenLastCalledWith(['Any']);
  expect(
    root.find(n => n.props.accessibilityLabel === 'Done' && n.props.onPress),
  ).toBeTruthy();
  await act(async () => r.unmount());
});

import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Animated, Modal } from 'react-native';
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

describe('closing the sheet', () => {
  beforeEach(() => {
    // Jest has no native animation driver: run the same animations in JS.
    const timing = Animated.timing;
    jest
      .spyOn(Animated, 'timing')
      .mockImplementation((value, config) =>
        timing(value, { ...config, useNativeDriver: false }),
      );
  });
  afterEach(() => jest.restoreAllMocks());

  async function openSheet() {
    let r;
    await act(async () => {
      r = ReactTestRenderer.create(
        <SafeAreaProvider>
          <AppSelect
            label="Religion"
            value=""
            options={['Hindu', 'Sikh']}
            onChange={jest.fn()}
          />
        </SafeAreaProvider>,
      );
    });
    await act(async () =>
      r.root
        .find(n => n.props.accessibilityLabel === 'Religion' && n.props.onPress)
        .props.onPress(),
    );
    expect(r.root.findByType(Modal).props.visible).toBe(true);
    return r;
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  test.each([
    ['the dimmed area', 'Close list'],
    ['the X', 'Close'],
  ])('tapping %s closes it', async (_, closeLabel) => {
    const r = await openSheet();
    await act(async () =>
      r.root
        .find(n => n.props.accessibilityLabel === closeLabel && n.props.onPress)
        .props.onPress(),
    );
    await act(async () => wait(400)); // slide-down animation
    expect(r.root.findByType(Modal).props.visible).toBe(false);
    await act(async () => r.unmount());
  });
});

import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';

import ProfileSectionCard, {
  isPlainSection,
} from '../src/components/profile/ProfileSectionCard';

async function boxStyle(props) {
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ProfileSectionCard
        title="Location"
        rows={[{ label: 'City', value: 'Una' }]}
        {...props}
      />,
    );
  });
  return StyleSheet.flatten(tree.toJSON().props.style);
}

test('only About Me and Contact Details are cards', () => {
  expect(isPlainSection({ key: 'about' })).toBe(false);
  expect(isPlainSection({ key: 'contact' })).toBe(false);
  expect(isPlainSection({ key: 'location' })).toBe(true);
  // Before the first section there is none.
  expect(isPlainSection(undefined)).toBe(false);
});

test('a plain section has no box, and a line only after another plain one', async () => {
  const card = await boxStyle();
  expect(card.elevation).toBeGreaterThan(0);
  const plain = await boxStyle({ plain: true });
  expect(plain.elevation).toBeUndefined();
  expect(plain.backgroundColor).toBeUndefined();
  expect(plain.borderTopWidth).toBeUndefined();
  const divided = await boxStyle({ plain: true, divided: true });
  expect(divided.borderTopWidth).toBe(1);
  // Its text lines up with the cards' text.
  expect(plain.paddingHorizontal).toBe(card.padding);
});

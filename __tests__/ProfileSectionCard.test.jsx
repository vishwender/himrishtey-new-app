import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';

import { ProfileSections } from '../src/components/profile/ProfileSectionCard';

const section = (key, title) => ({
  key,
  title,
  rows: [{ label: `${title} row`, value: 'Una' }],
});
const ALL = [
  section('about', 'About Me'),
  section('personal', 'Personal Details'),
  section('partner', 'Partner Preferences'),
  section('contact', 'Contact Details'),
];

async function render(props) {
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(<ProfileSections {...props} />);
  });
  return tree.root.findAll(
    n => typeof n.type === 'string' && n.props.testID === 'section-card',
  );
}

test('every section is its own card, with a line below its title', async () => {
  const cards = await render({ sections: ALL });
  expect(cards).toHaveLength(ALL.length);
  cards.forEach((card, index) => {
    const order = card
      .findAll(
        n =>
          typeof n.type === 'string' &&
          (n.type === 'Text' || n.props.testID === 'title-divider'),
      )
      .map(n => (n.type === 'Text' ? n.props.children : 'line'));
    const { title } = ALL[index];
    expect(order).toEqual([title, 'line', `${title} row`, 'Una']);
  });
});

test('every section gets its own action', async () => {
  const cards = await render({
    sections: ALL,
    renderAction: item => <Text>{`Edit ${item.key}`}</Text>,
  });
  cards.forEach((card, index) => {
    const texts = card.findAllByType(Text).map(n => n.props.children);
    expect(texts).toContain(`Edit ${ALL[index].key}`);
  });
});

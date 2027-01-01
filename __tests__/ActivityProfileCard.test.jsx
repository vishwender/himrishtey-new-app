import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';

import ActivityProfileCard from '../src/components/activity/ActivityProfileCard';

async function card(fields) {
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ActivityProfileCard
        member={{ profile_id: 'HIM1', full_name: 'Asha', age: 30, ...fields }}
        onOpenProfile={() => {}}
      />,
    );
  });
  const hosts = match =>
    tree.root.findAll(n => typeof n.type === 'string' && match(n.props));
  return {
    ticks: hosts(p => p.testID === 'verified-tick').length,
    labels: hosts(p => p.accessibilityLabel).map(
      n => n.props.accessibilityLabel,
    ),
  };
}

test('a verified member has a tick, said with the card', async () => {
  const { ticks, labels } = await card({ member_type: 'Verified' });
  expect(ticks).toBe(1);
  expect(labels).toContain('View profile of Asha, 30. Verified profile');
});

test('others have none', async () => {
  const { ticks, labels } = await card({ member_type: 'Free' });
  expect(ticks).toBe(0);
  expect(labels).toContain('View profile of Asha, 30');
});

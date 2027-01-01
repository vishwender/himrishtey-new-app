import React from 'react';
import { Image } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';

import MemberCard from '../src/components/home/MemberCard';

const { act } = ReactTestRenderer;

const member = { id: 1, profile_id: 'HR1', full_name: 'Asha', age: 25 };
const touch = (x, y) => ({ nativeEvent: { pageX: x, pageY: y } });

function render(onViewProfile) {
  let renderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <MemberCard
        member={member}
        tabId="matches"
        onViewProfile={onViewProfile}
        onInterest={() => {}}
        onShortlist={() => {}}
      />,
    );
  });
  // The photo and the name area both open the profile.
  const areas = renderer.root.findAll(
    n => typeof n.props.onPressIn === 'function' && n.props.onPress,
  );
  return { renderer, photo: areas[0], details: areas.at(-1) };
}

test('a name stored with spaces around it is shown without them', () => {
  let renderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <MemberCard
        member={{ ...member, full_name: ' Isha Dhiman ', age: 31 }}
        tabId="matches"
        onViewProfile={() => {}}
        onInterest={() => {}}
        onShortlist={() => {}}
      />,
    );
  });
  const texts = renderer.root
    .findAll(n => n.type === 'Text')
    .map(n => [].concat(n.props.children).join(''));
  expect(texts).toContain('Isha Dhiman, 31');
  act(() => renderer.unmount());
});

test('a tap on the photo or the name opens the profile', () => {
  const open = jest.fn();
  const { renderer, photo, details } = render(open);

  act(() => {
    photo.props.onPressIn(touch(100, 200));
    photo.props.onPress(touch(104, 203));
  });
  act(() => {
    details.props.onPressIn(touch(50, 50));
    details.props.onPress(touch(50, 50));
  });
  expect(open).toHaveBeenCalledTimes(2);
  act(() => renderer.unmount());
});

test('a drag across the card does not open the profile', () => {
  const open = jest.fn();
  const { renderer, photo, details } = render(open);

  act(() => {
    photo.props.onPressIn(touch(900, 1000));
    photo.props.onPress(touch(150, 1000));
  });
  act(() => {
    details.props.onPressIn(touch(100, 100));
    details.props.onPress(touch(100, 112));
  });
  expect(open).not.toHaveBeenCalled();
  act(() => renderer.unmount());
});

test('an activation without positions (screen reader) still opens it', () => {
  const open = jest.fn();
  const { renderer, details } = render(open);
  act(() => details.props.onPress());
  expect(open).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
});

test('a member who blurs their photo is drawn blurred', () => {
  const draw = props => {
    let renderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <MemberCard member={{ ...member, photo: 'a.jpg', ...props }} />,
      );
    });
    return renderer.root.findByType(Image).props.blurRadius;
  };
  expect(draw({ photo_blurred: true })).toBe(25);
  expect(draw({ photo_blurred: false })).toBeUndefined();
});

test('inset lowers the photo and badges and raises the details, without resizing', () => {
  const { Animated: RNAnimated, StyleSheet: Sheet } = require('react-native');
  const progress = new RNAnimated.Value(0);
  let card;
  act(() => {
    card = ReactTestRenderer.create(
      <MemberCard
        member={{ id: 1, full_name: 'Asha', profile_id: 'HR1' }}
        height={500}
        inset={{ progress, space: 80, bottom: 49 }}
      />,
    );
  });
  // How far down everything around the text has been moved.
  const lowered = text => {
    let node = card.root.findAll(
      n => n.type === 'Text' && [].concat(n.props.children).includes(text),
    )[0];
    let total = 0;
    for (; node; node = node.parent) {
      if (typeof node.type === 'string') {
        (Sheet.flatten(node.props.style)?.transform || []).forEach(t => {
          total += t.translateY || 0;
        });
      }
    }
    return total;
  };
  const size = () => Sheet.flatten(card.toJSON().props.style).height;
  expect([lowered('HR1'), lowered('Asha'), size()]).toEqual([80, -49, 500]);
  act(() => progress.setValue(1));
  expect([lowered('HR1'), lowered('Asha'), size()]).toEqual([0, 0, 500]);
  act(() => card.unmount());
});

describe('badges', () => {
  async function card(fields) {
    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <MemberCard
          member={{ id: 1, profile_id: 'HIM1', full_name: 'Asha', ...fields }}
          tabId="matches"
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

  test('a verified member has a tick after the name, said with the card', async () => {
    const { ticks, labels } = await card({ member_type: 'Verified' });
    expect(ticks).toBe(1);
    expect(labels).toContain('View profile of Asha. Verified profile');
    expect(labels).toContain('Profile ID: HIM1');
  });

  test('others have none', async () => {
    const { ticks, labels } = await card({ member_type: 'Free' });
    expect(ticks).toBe(0);
    expect(labels).toContain('View profile of Asha');
  });
});

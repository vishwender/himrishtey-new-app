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

import React from 'react';
import { Image, Modal } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ProfileHero from '../src/components/profile/ProfileHero';

const { act } = ReactTestRenderer;

const member = { full_name: 'Asha', gender: 'Female', photo: 'asha.jpg' };

let mounted;
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

function render(props) {
  act(() => {
    mounted = ReactTestRenderer.create(
      <SafeAreaProvider>
        <ProfileHero member={member} height={600} {...props} />
      </SafeAreaProvider>,
    );
  });
  const root = mounted.root;
  const opener = () =>
    root.findAll(
      n =>
        n.props.accessibilityLabel === 'View full photo' &&
        typeof n.props.onPress === 'function',
    );
  const viewer = () => root.findAllByType(Modal);
  return { root, opener, viewer };
}

test('tapping the photo shows it whole, and Close hides it', () => {
  const { root, opener, viewer } = render();
  expect(viewer()[0].props.visible).toBe(false);

  act(() => opener()[0].props.onPress());
  expect(viewer()[0].props.visible).toBe(true);
  const full = viewer()[0].findAllByType(Image)[0];
  expect(full.props.resizeMode).toBe('contain');
  expect(full.props.source.uri).toContain('asha.jpg');

  const close = root.find(
    n =>
      n.props.accessibilityLabel === 'Close photo' &&
      typeof n.props.onPress === 'function',
  );
  act(() => close.props.onPress());
  expect(viewer()[0].props.visible).toBe(false);

  // Android's back gesture closes it too.
  act(() => opener()[0].props.onPress());
  act(() => viewer()[0].props.onRequestClose());
  expect(viewer()[0].props.visible).toBe(false);
});

test('a blurred photo, a missing one and a failed one do not open', () => {
  let screen = render({ blurRadius: 25 });
  expect(screen.opener()).toHaveLength(0);
  expect(screen.viewer()).toHaveLength(0);
  act(() => mounted.unmount());

  screen = render({ member: { ...member, photo: null } });
  expect(screen.opener()).toHaveLength(0);
  expect(screen.viewer()).toHaveLength(0);
  act(() => mounted.unmount());

  screen = render();
  act(() => screen.root.findAllByType(Image)[0].props.onError());
  expect(screen.opener()).toHaveLength(0);
  expect(screen.viewer()).toHaveLength(0);
});

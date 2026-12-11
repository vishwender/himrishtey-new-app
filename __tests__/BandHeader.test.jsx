import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import BandHeader from '../src/components/BandHeader';

const { act } = ReactTestRenderer;

function render(props) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(
      <SafeAreaProvider>
        <BandHeader {...props} />
      </SafeAreaProvider>,
    );
  });
  return r;
}

const band = r =>
  r.root.findAll(n => n.type === 'View' && n.props.testID === 'border-band');
const backButton = r =>
  r.root.findAll(
    n => n.props.accessibilityLabel === 'Go back' && n.props.onPress,
  );

test('shows a back arrow that goes back, and no border band', () => {
  const navigation = { goBack: jest.fn() };
  const r = render({ navigation, back: { title: 'Welcome' } });

  expect(band(r)).toHaveLength(0);
  const [button] = backButton(r);
  expect(button).toBeDefined();

  act(() => button.props.onPress());
  expect(navigation.goBack).toHaveBeenCalled();
  act(() => r.unmount());
});

test('has no back arrow when there is nowhere to go back to', () => {
  const r = render({ navigation: { goBack: jest.fn() }, back: undefined });
  expect(backButton(r)).toHaveLength(0);
  act(() => r.unmount());
});

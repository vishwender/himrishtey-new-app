import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import AppButton from '../src/components/AppButton';
import SaveChangesButton from '../src/screens/profile/edit/SaveChangesButton';

const { act } = ReactTestRenderer;

test('is Save Changes with the save icon and its tap animation', () => {
  const onPress = jest.fn();
  let r;
  act(() => {
    r = ReactTestRenderer.create(
      <SaveChangesButton onPress={onPress} loading={false} />,
    );
  });
  const button = r.root.findByType(AppButton);
  expect(button.props.title).toBe('Save Changes');
  // Lucide icons are mocked as named Views.
  expect(button.props.icon.displayName).toBe('Save');
  expect(button.props.iconAnimation).toBe('save');
  expect(button.props.onPress).toBe(onPress);
  act(() => r.unmount());
});

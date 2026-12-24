import React from 'react';
import { act, create } from 'react-test-renderer';
import { Heart, LucideProvider, RotateCcw, Wallet } from 'lucide-react-native';

import DuotoneIcon from '../src/components/DuotoneIcon';
import { colors, iconColor, withAlpha } from '../src/theme';

// The mocked icon is a View carrying the props the Lucide icon was given.
function render(element) {
  let screen;
  act(() => {
    screen = create(<LucideProvider>{element}</LucideProvider>);
  });
  return name => screen.root.find(n => n.type?.displayName === name).props;
}

test('an icon is outlined in its own colour over a pale fill of it', () => {
  const props = render(<DuotoneIcon icon={Heart} size={20} />)('Heart');
  expect(props.size).toBe(20);
  expect(props.color).toBe(iconColor(Heart));
  expect(props.fill).toBe(withAlpha(iconColor(Heart), 0.22));
});

test('filled makes it solid, in the colour given', () => {
  const props = render(
    <DuotoneIcon icon={Heart} color={colors.primary} filled />,
  )('Heart');
  expect(props.color).toBe(colors.primary);
  expect(props.fill).toBe(colors.primary);
});

test('an icon that looks wrong filled stays an outline', () => {
  const props = render(<DuotoneIcon icon={RotateCcw} />)('RotateCcw');
  expect(props.fill).toBe('none');
  expect(props.children).toBeUndefined();
});

test('an icon with gaps in its outline gets its fill drawn separately', () => {
  const props = render(<DuotoneIcon icon={Wallet} />)('Wallet');
  expect(props.fill).toBe('none');
  expect(props.children.props.fill).toBe(withAlpha(iconColor(Wallet), 0.22));
});

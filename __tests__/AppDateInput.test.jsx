import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import AppDateInput, {
  displayDate,
  formatDate,
  parseDate,
} from '../src/components/AppDateInput';
import { colors } from '../src/theme';

const { act } = ReactTestRenderer;

const minimumDate = new Date(1951, 0, 1);
const maximumDate = new Date(2008, 11, 11);
const defaultDate = new Date(2001, 11, 11);

function Harness({ initial = '', onChange = () => {}, error }) {
  const [value, setValue] = useState(initial);
  return (
    <AppDateInput
      label="Date of birth"
      value={value}
      onChange={v => {
        setValue(v);
        onChange(v);
      }}
      minimumDate={minimumDate}
      maximumDate={maximumDate}
      defaultDate={defaultDate}
      error={error}
    />
  );
}

function render(element) {
  let r;
  act(() => {
    r = ReactTestRenderer.create(element);
  });
  return r;
}

const field = r =>
  r.root.find(
    n =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityRole === 'button',
  );
const texts = r =>
  r.root.findAllByType(Text).map(t => [].concat(t.props.children).join(''));
const lastOpen = () => {
  const { calls } = DateTimePickerAndroid.open.mock;
  return calls[calls.length - 1][0];
};

beforeEach(() => jest.clearAllMocks());

test('formats dates without a time zone shift', () => {
  expect(formatDate(new Date(1998, 0, 5))).toBe('1998-01-05');
  expect(parseDate('1998-01-05')).toEqual(new Date(1998, 0, 5));
  expect(parseDate('')).toBeNull();
  expect(displayDate('1998-01-15')).toBe('15 Jan 1998');
  expect(displayDate('')).toBe('');
});

test('opens the spinner dialog with the limits, at the default when empty', () => {
  const r = render(<Harness />);
  expect(texts(r)).toContain('Select date');
  expect(field(r).props.accessibilityLabel).toBe('Date of birth, not set');

  act(() => field(r).props.onPress());
  const options = lastOpen();
  expect(options).toMatchObject({
    mode: 'date',
    display: 'spinner',
    minimumDate,
    maximumDate,
    value: defaultDate,
    positiveButton: { textColor: colors.primary },
    negativeButton: { textColor: colors.primary },
  });
  act(() => r.unmount());
});

test('picking a date shows it and sends YYYY-MM-DD', () => {
  const onChange = jest.fn();
  const r = render(<Harness onChange={onChange} />);
  act(() => field(r).props.onPress());
  act(() => lastOpen().onChange({ type: 'set' }, new Date(1998, 0, 15)));

  expect(onChange).toHaveBeenCalledWith('1998-01-15');
  expect(texts(r)).toContain('15 Jan 1998');
  expect(field(r).props.accessibilityLabel).toBe('Date of birth, 15 Jan 1998');

  // Reopening starts from the chosen date.
  act(() => field(r).props.onPress());
  expect(lastOpen().value).toEqual(new Date(1998, 0, 15));
  act(() => r.unmount());
});

test('cancelling the dialog changes nothing', () => {
  const onChange = jest.fn();
  const r = render(<Harness initial="1998-01-15" onChange={onChange} />);
  act(() => field(r).props.onPress());
  act(() => lastOpen().onChange({ type: 'dismissed' }, undefined));
  expect(onChange).not.toHaveBeenCalled();
  expect(texts(r)).toContain('15 Jan 1998');
  act(() => r.unmount());
});

test('shows an error', () => {
  const r = render(<Harness error="Choose the date of birth." />);
  expect(texts(r)).toContain('Choose the date of birth.');
  act(() => r.unmount());
});

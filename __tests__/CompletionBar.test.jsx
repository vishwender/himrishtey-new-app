import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import CompletionBar from '../src/components/CompletionBar';

const { act } = ReactTestRenderer;

function render(value) {
  let renderer;
  act(() => {
    renderer = ReactTestRenderer.create(<CompletionBar value={value} />);
  });
  const bar = renderer.root.find(
    n => n.props.accessibilityRole === 'progressbar',
  );
  return { renderer, bar };
}

test('reports the completion and fills that share of the track', () => {
  const { renderer, bar } = render(63);
  expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 63 });
  const fill = bar.findAll(n => typeof n.props.onLayout === 'function')[0];
  expect(fill.props.style).toEqual(
    expect.arrayContaining([{ width: '63%' }]),
  );

  // The gradient is drawn once the filled part is measured.
  act(() =>
    fill.props.onLayout({ nativeEvent: { layout: { width: 120, height: 8 } } }),
  );
  const drawn = JSON.stringify(renderer.toJSON());
  expect(drawn).toContain('RNSVGLinearGradient');
  expect(drawn).toContain('"brushRef":"completion');
  act(() => renderer.unmount());
});

test('keeps the value between 0 and 100', () => {
  for (const [value, now] of [
    [140, 100],
    [-5, 0],
    ['abc', 0],
    [undefined, 0],
  ]) {
    const { renderer, bar } = render(value);
    expect(bar.props.accessibilityValue.now).toBe(now);
    act(() => renderer.unmount());
  }
});

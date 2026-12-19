import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo, Animated, Text } from 'react-native';

import ScrollReveal, {
  ScrollRevealContext,
} from '../src/components/profile/ScrollReveal';

const { act } = ReactTestRenderer;

let r;
let timing;
beforeEach(() => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(false);
  timing = jest
    .spyOn(Animated, 'timing')
    .mockReturnValue({ start: jest.fn(), stop: jest.fn() });
});
afterEach(() => {
  act(() => r?.unmount());
  r = null;
  jest.restoreAllMocks();
});

// A stand-in for ProfileScroll: the card's top is at `cardTop`.
function scrollWith({ y = 0, viewport = 800, cardTop = 1200 } = {}) {
  const listeners = new Set();
  const seen = new Set();
  const state = { y, viewport };
  return {
    state,
    cardTop,
    value: {
      getState: () => state,
      getContent: () => ({}),
      subscribe: listener => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      seen,
    },
    scrollTo(next) {
      state.y = next;
      listeners.forEach(listener => listener());
    },
  };
}

async function render(scroll, revealKey) {
  await act(async () => {
    r = ReactTestRenderer.create(
      <ScrollRevealContext.Provider value={scroll?.value ?? null}>
        <ScrollReveal revealKey={revealKey}>
          <Text>Card</Text>
        </ScrollReveal>
      </ScrollRevealContext.Provider>,
    );
  });
}
// Lays the card out at `cardTop` (RN's Jest views measure nothing).
const layOut = async scroll => {
  const views = r.root.findAll(
    n => typeof n.props.onLayout === 'function' && n.instance?.measureLayout,
  );
  views.forEach(view => {
    view.instance.measureLayout = (_content, onSuccess) =>
      onSuccess(0, scroll.cardTop);
  });
  const view = r.root.findAll(n => typeof n.props.onLayout === 'function')[0];
  await act(async () => view.props.onLayout({ nativeEvent: { layout: {} } }));
};

test('rises once the page scrolls down to it, and only once', async () => {
  const scroll = scrollWith({ y: 0, viewport: 800, cardTop: 1200 });
  await render(scroll);
  await layOut(scroll);
  expect(timing).not.toHaveBeenCalled();

  await act(async () => scroll.scrollTo(300));
  expect(timing).not.toHaveBeenCalled();
  await act(async () => scroll.scrollTo(500));
  expect(timing).toHaveBeenCalledTimes(1);

  await act(async () => scroll.scrollTo(0));
  await act(async () => scroll.scrollTo(600));
  expect(timing).toHaveBeenCalledTimes(1);
});

test('a card already in view rises at once', async () => {
  const scroll = scrollWith({ y: 0, viewport: 800, cardTop: 600 });
  await render(scroll);
  await layOut(scroll);
  expect(timing).toHaveBeenCalledTimes(1);
});

test('outside a ProfileScroll it is drawn as it is', async () => {
  await render(null);
  expect(
    r.root.findAll(n => typeof n.props.onLayout === 'function'),
  ).toHaveLength(0);
  expect(r.root.findByType(Text).props.children).toBe('Card');
});

test('a list card that has risen does not rise again when drawn again', async () => {
  const scroll = scrollWith({ y: 0, viewport: 800, cardTop: 600 });
  await render(scroll, 'member-1');
  await layOut(scroll);
  expect(timing).toHaveBeenCalledTimes(1);
  expect(scroll.value.seen.has('member-1')).toBe(true);

  // Scrolled far away (unmounted by the list), then back.
  act(() => r.unmount());
  r = null;
  await render(scroll, 'member-1');
  expect(
    r.root.findAll(n => typeof n.props.onLayout === 'function'),
  ).toHaveLength(0);
  expect(timing).toHaveBeenCalledTimes(1);
});

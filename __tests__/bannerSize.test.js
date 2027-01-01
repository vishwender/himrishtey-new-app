import bannerSize from '../src/components/bannerSize';

test('the mountains start just below the buttons', () => {
  const { height, imageHeight, imageTop } = bannerSize(411.43, 24);
  // The image keeps its shape; its mountains' tops (row 325 of 747) are
  // 45 dp below the status bar.
  expect(imageHeight).toBeCloseTo((411.43 * 747) / 1440);
  expect(imageTop + (imageHeight * 325) / 747).toBeCloseTo(24 + 45);
  expect(height).toBeCloseTo(126.1, 1);
});

test.each([
  [320, 24],
  [320, 60],
  [360, 50],
  [411, 24],
  [480, 32],
])(
  'at %d dp wide with a %d dp status bar the image fills the header',
  (w, top) => {
    const { height, imageHeight, imageTop } = bannerSize(w, top);
    expect(imageTop).toBeLessThanOrEqual(0);
    expect(imageTop + imageHeight).toBeGreaterThanOrEqual(height);
    // The logo ends 62 dp below the status bar.
    expect(height).toBeGreaterThan(top + 62);
  },
);

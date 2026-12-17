import {
  IDENTITY,
  MAX_SCALE,
  clampOffset,
  doubleTapTransform,
  fitSize,
  panTransform,
  pinchTransform,
  releaseTransform,
} from '../src/components/profile/photoZoom';

// A portrait phone viewer and a square photo fitted into it (400 × 400).
const viewer = { width: 400, height: 800 };
const square = fitSize(viewer, { width: 1080, height: 1080 });

test('fitSize fits the whole photo, or uses the viewer without a size', () => {
  expect(square).toEqual({ width: 400, height: 400 });
  expect(fitSize(viewer, { width: 1000, height: 4000 })).toEqual({
    width: 200,
    height: 800,
  });
  expect(fitSize(viewer, null)).toBe(viewer);
});

test('clampOffset keeps the photo edges outside the viewer', () => {
  // At fit nothing moves.
  expect(clampOffset({ scale: 1, x: 50, y: -30 }, square, viewer)).toEqual(
    IDENTITY,
  );
  // At 3× the photo is 1200 square: 400 spare each side across, 200 down.
  expect(clampOffset({ scale: 3, x: 900, y: 900 }, square, viewer)).toEqual({
    scale: 3,
    x: 400,
    y: 200,
  });
  // At 2× (800 square) it fills the height exactly: no room up or down.
  expect(clampOffset({ scale: 2, x: 0, y: 50 }, square, viewer)).toEqual({
    scale: 2,
    x: 0,
    y: 0,
  });
  expect(clampOffset({ scale: 3, x: -100, y: 0 }, square, viewer)).toEqual({
    scale: 3,
    x: -100,
    y: 0,
  });
});

test('a pinch zooms about the fingers, within the limits', () => {
  // Fingers 100 apart around (100, 0), spreading to 200 apart: 2×, and the
  // photo point under the fingers stays under them.
  const zoomed = pinchTransform(
    IDENTITY,
    { x: 100, y: 0 },
    100,
    { x: 100, y: 0 },
    200,
  );
  expect(zoomed).toEqual({ scale: 2, x: -100, y: 0 });

  // Moving both fingers drags the photo.
  expect(
    pinchTransform(IDENTITY, { x: 0, y: 0 }, 100, { x: 30, y: -20 }, 100),
  ).toEqual({ scale: 1, x: 30, y: -20 });

  // Never past the maximum; a shrink is allowed only a little.
  expect(
    pinchTransform(IDENTITY, { x: 0, y: 0 }, 10, { x: 0, y: 0 }, 1000).scale,
  ).toBe(MAX_SCALE);
  expect(
    pinchTransform(IDENTITY, { x: 0, y: 0 }, 100, { x: 0, y: 0 }, 10).scale,
  ).toBe(0.6);
});

test('one finger drags a zoomed photo only up to its edges', () => {
  const start = { scale: 2, x: 0, y: 0 };
  expect(
    panTransform(start, { x: 0, y: 0 }, { x: 150, y: 90 }, square, viewer),
  ).toEqual({ scale: 2, x: 150, y: 0 });
  expect(
    panTransform(start, { x: 0, y: 0 }, { x: 900, y: 0 }, square, viewer),
  ).toEqual({ scale: 2, x: 200, y: 0 });
  // At fit it stays centred.
  expect(
    panTransform(IDENTITY, { x: 0, y: 0 }, { x: 80, y: 80 }, square, viewer),
  ).toEqual(IDENTITY);
});

test('on release a shrunken photo springs back and edges are pulled in', () => {
  expect(
    releaseTransform({ scale: 0.7, x: 40, y: 10 }, square, viewer),
  ).toEqual(IDENTITY);
  expect(
    releaseTransform({ scale: 2, x: 500, y: -60 }, square, viewer),
  ).toEqual({ scale: 2, x: 200, y: 0 });
});

test('a double tap zooms to 2× at the spot, and back to fit', () => {
  // At fit, tapping 50 right of centre: that point stays under the finger.
  expect(doubleTapTransform(IDENTITY, { x: 50, y: 0 }, square, viewer)).toEqual(
    { scale: 2, x: -50, y: 0 },
  );
  // Near an edge it zooms only as far as the edges allow.
  expect(
    doubleTapTransform(IDENTITY, { x: 190, y: 0 }, square, viewer),
  ).toEqual({ scale: 2, x: -190, y: 0 });
  expect(
    doubleTapTransform(IDENTITY, { x: 300, y: 0 }, square, viewer),
  ).toEqual({ scale: 2, x: -200, y: 0 });
  // Zoomed in: back to fit.
  expect(
    doubleTapTransform(
      { scale: 3, x: 100, y: 0 },
      { x: 0, y: 0 },
      square,
      viewer,
    ),
  ).toEqual(IDENTITY);
});

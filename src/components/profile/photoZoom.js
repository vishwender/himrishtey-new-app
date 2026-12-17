// Zoom maths for PhotoViewer (pure, unit-tested). A transform is
// {scale, x, y}: the photo is scaled about the viewer's centre, then moved
// by x, y. Points are measured from the viewer's centre too.

export const MIN_SCALE = 1;
export const MAX_SCALE = 4;
export const DOUBLE_TAP_SCALE = 2;
// How far a pinch may shrink the photo before it springs back on release.
const PINCH_FLOOR = 0.6;

export const IDENTITY = { scale: 1, x: 0, y: 0 };

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

// The size the photo is drawn at with resizeMode="contain": the whole photo,
// as large as fits. Without the photo's own size, the whole viewer.
export function fitSize(container, image) {
  if (!image?.width || !image?.height) {
    return container;
  }
  const ratio = Math.min(
    container.width / image.width,
    container.height / image.height,
  );
  return { width: image.width * ratio, height: image.height * ratio };
}

// Keeps the photo's edges from coming inside the viewer: a side no larger
// than the viewer stays centred, a larger one moves only as far as its edge.
export function clampOffset({ scale, x, y }, content, container) {
  const maxX = Math.max(0, (content.width * scale - container.width) / 2);
  const maxY = Math.max(0, (content.height * scale - container.height) / 2);
  return {
    scale,
    x: clamp(x, -maxX, maxX) || 0,
    y: clamp(y, -maxY, maxY) || 0,
  };
}

// Two fingers: the scale follows the distance between them (from the
// gesture's start), and the photo point that was under their midpoint at
// the start stays under it, so the pinch zooms where the fingers are and
// moving both fingers drags the photo.
export function pinchTransform(start, startMid, startSpread, mid, spread) {
  const ratio = startSpread > 0 ? spread / startSpread : 1;
  const scale = clamp(start.scale * ratio, PINCH_FLOOR, MAX_SCALE);
  const px = (startMid.x - start.x) / start.scale;
  const py = (startMid.y - start.y) / start.scale;
  return { scale, x: mid.x - scale * px, y: mid.y - scale * py };
}

// One finger: drags the photo, only as far as its edges allow (not at all
// at full fit).
export function panTransform(start, startPoint, point, content, container) {
  return clampOffset(
    {
      scale: start.scale,
      x: start.x + point.x - startPoint.x,
      y: start.y + point.y - startPoint.y,
    },
    content,
    container,
  );
}

// Where the photo settles when the fingers lift: back to fit when pinched
// smaller, otherwise with its edges pulled back to the viewer's.
export function releaseTransform(current, content, container) {
  if (current.scale < MIN_SCALE) {
    return IDENTITY;
  }
  return clampOffset(current, content, container);
}

// Double tap: zoomed in → back to fit; at fit → DOUBLE_TAP_SCALE centred on
// the tapped point (as far as the edges allow).
export function doubleTapTransform(current, point, content, container) {
  if (current.scale > MIN_SCALE + 0.01) {
    return IDENTITY;
  }
  const px = (point.x - current.x) / current.scale;
  const py = (point.y - current.y) / current.scale;
  return clampOffset(
    {
      scale: DOUBLE_TAP_SCALE,
      x: point.x - DOUBLE_TAP_SCALE * px,
      y: point.y - DOUBLE_TAP_SCALE * py,
    },
    content,
    container,
  );
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

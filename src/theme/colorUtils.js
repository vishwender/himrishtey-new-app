// Small colour helpers so shades can be derived from the brand colours,
// like the website's CSS color-mix().

function toRgb(hex) {
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map(c => c + c)
          .join('')
      : value;
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
}

function toHex([r, g, b]) {
  return `#${[r, g, b]
    .map(c => Math.round(c).toString(16).padStart(2, '0'))
    .join('')}`;
}

// mix('#b92c3d', '#000000', 0.22) → the colour with 22% black mixed in.
export function mix(color, other, amount) {
  const a = toRgb(color);
  const b = toRgb(other);
  return toHex(a.map((c, i) => c + (b[i] - c) * amount));
}

export function withAlpha(color, alpha) {
  const [r, g, b] = toRgb(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

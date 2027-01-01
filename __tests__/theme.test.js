import { mix, withAlpha } from '../src/theme/colorUtils';

describe('colour helpers', () => {
  test('mix blends two colours by the given amount', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#fff', '#000', 0)).toBe('#ffffff');
  });

  test('withAlpha returns an rgba string', () => {
    expect(withAlpha('#b92c3d', 0.5)).toBe('rgba(185, 44, 61, 0.5)');
  });
});

function contrast(a, b) {
  const [light, dark] = [a, b]
    .map(hex => {
      const [r, g, bl] = [1, 3, 5]
        .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    })
    .sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('contrast', () => {
  const colors = require('../src/theme/colors').default;

  test.each(['surface', 'background', 'surfaceSoft'])(
    'field outlines are at least 3:1 on %s',
    fill => {
      expect(contrast(colors.fieldBorder, colors[fill])).toBeGreaterThanOrEqual(
        3,
      );
    },
  );

  test('the profile ID is at least 4.5:1 on its pill', () => {
    expect(
      contrast(colors.primaryTintText, colors.primaryTint),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe('colors are derived from brand.js', () => {
  afterEach(() => jest.resetModules());

  function colorsFor(overrides) {
    jest.doMock('../src/theme/brand', () => ({
      __esModule: true,
      default: {
        ...jest.requireActual('../src/theme/brand').default,
        ...overrides,
      },
    }));
    return require('../src/theme/colors').default;
  }

  test('uses the website brand colours by default', () => {
    const colors = require('../src/theme/colors').default;
    expect(colors.primary).toBe('#b92c3d');
    expect(colors.heading).toBe('#2f2d5c');
    expect(colors.accent).toBe('#f4c86c');
  });

  test('changing the primary colour updates its derived shades', () => {
    const colors = colorsFor({ primary: '#1565c0' });
    expect(colors.primary).toBe('#1565c0');
    expect(colors.primaryPressed).toBe(mix('#1565c0', '#000000', 0.22));
    expect(colors.primarySoft).toBe(mix('#1565c0', '#ffffff', 0.88));
  });
});

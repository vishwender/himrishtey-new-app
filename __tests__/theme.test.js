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

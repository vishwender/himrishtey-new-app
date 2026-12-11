// Text styles. Each weight uses its own font file (fontFamily), because
// Android does not synthesise weights for bundled fonts: never combine a
// custom fontFamily with fontWeight. Font names come from brand.js.
import brand from './brand';

const { fonts } = brand;

const typography = {
  // Italic is built into the display font file (no fontStyle needed).
  display: { fontFamily: fonts.display, fontSize: 28, lineHeight: 36 },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32 },
  heading: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 26 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
};

export default typography;

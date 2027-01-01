// Discover's banner header (AppHeader), for a phone `width` dp wide with a
// status bar `topInset` dp tall. Pure, unit-tested.

// brand.headerBanner's size, and the rows in it where the mountains' tops
// are and how much is shown from there down (the village and the fields
// fading out): update them if the image changes.
const IMAGE = { width: 1440, height: 747, peaks: 325, shown: 200 };
// The bell and photo end this far below the status bar; the mountains start
// there.
const BUTTONS_END = 45;
// The logo ends 62 dp below the status bar; the header always ends lower.
const MIN_BELOW_STATUS = 78;

// {height, imageHeight, imageTop}: the header's height, and the image's (at
// its own shape across the full width) and its place, moved up (0 or less)
// so its plain sky only takes the room the logo and buttons need.
export default function bannerSize(width, topInset) {
  const scale = width / IMAGE.width;
  const peaks = IMAGE.peaks * scale;
  const hidden = Math.max(0, peaks - topInset - BUTTONS_END);
  return {
    height: Math.max(
      peaks - hidden + IMAGE.shown * scale,
      topInset + MIN_BELOW_STATUS,
    ),
    imageHeight: IMAGE.height * scale,
    imageTop: hidden === 0 ? 0 : -hidden,
  };
}

#!/usr/bin/env python3
"""Generate the Android launcher icons from the app icon source image.

Usage (from the repo root; needs Pillow: pip install pillow):
    python3 scripts/make-app-icons.py [source.png]

The source defaults to src/assets/images/app-icon-source.png (the
himrishtey.com favicon emblem, transparent background). It writes, for each
density in android/app/src/main/res/mipmap-*:
  - ic_launcher.png / ic_launcher_round.png: legacy icons (48dp), the emblem
    on BACKGROUND in a rounded square / circle;
  - ic_launcher_foreground.png: adaptive icon foreground (108dp), the emblem
    kept inside the safe zone. The adaptive background is the
    ic_launcher_background colour in res/values/colors.xml.
  - drawable-*/ic_notification.png: the notification small icon (24dp), the
    emblem's shape in white on transparent (Android paints it one colour;
    the glow around the flames is left out by ALPHA_CUTOFF);
and drawable-nodpi/ic_notification_large.png: the notification large icon,
the emblem in colour on BACKGROUND (LARGE_PX square).
Keep BACKGROUND equal to ic_launcher_background (and brand.page). Rebuild
the app (npm run android) to see the change.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'src/assets/images/app-icon-source.png'
RES = ROOT / 'android/app/src/main/res'
BACKGROUND = (0xFF, 0xFA, 0xF9, 255)  # #fffaf9, brand.page
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
SUPERSAMPLE = 4  # draw large, then shrink, for smooth edges

LEGACY_DP = 48
LEGACY_MARGIN_DP = 2
LEGACY_CORNER_DP = 8
LEGACY_ART = 0.70  # emblem size as a share of the legacy icon
ADAPTIVE_DP = 108
ADAPTIVE_ART_DP = 50  # fits the 66dp safe zone of any launcher mask
NOTIFICATION_DP = 24
NOTIFICATION_ART_DP = 22  # Android's 1dp padding on each side
ALPHA_CUTOFF = 200  # pixels less opaque than this (the glow) are dropped
LARGE_PX = 256
LARGE_ART = 0.80


def place(canvas, art, box):
    """Centre art on canvas, scaled to fit a box x box square."""
    scaled = art.copy()
    scaled.thumbnail((box, box), Image.LANCZOS)
    canvas.alpha_composite(
        scaled,
        ((canvas.width - scaled.width) // 2, (canvas.height - scaled.height) // 2),
    )


def legacy_icon(art, px, round_):
    big = px * SUPERSAMPLE
    canvas = Image.new('RGBA', (big, big), BACKGROUND)
    place(canvas, art, int(big * LEGACY_ART))
    mask = Image.new('L', (big, big), 0)
    draw = ImageDraw.Draw(mask)
    inset = int(big * LEGACY_MARGIN_DP / LEGACY_DP)
    shape = (inset, inset, big - inset - 1, big - inset - 1)
    if round_:
        draw.ellipse(shape, fill=255)
    else:
        draw.rounded_rectangle(
            shape, radius=int(big * LEGACY_CORNER_DP / LEGACY_DP), fill=255
        )
    out = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    out.paste(canvas, (0, 0), mask)
    return out.resize((px, px), Image.LANCZOS)


def adaptive_foreground(art, px):
    big = px * SUPERSAMPLE
    canvas = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    place(canvas, art, int(big * ADAPTIVE_ART_DP / ADAPTIVE_DP))
    return canvas.resize((px, px), Image.LANCZOS)


def notification_icon(art, px):
    shape = art.getchannel('A').point(lambda a: 255 if a >= ALPHA_CUTOFF else 0)
    white = Image.new('RGBA', art.size, (255, 255, 255, 0))
    white.putalpha(shape)
    white = white.crop(white.getbbox())
    big = px * SUPERSAMPLE
    canvas = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    place(canvas, white, int(big * NOTIFICATION_ART_DP / NOTIFICATION_DP))
    return canvas.resize((px, px), Image.LANCZOS)


def large_notification_icon(art):
    big = LARGE_PX * SUPERSAMPLE
    canvas = Image.new('RGBA', (big, big), BACKGROUND)
    place(canvas, art, int(big * LARGE_ART))
    return canvas.resize((LARGE_PX, LARGE_PX), Image.LANCZOS)


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE
    art = Image.open(source).convert('RGBA')
    art = art.crop(art.getbbox())  # drop transparent margins
    for name, scale in DENSITIES.items():
        folder = RES / f'mipmap-{name}'
        folder.mkdir(parents=True, exist_ok=True)
        legacy_px = round(LEGACY_DP * scale)
        legacy_icon(art, legacy_px, False).save(folder / 'ic_launcher.png')
        legacy_icon(art, legacy_px, True).save(folder / 'ic_launcher_round.png')
        adaptive_foreground(art, round(ADAPTIVE_DP * scale)).save(
            folder / 'ic_launcher_foreground.png'
        )
        drawable = RES / f'drawable-{name}'
        drawable.mkdir(parents=True, exist_ok=True)
        notification_icon(art, round(NOTIFICATION_DP * scale)).save(
            drawable / 'ic_notification.png'
        )
        print(f'mipmap-{name}, drawable-{name}: done')
    large_notification_icon(art).save(
        RES / 'drawable-nodpi/ic_notification_large.png'
    )
    print('drawable-nodpi/ic_notification_large.png: done')


if __name__ == '__main__':
    main()

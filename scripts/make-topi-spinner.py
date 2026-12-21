#!/usr/bin/env python3
"""Draws the turning Himachali topi used as the splash screen's spinner.

A grey woollen cap with the app's border band (border-band.png) around it, one
frame below another in src/assets/images/topi-spinner.webp. The band is one
turn of the cap and holds 4 repeats of its pattern, so the frames cover a
quarter turn and then start again without a jump. If FRAMES or the frame's
size changes, update TopiSpinner.jsx. Needs Pillow; takes about 20 seconds.
"""
import math
import random
from pathlib import Path

from PIL import Image

IMAGES = Path(__file__).resolve().parent.parent / 'src/assets/images'
OUTPUT = IMAGES / 'topi-spinner.webp'

FRAMES = 24
FRAME = (216, 168)
SCALE = 2  # drawn this much larger, then reduced, for smooth edges
WOOL = (196, 187, 176)

WIDTH, HEIGHT = FRAME[0] * SCALE, FRAME[1] * SCALE
CENTRE = WIDTH / 2
RADIUS = WIDTH * 0.455
BAND_RADIUS = RADIUS * 1.035
TILT = 0.27  # how much the cap is seen from above
SIDE = RADIUS * 0.90  # the cap's height
BAND_SHARE = 0.84  # how much of the height the band covers
BASE = HEIGHT - RADIUS * TILT * 1.06 - 2 * SCALE
LIGHT = (-0.38, 0.74, 0.55)  # from the left, above and in front


def load_band():
    art = Image.open(IMAGES / 'border-band.png').convert('RGBA')
    band = Image.new('RGBA', art.size, (120, 14, 24, 255))
    band.alpha_composite(art)
    return band.convert('RGB')


BAND = load_band()
BAND_WIDTH, BAND_HEIGHT = BAND.size
BAND_PIXELS = BAND.load()
_random = random.Random(3)
GRAIN = [[_random.uniform(-5, 5) for _ in range(256)] for _ in range(256)]


def cap_radius(t):
    """The cap's radius at height t (0 to 1): rounded off towards the top."""
    return RADIUS * 0.985 * (1 - 0.20 * max(0, (t - 0.74) / 0.26) ** 2.6)


def band_colour(x, y, turn):
    dx = x - CENTRE + 0.5
    if abs(dx) >= BAND_RADIUS:
        return None
    angle = math.asin(dx / BAND_RADIUS)
    t = (BASE + BAND_RADIUS * TILT * math.cos(angle) - y) / SIDE
    if not 0 <= t <= BAND_SHARE:
        return None
    across = ((angle + turn) / (2 * math.pi) % 1) * BAND_WIDTH
    left = int(across) % BAND_WIDTH
    part = across - int(across)
    row = int((1 - t / BAND_SHARE) * (BAND_HEIGHT - 1))
    a = BAND_PIXELS[left, row]
    b = BAND_PIXELS[(left + 1) % BAND_WIDTH, row]
    light = 0.60 + 0.42 * max(0, math.cos(angle + 0.45))
    if t > BAND_SHARE - 0.035:
        light *= 1.12
    return [(p * (1 - part) + q * part) * light for p, q in zip(a, b)]


def cap_colour(x, y):
    """The wool: the highest ring of the cap that covers this point."""
    dx = x - CENTRE + 0.5
    for i in range(71):
        t = 1 - i * (1 - BAND_SHARE + 0.06) / 70
        radius = cap_radius(t)
        dz = (y - (BASE - SIDE * t)) / TILT
        if dx * dx + dz * dz > radius * radius:
            continue
        distance = math.hypot(dx, dz) or 1
        if t == 1 and distance < radius * 0.985:
            normal = (dx / RADIUS * 0.25, 1, dz / RADIUS * 0.25)
        else:
            above, below = min(1, t + 0.01), t - 0.01
            slope = (cap_radius(below) - cap_radius(above)) / (
                (above - below) * SIDE
            )
            normal = (dx / distance, slope, dz / distance)
        size = math.sqrt(sum(n * n for n in normal))
        light = max(0, sum(n * v for n, v in zip(normal, LIGHT)) / size)
        light = 0.62 + 0.44 * light
        if t < BAND_SHARE + 0.07:  # the band's shadow
            light *= 0.72 + 0.28 * max(0, (t - BAND_SHARE) / 0.07)
        grain = GRAIN[y // 2 % 256][x // 2 % 256]
        return [c * light + grain for c in WOOL]
    return None


def main():
    # Only the band moves: the plain wool looks the same all the way round.
    cap = {
        (x, y): cap_colour(x, y) for y in range(HEIGHT) for x in range(WIDTH)
    }
    sheet = Image.new('RGBA', (FRAME[0], FRAME[1] * FRAMES))
    for number in range(FRAMES):
        turn = number / FRAMES * math.pi / 2
        frame = Image.new('RGBA', (WIDTH, HEIGHT), (0, 0, 0, 0))
        pixels = frame.load()
        for (x, y), wool in cap.items():
            colour = band_colour(x, y, turn) or wool
            if colour:
                pixels[x, y] = tuple(
                    max(0, min(255, round(c))) for c in colour
                ) + (255,)
        frame = frame.resize(FRAME, Image.LANCZOS)
        sheet.paste(frame, (0, number * FRAME[1]))
    sheet.save(OUTPUT, quality=88, method=6)
    print('%dx%d' % sheet.size)


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Draws the splash screen's background: the Himachal map (the logo goes on
top of it) with faded town names all around it.

Writes the same picture to src/assets/images/splash-map.webp (LoadingScreen)
and res/drawable-nodpi/splash_map.webp (Android's own splash). Needs Pillow.
Rebuild the app afterwards. If PICTURE or MAP_WIDTH changes, update MAP_RATIO
and LOGO_SHARE in LoadingScreen.jsx and splash_map_* in res/values*/dimens.xml.

The state's outline (himachal-outline.json: longitude, latitude) is from
Natural Earth, 1:10m states and provinces, which is in the public domain and
needs no credit. The relief lines are decoration, not real terrain.
"""
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUTPUTS = [
    ROOT / 'src/assets/images/splash-map.webp',
    ROOT / 'android/app/src/main/res/drawable-nodpi/splash_map.webp',
]
FONT = ROOT / 'android/app/src/main/assets/fonts/Inter-Medium.ttf'
OUTLINE = json.loads((Path(__file__).parent / 'himachal-outline.json').read_text())

WIDTH = 1440
MARGIN = 14
SCALE = 2  # drawn this much larger, then reduced, for smooth edges

# Town: (longitude, latitude, side of the dot its name is on).
TOWNS = {
    'Chamba': (76.126, 32.556, 'top'),
    'Dharamshala': (76.323, 32.219, 'right'),
    'Kangra': (76.269, 32.100, 'left'),
    'Palampur': (76.536, 32.111, 'right'),
    'Keylong': (77.032, 32.571, 'top'),
    'Manali': (77.189, 32.240, 'right'),
    'Kullu': (77.110, 31.958, 'top'),
    'Una': (76.271, 31.468, 'bottom'),
    'Hamirpur': (76.521, 31.686, 'top'),
    'Mandi': (76.932, 31.708, 'top'),
    'Bilaspur': (76.757, 31.340, 'top'),
    'Rampur': (77.630, 31.450, 'top'),
    'Reckong Peo': (78.271, 31.538, 'right'),
    'Shimla': (77.173, 31.105, 'right'),
    'Solan': (77.097, 30.908, 'right'),
    'Nahan': (77.296, 30.560, 'right'),
}
# Dotted links between towns: from, to, how much the line bends.
ROUTES = [
    ('Chamba', 'Dharamshala', 0.2),
    ('Dharamshala', 'Kangra', 0.3),
    ('Kangra', 'Palampur', 0.2),
    ('Palampur', 'Mandi', -0.15),
    ('Keylong', 'Manali', 0.15),
    ('Manali', 'Kullu', 0.15),
    ('Kullu', 'Mandi', 0.2),
    ('Una', 'Hamirpur', -0.2),
    ('Hamirpur', 'Bilaspur', 0.2),
    ('Bilaspur', 'Shimla', -0.15),
    ('Shimla', 'Rampur', -0.2),
    ('Rampur', 'Reckong Peo', 0.2),
    ('Shimla', 'Solan', -0.3),
    ('Solan', 'Nahan', 0.2),
]
# The logo's size as a share of the map's width (the logo is 1017x314). Names
# and links fade behind it.
LOGO_WIDTH = 0.795
LOGO_HEIGHT = LOGO_WIDTH * 314 / 1017


# The whole picture, for a screen 1080 wide: wider than the screen, and tall
# enough for 22:9 phones. The logo is 756 wide on it (LOGO_SHARE in
# LoadingScreen is 756 / 1240).
PICTURE = (1240, 2660)
MAP_WIDTH = 950

# Faded names around the map, never on it: there each town is in its real
# place. Names repeat to fill the picture.
NAMES = [
    'Shimla', 'Manali', 'Dharamshala', 'Kullu', 'Chamba', 'Mandi', 'Solan',
    'Una', 'Hamirpur', 'Bilaspur', 'Nahan', 'Kangra', 'Palampur', 'Keylong',
    'Rampur', 'Reckong Peo', 'Dalhousie', 'Kasauli', 'Kufri', 'Narkanda',
    'Kaza', 'Kasol', 'Bir', 'Baijnath', 'Jogindernagar', 'Sundernagar',
    'Nagrota Bagwan', 'Nurpur', 'Jawalamukhi', 'Dehra', 'Paonta Sahib',
    'Parwanoo', 'Baddi', 'Nalagarh', 'Rohru', 'Theog', 'Chail', 'Kalpa',
    'Sangla', 'Banjar', 'Bhuntar', 'Naggar', 'Karsog', 'Rajgarh', 'Arki',
    'Ghumarwin', 'Nadaun', 'Sujanpur', 'Amb', 'Gagret', 'Jubbal', 'Kotkhai',
    'Bharmour', 'Chowari', 'Sarkaghat',
]
NAMES_COLOUR = (170, 70, 85)
NAMES_STRENGTH = 0.26  # higher is clearer
NAME_SIZES = {26: 120, 30: 145, 36: 170}  # size: strength of 255
ROW_HEIGHT = 88


def mercator(latitude):
    return math.degrees(
        math.log(math.tan(math.pi / 4 + math.radians(latitude) / 2))
    )


WEST = min(p[0] for p in OUTLINE)
EAST = max(p[0] for p in OUTLINE)
NORTH = max(mercator(p[1]) for p in OUTLINE)
SOUTH = min(mercator(p[1]) for p in OUTLINE)
PER_DEGREE = (WIDTH - 2 * MARGIN) / (EAST - WEST)
HEIGHT = round((NORTH - SOUTH) * PER_DEGREE) + 2 * MARGIN
SIZE = (WIDTH * SCALE, HEIGHT * SCALE)


def place(longitude, latitude):
    return (
        (MARGIN + (longitude - WEST) * PER_DEGREE) * SCALE,
        (MARGIN + (NORTH - mercator(latitude)) * PER_DEGREE) * SCALE,
    )


def blank():
    return Image.new('L', SIZE, 0)


def dot(draw, x, y, radius):
    r = radius * SCALE
    draw.ellipse([x - r, y - r, x + r, y + r], fill=255)


def draw_state():
    points = [place(*p) for p in OUTLINE]
    state = blank()
    ImageDraw.Draw(state).polygon(points, fill=255)
    border = blank()
    ImageDraw.Draw(border).line(
        points, fill=255, width=5 * SCALE, joint='curve'
    )
    # Stronger along the border, fading inwards.
    small = state.resize((WIDTH // 4, HEIGHT // 4))
    glow = ImageChops.invert(small).filter(ImageFilter.GaussianBlur(22))
    glow = ImageChops.multiply(glow.resize(SIZE, Image.BICUBIC), state)
    return state, border, glow


def draw_relief(state):
    random.seed(5)
    noise = Image.new('L', (15, 14))
    noise.putdata([random.randrange(256) for _ in range(15 * 14)])
    noise = noise.resize((WIDTH, HEIGHT), Image.BICUBIC)
    steps = noise.filter(ImageFilter.GaussianBlur(14)).point(
        lambda v: (v // 9) * 9
    )
    lines = steps.filter(ImageFilter.FIND_EDGES).point(
        lambda v: 255 if v > 4 else 0
    )
    lines = lines.resize(SIZE, Image.BICUBIC).filter(
        ImageFilter.GaussianBlur(1.2)
    )
    return ImageChops.multiply(lines, state)


def draw_routes():
    layer = blank()
    draw = ImageDraw.Draw(layer)
    for start, end, bend in ROUTES:
        x0, y0 = place(*TOWNS[start][:2])
        x1, y1 = place(*TOWNS[end][:2])
        mx = (x0 + x1) / 2 - (y1 - y0) * bend
        my = (y0 + y1) / 2 + (x1 - x0) * bend
        count = max(3, int(math.hypot(x1 - x0, y1 - y0) / (11 * SCALE)))
        for i in range(1, count):
            t = i / count
            a, b, c = (1 - t) ** 2, 2 * t * (1 - t), t * t
            dot(draw, a * x0 + b * mx + c * x1, a * y0 + b * my + c * y1, 1.7)
    return layer


def draw_towns():
    layer = blank()
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(str(FONT), 35 * SCALE)
    gap = 14 * SCALE
    sides = {
        'top': (0, -gap, 'mb'),
        'bottom': (0, gap, 'mt'),
        'left': (-gap, 0, 'rm'),
        'right': (gap, 0, 'lm'),
    }
    for name, (longitude, latitude, side) in TOWNS.items():
        x, y = place(longitude, latitude)
        dx, dy, anchor = sides[side]
        dot(draw, x, y, 6)
        draw.text((x + dx, y + dy), name, font=font, fill=255, anchor=anchor)
    return layer


def behind_logo():
    fade = Image.new('L', (WIDTH, HEIGHT), 255)
    w, h = LOGO_WIDTH * WIDTH, LOGO_HEIGHT * WIDTH
    ImageDraw.Draw(fade).rounded_rectangle(
        [
            (WIDTH - w) / 2,
            (HEIGHT - h) / 2 + 12,
            (WIDTH + w) / 2,
            (HEIGHT + h) / 2 - 12,
        ],
        40,
        fill=40,
    )
    return fade.filter(ImageFilter.GaussianBlur(16)).resize(
        SIZE, Image.BICUBIC
    )


def draw_names(land):
    """Rows of names wherever `land` (the map's shape) leaves room."""
    width, height = PICTURE
    # The map and some space around it.
    taken = land.resize((width // 4, height // 4)).filter(
        ImageFilter.MaxFilter(13)
    )
    taken = taken.resize(PICTURE)
    layer = Image.new('L', PICTURE, 0)
    draw = ImageDraw.Draw(layer)
    rng = random.Random(11)
    pool = []
    recent = []

    def next_name():
        name = None
        for _ in range(200):
            if not pool:
                pool.extend(NAMES)
                rng.shuffle(pool)
            name = pool.pop()
            if name not in recent[-26:]:
                break
        return name

    for y in range(30, height - 20, ROW_HEIGHT):
        x = -rng.randrange(20, 150)
        while x < width:
            size = rng.choice(list(NAME_SIZES))
            font = ImageFont.truetype(str(FONT), size)
            name = next_name()
            length = draw.textlength(name, font=font)
            box = (
                max(0, int(x) - 14),
                max(0, y - 24),
                min(width, int(x + length) + 14),
                min(height, y + 24),
            )
            if box[2] > box[0] and taken.crop(box).getbbox() is None:
                draw.text(
                    (x, y), name, font=font, fill=NAME_SIZES[size], anchor='lm'
                )
                recent.append(name)
                x += length + rng.randrange(52, 96)
            else:
                pool.append(name)
                x += 40
    return layer


def add_names(state_map):
    height = round(MAP_WIDTH * state_map.height / state_map.width)
    state_map = state_map.resize((MAP_WIDTH, height), Image.LANCZOS)
    corner = ((PICTURE[0] - MAP_WIDTH) // 2, (PICTURE[1] - height) // 2)
    land = Image.new('L', PICTURE, 0)
    land.paste(
        state_map.getchannel('A').point(lambda v: 255 if v > 6 else 0), corner
    )
    names = draw_names(land)
    picture = Image.new('RGBA', PICTURE, NAMES_COLOUR + (0,))
    picture.putalpha(names.point(lambda v: round(v * NAMES_STRENGTH)))
    picture.alpha_composite(state_map, corner)
    return picture


def main():
    state, border, glow = draw_state()
    fade = behind_logo()
    layers = [
        # (shape, colour, strength)
        (state, (238, 160, 150), 0.10),
        (glow, (232, 130, 125), 0.15),
        (draw_relief(state), (180, 100, 105), 0.07),
        (border, (220, 140, 135), 0.50),
        (ImageChops.multiply(draw_routes(), fade), (120, 75, 85), 0.38),
        (ImageChops.multiply(draw_towns(), fade), (145, 45, 60), 0.62),
    ]
    picture = Image.new('RGBA', SIZE, (0, 0, 0, 0))
    for shape, colour, strength in layers:
        layer = Image.new('RGBA', SIZE, colour + (0,))
        layer.putalpha(shape.point(lambda v, s=strength: round(v * s)))
        picture = Image.alpha_composite(picture, layer)
    picture = add_names(picture.resize((WIDTH, HEIGHT), Image.LANCZOS))
    for path in OUTPUTS:
        picture.save(path, quality=82, method=6, alpha_quality=90)
    print('%dx%d' % picture.size)


if __name__ == '__main__':
    main()

"""Generate PANEL 94's launcher icons and splash screens.

Run from the repository root with Python + Pillow:
    python scripts/generate-android-assets.py
"""

from __future__ import annotations

import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "android" / "app" / "src" / "main" / "res"
FONT_DIR = Path("C:/Windows/Fonts")
INK = "#D8D6D0"
ORANGE = "#E05A2B"
BACKGROUND = "#111315"


def find_font(candidates: list[str]) -> Path:
    for candidate in candidates:
        path = FONT_DIR / candidate
        if path.exists():
            return path
    raise FileNotFoundError(f"None of these fonts exist: {candidates}")


BOLD_FONT = find_font(["bahnschrift.ttf", "segoeuib.ttf", "arialbd.ttf"])
BODY_FONT = find_font(["msyh.ttc", "simhei.ttf", "arial.ttf"])
MONO_FONT = find_font(["consola.ttf", "cour.ttf"])


def font(path: Path, size: int, weight: str | None = None) -> ImageFont.FreeTypeFont:
    face = ImageFont.truetype(str(path), size)
    if weight:
        try:
            face.set_variation_by_name(weight)
        except (OSError, ValueError):
            pass
    return face


def draw_icon_foreground(canvas: Image.Image) -> None:
    """Draw the adaptive-icon foreground in 108 x 108 design units."""
    size = canvas.width
    unit = size / 108
    draw = ImageDraw.Draw(canvas)

    # Low-contrast concrete flecks keep the dark field from feeling flat.
    rng = random.Random(94)
    flecks = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    fleck_draw = ImageDraw.Draw(flecks)
    for _ in range(150):
        x = rng.randrange(size)
        y = rng.randrange(size)
        length = rng.randint(1, max(1, int(unit * 1.6)))
        alpha = rng.randint(8, 24)
        fleck_draw.line(
            (x, y, x + length, y + rng.choice([-1, 0, 0, 1])),
            fill=(216, 214, 208, alpha),
            width=max(1, int(unit * 0.25)),
        )
    canvas.alpha_composite(flecks)

    # Tuning rule: short sodium-orange lead-in, then a quieter hairline.
    rule_y = 32 * unit
    draw.rectangle(
        (33 * unit, rule_y, 45 * unit, rule_y + 1.7 * unit), fill=ORANGE
    )
    draw.rectangle(
        (48 * unit, rule_y, 75 * unit, rule_y + 1.1 * unit),
        fill=(216, 214, 208, 135),
    )
    draw.rectangle(
        (33 * unit, rule_y, 35 * unit, rule_y + 1.7 * unit), fill=ORANGE
    )

    # The station number is the mark: bold condensed numerals in warm phosphor ink.
    numerals = font(BOLD_FONT, round(50 * unit), "Bold")
    numeral_box = draw.textbbox((0, 0), "94", font=numerals, anchor="lt")
    numeral_w = numeral_box[2] - numeral_box[0]
    numeral_h = numeral_box[3] - numeral_box[1]
    numeral_x = (108 * unit - numeral_w) / 2 - numeral_box[0]
    numeral_y = 53 * unit - numeral_h / 2 - numeral_box[1]
    draw.text(
        (numeral_x, numeral_y),
        "94",
        font=numerals,
        fill=INK,
        anchor="lt",
    )

    # A tiny FM tag and orange baseline act as the carrier signal.
    tag = font(MONO_FONT, round(6.2 * unit))
    tag_box = draw.textbbox((0, 0), "FM", font=tag, anchor="lt")
    draw.text(
        ((108 * unit - (tag_box[2] - tag_box[0])) / 2, 71 * unit),
        "FM",
        font=tag,
        fill=ORANGE,
        anchor="lt",
    )
    draw.rectangle(
        (47 * unit, 82 * unit, 61 * unit, 82.8 * unit),
        fill=(224, 90, 43, 175),
    )


def adaptive_foreground(size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw_icon_foreground(canvas)
    return canvas


def launcher_icon(size: int, round_icon: bool) -> Image.Image:
    scale = size / 108
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    plate = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    plate_draw = ImageDraw.Draw(plate)
    plate_draw.rectangle((0, 0, size, size), fill=BACKGROUND)
    draw_icon_foreground(plate)

    mask = Image.new("L", (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    if round_icon:
        mask_draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    else:
        mask_draw.rounded_rectangle(
            (0, 0, size - 1, size - 1), radius=round(21 * scale), fill=255
        )
    canvas.paste(plate, (0, 0), mask)
    return canvas


def tracked_text(
    draw: ImageDraw.ImageDraw,
    position: tuple[float, float],
    text: str,
    face: ImageFont.FreeTypeFont,
    fill: str | tuple[int, int, int],
    tracking: float,
) -> None:
    x, y = position
    for character in text:
        draw.text((x, y), character, font=face, fill=fill, anchor="lt")
        x += draw.textlength(character, font=face) + tracking


def text_width(
    draw: ImageDraw.ImageDraw, text: str, face: ImageFont.FreeTypeFont, tracking: float
) -> float:
    return sum(draw.textlength(character, font=face) for character in text) + tracking * (
        len(text) - 1
    )


def splash(width: int, height: int) -> Image.Image:
    image = Image.new("RGB", (width, height), "#08090A")
    draw = ImageDraw.Draw(image, "RGBA")
    short = min(width, height)
    cx, cy = width / 2, height * 0.48

    # Faint radial sodium glow behind the lockup.
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(overlay)
    for step in range(12, 0, -1):
        rx = short * 0.04 * step
        ry = short * 0.06 * step
        alpha = int(2 + (12 - step) * 1.15)
        glow_draw.ellipse(
            (cx - rx, cy - ry, cx + rx, cy + ry),
            fill=(111, 47, 23, alpha),
        )
    overlay = overlay.filter(ImageFilter.GaussianBlur(short * 0.055))
    image = Image.alpha_composite(image.convert("RGBA"), overlay)
    draw = ImageDraw.Draw(image, "RGBA")

    # Scanlines echo the CRT texture used throughout the app.
    scanline = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    scan_draw = ImageDraw.Draw(scanline)
    gap = max(3, round(short / 330))
    for y in range(0, height, gap):
        scan_draw.line((0, y, width, y), fill=(0, 0, 0, 38))
    image = Image.alpha_composite(image, scanline)
    draw = ImageDraw.Draw(image, "RGBA")

    title_size = round(short * 0.086)
    title_face = font(BOLD_FONT, title_size, "Bold")
    tracking = title_size * 0.065
    title = "PANEL 94"
    title_w = text_width(draw, title, title_face, tracking)
    title_top = cy - title_size * 0.78

    draw.rectangle(
        (cx - short * 0.105, title_top - short * 0.055, cx - short * 0.085, title_top - short * 0.052),
        fill=ORANGE,
    )
    draw.rectangle(
        (cx - short * 0.079, title_top - short * 0.055, cx + short * 0.105, title_top - short * 0.053),
        fill=(216, 214, 208, 70),
    )
    tracked_text(
        draw, (cx - title_w / 2, title_top), title, title_face, INK, tracking
    )

    zh_size = round(short * 0.034)
    zh_face = font(BODY_FONT, zh_size)
    zh_text = "灰 墙 短 波"
    zh_w = text_width(draw, zh_text, zh_face, zh_size * 0.08)
    tracked_text(
        draw,
        (cx - zh_w / 2, title_top + title_size * 1.11),
        zh_text,
        zh_face,
        (216, 214, 208, 188),
        zh_size * 0.08,
    )

    caption_size = round(short * 0.0145)
    caption_face = font(MONO_FONT, caption_size)
    caption = "ROOFTOP NODE  //  94.0 MHz  //  23:00—05:00"
    caption_w = text_width(draw, caption, caption_face, caption_size * 0.15)
    tracked_text(
        draw,
        (cx - caption_w / 2, title_top + title_size * 1.91),
        caption,
        caption_face,
        (134, 139, 144, 215),
        caption_size * 0.15,
    )

    return image.convert("RGB")


def main() -> None:
    density_launcher = {
        "mdpi": 48,
        "hdpi": 72,
        "xhdpi": 96,
        "xxhdpi": 144,
        "xxxhdpi": 192,
    }
    density_foreground = {
        "mdpi": 108,
        "hdpi": 162,
        "xhdpi": 216,
        "xxhdpi": 324,
        "xxxhdpi": 432,
    }
    for density, size in density_launcher.items():
        folder = RES / f"mipmap-{density}"
        launcher_icon(size, False).save(folder / "ic_launcher.png", optimize=True)
        launcher_icon(size, True).save(folder / "ic_launcher_round.png", optimize=True)
    for density, size in density_foreground.items():
        folder = RES / f"mipmap-{density}"
        adaptive_foreground(size).save(folder / "ic_launcher_foreground.png", optimize=True)

    # Rebuild each existing splash slot at its native density.
    for splash_path in sorted(RES.glob("drawable*/splash.png")):
        with Image.open(splash_path) as current:
            width, height = current.size
        splash(width, height).save(splash_path, optimize=True)

    print("Generated launcher icons and splash screens.")


if __name__ == "__main__":
    main()

"""Render the browser-extension PNG icons from simple vector-like shapes."""

from pathlib import Path

from PIL import Image, ImageDraw


SCALE = 512
COLOR = (91, 124, 250, 255)


def render() -> Image.Image:
    image = Image.new("RGBA", (SCALE, SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    # Browser window outline.
    draw.rounded_rectangle((68, 96, 445, 416), radius=72, outline=COLOR, width=34)
    # Address-bar separator.
    draw.line((78, 178, 435, 178), fill=COLOR, width=32)
    # A single browser chrome dot.
    draw.ellipse((112, 127, 136, 151), fill=COLOR)
    # Eye outline and pupil inside the page area.
    draw.ellipse((164, 214, 348, 340), outline=COLOR, width=30)
    draw.ellipse((219, 245, 293, 319), fill=COLOR)
    return image


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    out_dir = root / "extension" / "icons"
    out_dir.mkdir(parents=True, exist_ok=True)
    image = render()
    for size in (16, 32, 48, 128):
        resized = image.resize((size, size), Image.Resampling.LANCZOS)
        resized.save(out_dir / f"icon{size}.png")


if __name__ == "__main__":
    main()

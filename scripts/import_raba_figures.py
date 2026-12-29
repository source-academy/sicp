"""Copy Andres Raba's figures into static/img_scheme, with their fonts embedded.

Usage: python3 scripts/import_raba_figures.py <checkout of github.com/sarabander/sicp>

A figure of the book is shown as an image, and an image cannot load the
stylesheet of fonts that the originals refer to, so each drawing carries the
faces that it uses.
"""

import base64
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = ROOT / "static" / "fonts"
TARGET = ROOT / "static" / "img_scheme"


def faces():
    """The @font-face rules of the fonts: (family, style, weight, file)."""
    css = (FONTS / "fonts.css").read_text()
    for rule in re.findall(r"@font-face\s*{([^}]*)}", css):
        values = dict(re.findall(r"([a-z-]+)\s*:\s*([^;]+);", rule))
        yield (
            values["font-family"].strip("'\""),
            values.get("font-style", "normal"),
            values.get("font-weight", "normal"),
            re.search(r"url\('([^']+)'\)", values["src"])[1],
        )


def embed(svg):
    svg = re.sub(r"<\?xml-stylesheet[^?]*\?>\s*", "", svg)
    italic = re.search(r"font-style\s*[:=]\s*\"?italic", svg)
    bold = re.search(r"font-weight\s*[:=]\s*\"?(bold|[6-9]00)", svg)
    rules = []
    for family, style, weight, file in faces():
        used = re.search(r"font-family\s*[:=]\s*[\"']?" + re.escape(family) + r"\b", svg)
        if not used or (style == "italic" and not italic) or (weight == "bold" and not bold):
            continue
        data = base64.b64encode((FONTS / file).read_bytes()).decode()
        rules.append(
            f"@font-face{{font-family:'{family}';font-style:{style};font-weight:{weight};"
            f"src:url(data:font/woff;base64,{data}) format('woff')}}"
        )
    if not rules:
        return svg
    style = "<style type=\"text/css\">" + "".join(rules) + "</style>"
    return re.sub(r"(<svg\b[^>]*>)", lambda m: m[1] + style, svg, count=1)


def main(checkout):
    TARGET.mkdir(exist_ok=True)
    drawings = sorted(pathlib.Path(checkout).glob("html/fig/chap*/*.svg"))
    for drawing in drawings:
        (TARGET / drawing.name).write_text(embed(drawing.read_text()))
    print(f"{len(drawings)} figures written to {TARGET}")


if __name__ == "__main__":
    main(sys.argv[1])

"""一口馬主サムネイル（1200×630）にタイトルを描く。

台紙はロゴとイラスト付きの OGP。左の白地に、例画像と同じ軸で
Noto Sans JP Black（無ければ太ゴシック）のタイトルを載せる。
"""

from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CANVAS_SIZE = (1200, 630)
CENTER_X = 331
TOP_Y = 264
MAX_WIDTH = 490
MAX_BOTTOM = 540
DEFAULT_SIZE = 68
MIN_SIZE = 32
# 1行は見本の大きさに近いときだけ。収まらなければ2行、それでも無理なら3行。
ONE_LINE_MIN = 64
TWO_LINE_MIN = 44
MAX_LINES = 3
FILL = (0, 0, 0)
NO_LINE_START = set("、。，．！？!?」』）)]】…")
NO_LINE_END = set("（([「『【")

_FONT_CACHE: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}


def app_root() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


def base_image_path() -> Path:
    return app_root() / "assets" / "base.png"


def find_font() -> Path:
    candidates = [
        app_root() / "assets" / "fonts" / "NotoSansJP-VF.ttf",
        Path(r"C:\Windows\Fonts\NotoSansJP-VF.ttf"),
        Path(r"C:\Windows\Fonts\YuGothB.ttc"),
        Path(r"C:\Windows\Fonts\BIZ-UDGothicB.ttc"),
        Path(r"C:\Windows\Fonts\meiryob.ttc"),
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(
        "日本語の太ゴシックが見つかりません。"
        " Noto Sans JP、游ゴシック Bold、BIZ UDPゴシック Bold、メイリオ Bold のいずれかが必要です。"
    )


def load_font(size: int) -> ImageFont.FreeTypeFont:
    path = find_font()
    key = (str(path), size)
    cached = _FONT_CACHE.get(key)
    if cached is not None:
        return cached
    font = ImageFont.truetype(str(path), size=size)
    if "NotoSansJP" in path.name:
        font.set_variation_by_name("Black")
    _FONT_CACHE[key] = font
    return font


def normalize_title(title: str) -> str:
    return title.replace("\r\n", "\n").replace("\r", "\n").strip()


def wrap_text(text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    lines: list[str] = []
    for paragraph in text.split("\n"):
        if paragraph == "":
            lines.append("")
            continue
        current = ""
        for char in paragraph:
            trial = current + char
            if current and font.getlength(trial) > max_width:
                lines.append(current)
                current = char
            else:
                current = trial
        if current:
            lines.append(current)
    return lines


def _line_gap(size: int) -> int:
    return round(size * 94 / 68)


def _fits(lines: list[str], size: int, gap: int) -> bool:
    visible = [line for line in lines if line]
    if not visible or len(lines) > MAX_LINES:
        return False
    bottom = TOP_Y + (len(lines) - 1) * gap + size
    return bottom <= MAX_BOTTOM


def _split_evenly(text: str, line_count: int) -> list[str]:
    """行長の差は1字以内。端数は後ろの行に回し、見本のように2行目を長くする。"""
    base, extra = divmod(len(text), line_count)
    lines: list[str] = []
    index = 0
    for i in range(line_count):
        take = base + (1 if i >= line_count - extra else 0)
        lines.append(text[index : index + take])
        index += take
    return lines


def _apply_kinsoku(
    lines: list[str], font: ImageFont.FreeTypeFont, max_width: int
) -> list[str]:
    lines = list(lines)
    changed = True
    while changed:
        changed = False
        for i in range(1, len(lines)):
            if not lines[i] or not lines[i - 1]:
                continue
            if lines[i][0] in NO_LINE_START:
                merged = lines[i - 1] + lines[i][0]
                if font.getlength(merged) <= max_width:
                    lines[i - 1] = merged
                    lines[i] = lines[i][1:]
                    changed = True
            if lines[i - 1] and lines[i - 1][-1] in NO_LINE_END:
                moved = lines[i - 1][-1] + lines[i]
                if font.getlength(moved) <= max_width:
                    lines[i - 1] = lines[i - 1][:-1]
                    lines[i] = moved
                    changed = True
    return lines


def _lines_fit(lines: list[str], font: ImageFont.FreeTypeFont, size: int) -> bool:
    if any(font.getlength(line) > MAX_WIDTH for line in lines if line):
        return False
    return _fits(lines, size, _line_gap(size))


def _layout_plain(text: str) -> tuple[ImageFont.FreeTypeFont, list[str], int] | None:
    plan = (
        (1, ONE_LINE_MIN),
        (2, TWO_LINE_MIN),
        (3, MIN_SIZE),
    )
    for line_count, min_size in plan:
        if line_count > len(text):
            continue
        for size in range(DEFAULT_SIZE, min_size - 1, -2):
            font = load_font(size)
            lines = _apply_kinsoku(_split_evenly(text, line_count), font, MAX_WIDTH)
            if _lines_fit(lines, font, size):
                return font, lines, _line_gap(size)
    return None


def _layout_explicit(text: str) -> tuple[ImageFont.FreeTypeFont, list[str], int] | None:
    for size in range(DEFAULT_SIZE, MIN_SIZE - 1, -2):
        font = load_font(size)
        lines = _apply_kinsoku(wrap_text(text, font, MAX_WIDTH), font, MAX_WIDTH)
        if _lines_fit(lines, font, size):
            return font, lines, _line_gap(size)
    return None


def layout_title(title: str) -> tuple[ImageFont.FreeTypeFont, list[str], int]:
    text = normalize_title(title)
    if not text:
        raise ValueError("タイトルが空です。")

    chosen = _layout_explicit(text) if "\n" in text else _layout_plain(text)
    if chosen is not None:
        return chosen

    font = load_font(MIN_SIZE)
    lines = wrap_text(text, font, MAX_WIDTH)
    gap = _line_gap(MIN_SIZE)
    if len(lines) > MAX_LINES:
        kept = lines[:MAX_LINES]
        last = kept[-1]
        ellipsis = "…"
        while last and font.getlength(last + ellipsis) > MAX_WIDTH:
            last = last[:-1]
        kept[-1] = last + ellipsis
        lines = kept
    return font, lines, gap


@dataclass(frozen=True)
class RenderResult:
    image: Image.Image
    font_size: int
    lines: tuple[str, ...]


def render_thumbnail(title: str) -> RenderResult:
    base = Image.open(base_image_path()).convert("RGB")
    text = normalize_title(title)
    if not text:
        return RenderResult(image=base, font_size=0, lines=())

    font, lines, gap = layout_title(text)
    image = base.copy()
    draw = ImageDraw.Draw(image)
    y = TOP_Y
    for line in lines:
        if line:
            draw.text((CENTER_X, y), line, font=font, fill=FILL, anchor="mt")
        y += gap
    size = font.size
    return RenderResult(image=image, font_size=size, lines=tuple(lines))


def save_thumbnail(title: str, output: Path) -> RenderResult:
    result = render_thumbnail(title)
    output.parent.mkdir(parents=True, exist_ok=True)
    result.image.save(output, "PNG", optimize=True)
    return result

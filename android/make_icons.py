"""Иконки приложения из graphic/new_icon.png: адаптивная иконка Android, legacy-PNG и иконки PWA.

Запуск из папки android/:  python make_icons.py
"""
from PIL import Image, ImageDraw
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "graphic", "new_icon.png")
RES = os.path.join(HERE, "app", "src", "main", "res")
VIEWER = os.path.join(HERE, "..", "viewer")

# Рисунок в new_icon.png: 1000x1000, белый фон. Обрезаем по содержимому вместе с мягкой тенью.
CROP = (60, 150, 940, 888)  # 880x738

# Адаптивная иконка: слой 108dp, видимая область — центральные 72dp (круглая маска — диаметр 72dp).
# Рисунок шириной 72dp и чуть сдвинут влево-вверх: так основная масса (блокнот + лупа) в центре,
# а ручка лупы целиком помещается в круглую маску.
ADAPTIVE_WIDTH_DP = 72.0
ADAPTIVE_DX_DP = -2.5
ADAPTIVE_DY_DP = -1.5


def load_art() -> Image.Image:
    return Image.open(SRC).convert("RGB").crop(CROP)


def adaptive_layer(art: Image.Image, size_px: int) -> Image.Image:
    """Слой foreground 108dp x 108dp с белым фоном (как в исходнике)."""
    k = size_px / 108.0
    canvas = Image.new("RGB", (size_px, size_px), (255, 255, 255))
    w = int(round(ADAPTIVE_WIDTH_DP * k))
    h = int(round(w * art.height / art.width))
    scaled = art.resize((w, h), Image.LANCZOS)
    x = int(round((size_px - w) / 2 + ADAPTIVE_DX_DP * k))
    y = int(round((size_px - h) / 2 + ADAPTIVE_DY_DP * k))
    canvas.paste(scaled, (x, y))
    return canvas


def rounded_icon(art: Image.Image, size_px: int, art_width: float = 0.86) -> Image.Image:
    """Обычная (не адаптивная) иконка: белый квадрат со скруглёнными углами и рисунком по центру."""
    # рисуем в 4x и уменьшаем, чтобы края были гладкими
    big = size_px * 4
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    radius = int(round(big * 0.22))
    ImageDraw.Draw(img).rounded_rectangle((0, 0, big - 1, big - 1), radius=radius, fill=(255, 255, 255, 255))

    w = int(round(big * art_width))
    h = int(round(w * art.height / art.width))
    scaled = art.resize((w, h), Image.LANCZOS)
    img.paste(scaled, ((big - w) // 2, (big - h) // 2))
    return img.resize((size_px, size_px), Image.LANCZOS)


def save(img: Image.Image, folder: str, name: str) -> None:
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, name)
    img.save(path, optimize=True)
    print("ok", os.path.relpath(path, HERE), img.size)


def main() -> None:
    art = load_art()

    # 1. Адаптивная иконка: foreground 108dp в каждой плотности (background — белый @color/icon_bg)
    for bucket, px in {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}.items():
        layer = adaptive_layer(art, px)
        save(layer, os.path.join(RES, f"drawable-{bucket}"), "ic_launcher_foreground.png")

    # 2. Legacy-иконка (mipmap-*/ic_launcher.png) — для лаунчеров и каталогов, читающих PNG напрямую
    for bucket, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        icon = rounded_icon(art, px, 0.88)
        save(icon, os.path.join(RES, f"mipmap-{bucket}"), "ic_launcher.png")

    # 3. Иконки вьюера для браузера и ярлыка «на главный экран» (PWA / Termux-вариант)
    save(rounded_icon(art, 192, 0.86), VIEWER, "icon-192.png")
    save(rounded_icon(art, 512, 0.86), VIEWER, "icon-512.png")


if __name__ == "__main__":
    main()

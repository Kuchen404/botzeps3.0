"""Legt neben jedes PNG der Mini App eine kleinere WebP-Fassung.

python3 scripts/bilder-webp.py   (braucht Pillow)

Der Server schickt sie Geräten, die WebP annehmen (src/medien.ts); das PNG bleibt Quelle und Rückfall.
Nach neuen oder geänderten Bildern erneut ausführen.
"""
import io, pathlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

WURZEL = pathlib.Path(__file__).resolve().parents[1] / "src"


def wandle(png):
    puffer, ziel = io.BytesIO(), png.with_suffix(".webp")
    Image.open(png).convert("RGBA").save(puffer, "WEBP", quality=82, alpha_quality=100, method=4)
    if puffer.tell() < png.stat().st_size * .95:
        ziel.write_bytes(puffer.getvalue()); return png.stat().st_size, puffer.tell()
    ziel.unlink(missing_ok=True); return png.stat().st_size, png.stat().st_size


bilder = sorted([*(WURZEL / "figuren/medien").glob("*.png"), *(WURZEL / "boss/medien").glob("*.png")])
with ThreadPoolExecutor() as pool:
    groessen = list(pool.map(wandle, bilder))
print(len(bilder), "Bilder:", sum(a for a, _ in groessen) // 1024, "KB PNG,", sum(b for _, b in groessen) // 1024, "KB WebP")

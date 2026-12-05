"""Publish the two public sample editors and their media."""
from pathlib import Path
from shutil import copyfile


HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "dist" / "demo"
OUT.mkdir(parents=True, exist_ok=True)
copyfile(HERE / "index.html", OUT / "index.html")
for name in ("mold-demo.html", "gallop-sample.webp"):
    copyfile(ROOT / name, OUT / name)
stitch = (ROOT / "gallop-demo.html").read_text(encoding="utf-8")
(OUT / "gallop-demo.html").write_text(
    stitch.replace('href="stitch.html"', 'href="https://usefervor.com/stitch.html"'),
    encoding="utf-8",
)
samples = OUT / "gallop-samples"
samples.mkdir(exist_ok=True)
for image in (ROOT / "gallop-samples").glob("*.webp"):
    copyfile(image, samples / image.name)

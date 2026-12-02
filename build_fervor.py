"""Prepare the two static sites. Run with Python 3 from any directory."""
from pathlib import Path
from shutil import copyfile

root = Path(__file__).resolve().parent
app = root / "FERVOR_9_1_12_MVP.html"
for name in ("app", "landing"):
    (root / "dist" / name).mkdir(parents=True, exist_ok=True)
copyfile(app, root / "dist/app/index.html")
copyfile(root / "landing.html", root / "dist/landing/index.html")
copyfile(app, root / "dist/landing" / app.name)

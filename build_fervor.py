"""Build separate static publish directories for usefervor.com and its app."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from urllib.request import urlopen

root = Path(__file__).resolve().parent
filename = "FERVOR_9_1_12_MVP.html"
asset_url = f"https://github.com/kevinnomu/Fervor/releases/download/v9.1.12/{filename}"
digest = "e1d7aa72423afcc2d24be3d807098f018ab79d2de5acb6c71e1ca078a57f3092"

# A downloaded release also supports building offline.
local_asset = root / filename
if local_asset.is_file():
    app = local_asset.read_bytes()
else:
    with urlopen(asset_url, timeout=90) as response:
        app = response.read()

if sha256(app).hexdigest() != digest:
    raise ValueError("The browser app does not match the pinned release.")

for site in ("app", "landing"):
    (root / "dist" / site).mkdir(parents=True, exist_ok=True)
(root / "dist/app/index.html").write_bytes(app)
copyfile(root / "landing.html", root / "dist/landing/index.html")
(root / "dist/landing" / filename).write_bytes(app)

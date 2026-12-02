"""Build separate static publish directories for usefervor.com and its app."""
import os
import re
from hashlib import sha256
from pathlib import Path
from studio_update import update_studio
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

# Replace the Design Chat component in the verified browser release.
marker = b'<script data-fv-preview="fv-preview-block-56">'
start = app.index(marker) + len(marker)
end = app.index(b"</script>", start)
if sha256(app[start:end]).hexdigest() != "ed61bcd7892be88c4820c916fb731dafd8c22dd814a000375ae1aa9e20fc055a":
    raise ValueError("Unexpected editor component in browser release.")
editor = (root / "design-editor.js").read_bytes()
if b"</script>" in editor.lower():
    raise ValueError("Unexpected closing script tag in editor.")
app = app[:start] + editor + app[end:]

for site in ("app", "landing"):
    (root / "dist" / site).mkdir(parents=True, exist_ok=True)
app = update_studio(app)
browser = app
chat_origin = os.environ.get("FERVOR_CHAT_ORIGIN", "").strip()
if chat_origin:
    if not re.fullmatch(r"https://[a-z0-9-]+\.onrender\.com", chat_origin):
        raise ValueError("Invalid FERVOR chat service origin.")
    connector = (root / "public-chat.js").read_bytes()
    connector = connector.replace(b"__FERVOR_CHAT_ORIGIN__", chat_origin.encode("ascii"))
    browser = app.replace(marker, b"<script>" + connector + b"</script>\n" + marker, 1)
(root / "dist/app/index.html").write_bytes(browser)
copyfile(root / "landing.html", root / "dist/landing/index.html")
(root / "dist/landing" / filename).write_bytes(app)

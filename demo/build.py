"""Build the standalone workspaces from FERVOR's shared sample editors."""
import sys
from hashlib import sha256
from pathlib import Path
from shutil import copyfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))
from showcase_build import showcase
from source_build import once

OUT = ROOT / "dist" / "demo"
OUT.mkdir(parents=True, exist_ok=True)


def versioned_asset(filename, content):
    path = Path(filename)
    suffix = sha256(content).hexdigest()[:12]
    name = f"{path.stem}.{suffix}{path.suffix}"
    (OUT / name).write_bytes(content)
    return name


stylesheet = versioned_asset("editor.css", (HERE / "editor.css").read_bytes())


shell = (HERE / "index.html").read_text(encoding="utf-8")
wordmark = (ROOT / "company/wordmark.svg").read_text(encoding="utf-8")
shell = once(shell, "<!-- FERVOR_WORDMARK -->", wordmark, "demo/index.html")
copyfile(HERE / "editor.css", OUT / "editor.css")

for filename in ("mold-demo.html", "gallop-demo.html"):
    page = showcase(filename, stylesheet)
    content = page.encode("utf-8")
    (OUT / filename).write_bytes(content)
    asset = versioned_asset(filename, content)
    shell = once(shell, f'data-source="{filename}"', f'data-source="{asset}"', "demo/index.html")
(OUT / "index.html").write_text(shell, encoding="utf-8")

copyfile(ROOT / "gallop-sample.webp", OUT / "gallop-sample.webp")
samples = OUT / "gallop-samples"
samples.mkdir(exist_ok=True)
for image in (ROOT / "gallop-samples").glob("*.webp"):
    copyfile(image, samples / image.name)

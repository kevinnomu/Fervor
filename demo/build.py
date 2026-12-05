"""Build the standalone workspaces from FERVOR's shared sample editors."""
import re
from hashlib import sha256
from pathlib import Path
from shutil import copyfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "dist" / "demo"
OUT.mkdir(parents=True, exist_ok=True)


def insert_once(source, marker, replacement):
    if source.count(marker) != 1:
        raise ValueError(f"Could not locate the demo integration point: {marker[:80]}")
    return source.replace(marker, replacement, 1)


def versioned_asset(filename, content):
    path = Path(filename)
    suffix = sha256(content).hexdigest()[:12]
    name = f"{path.stem}.{suffix}{path.suffix}"
    (OUT / name).write_bytes(content)
    return name


stylesheet = versioned_asset("editor.css", (HERE / "editor.css").read_bytes())


def editor(filename, workspace):
    page = (ROOT / filename).read_text(encoding="utf-8")
    page = insert_once(page, '<html lang="en">', f'<html lang="en" class="{workspace}">')
    marker = "</style></head>" if workspace == "mold" else "</style><main>"
    return insert_once(page, marker, marker.replace("</style>", f'</style><link rel="stylesheet" href="{stylesheet}">'))


landing = (ROOT / "landing.html").read_text(encoding="utf-8")
wordmark = re.search(r'<svg class="mobile-wordmark".*?</svg>', landing, re.S)
if wordmark is None:
    raise ValueError("Missing the FERVOR bar wordmark")
shell = (HERE / "index.html").read_text(encoding="utf-8")
shell = insert_once(shell, "<!-- FERVOR_WORDMARK -->", wordmark[0])
copyfile(HERE / "editor.css", OUT / "editor.css")

mold = editor("mold-demo.html", "mold")
# Reuse the same mask generation and wrapped vessel geometry as production Studio.
studio = (ROOT / "FERVOR_9_1_12_MVP.html").read_text(encoding="utf-8")
shared_geometry = []
for definition in ("window.MoldEmboss=", "window.MoldWrapped="):
    start = studio.index(definition)
    shared_geometry.append(studio[start:studio.index("</script>", start)])
mold = insert_once(mold, "</main>", (HERE / "shape-panels.html").read_text() + "</main>")
marker = "syncTheme();fit();rebuild();choose(sampleCup?'orbit':'shape');"
controls = "\n".join((HERE / script).read_text() for script in
                     ("vessel-controls.js", "shape-layout.js", "shape-surface.js"))
mold = insert_once(mold, marker, "\n".join(shared_geometry + [controls, "startForm();syncTheme();"]))
mold = insert_once(mold, "if(b.dataset.tool)choose(b.dataset.tool);else{stop();fit();}",
                   "if(b.dataset.tool)openTool(b);else if(b.id==='fit'){stop();fit();}")
mold = insert_once(mold, "'Handle: '+state.handleStyle,'Finish: '+finish",
                   "'Handle: '+state.handleStyle,'Finish: '+finish,...describeMarks()")
mold = insert_once(mold, "by('handle').value=state.handleStyle;", "by('handle').value=state.handleStyle;updateVesselSpecs();")
marker = "ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);"
mold = insert_once(mold, marker, marker + """
    ctx.save();
    ctx.beginPath();
    for (let x = .5; x < w; x += 25) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = .5; y < h; y += 25) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.strokeStyle = 'rgba(221,211,191,.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
""")
(OUT / "mold-demo.html").write_text(mold, encoding="utf-8")

stitch = editor("gallop-demo.html", "stitch")
stitch = insert_once(stitch, 'href="stitch.html"', 'href="https://usefervor.com/stitch.html"')
marker = "setPatterns($('stitch-type').value);rebuild();go(0,!reduced.matches);"
stitch = insert_once(stitch, marker, (HERE / "stitch-controls.js").read_text() + "\n" + marker)
stitch = insert_once(stitch, "$('progress').max=segments.length;", "$('progress').max=segments.length;updatePlanSpecs();")
stitch = insert_once(stitch, "$('styles').hidden=stage!==STITCHES&&stage!==SAMPLE;", "$('styles').hidden=false;")
stitch = insert_once(stitch, "$('edit').hidden=stage!==HOOP;", "$('edit').hidden=false;")
stitch = insert_once(stitch, "new ResizeObserver(fitFrame).observe(main);", "")
(OUT / "gallop-demo.html").write_text(stitch, encoding="utf-8")

for filename, page in (("mold-demo.html", mold), ("gallop-demo.html", stitch)):
    asset = versioned_asset(filename, page.encode("utf-8"))
    shell = insert_once(shell, f'data-source="{filename}"', f'data-source="{asset}"')
(OUT / "index.html").write_text(shell, encoding="utf-8")

copyfile(ROOT / "gallop-sample.webp", OUT / "gallop-sample.webp")
samples = OUT / "gallop-samples"
samples.mkdir(exist_ok=True)
for image in (ROOT / "gallop-samples").glob("*.webp"):
    copyfile(image, samples / image.name)

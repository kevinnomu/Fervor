import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def devlog_html():
    sections = []
    for release in json.loads((ROOT / 'devlog.json').read_text()):
        entries = []
        for area, title, instructions, reason in release['entries']:
            entries.append(f'<details><summary>{escape(area)} · {escape(title)}</summary><p>{escape(instructions)}</p><p><strong>Why it changed</strong> · {escape(reason)}</p></details>')
        sections.append(f'<h3>{escape(release["date"])} · {escape(release["edition"])}</h3>' + ''.join(entries))
    return '<section class="fv-guide-changes"><h2>Studio devlog and guide</h2>' + ''.join(sections) + '</section>'

def apply(change):
    markup = json.dumps(devlog_html(), ensure_ascii=True)
    change("d.querySelector('button').onclick=()=>d.close();d.addEventListener('close',()=>{d.remove();trigger?.focus?.({preventScroll:true});", "d.querySelector('header').after(document.createRange().createContextualFragment("+markup+"));d.querySelector('button').onclick=()=>d.close();d.addEventListener('close',()=>{d.remove();trigger?.focus?.({preventScroll:true});")

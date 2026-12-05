"""Syntax-check executable inline JavaScript exactly as the browser receives it."""
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
CLASSIC_TYPES = {'', 'text/javascript', 'application/javascript'}


class InlineScripts(HTMLParser):
    def __init__(self, filename):
        super().__init__()
        self.filename = filename
        self.name = None
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == 'script' and attributes.get('type', '') in CLASSIC_TYPES and 'src' not in attributes:
            name = attributes.get('id') or attributes.get('data-fv-preview') or str(self.getpos()[0])
            self.name = f'{self.filename}:{name}'

    def handle_data(self, data):
        if self.name is not None:
            self.scripts.append((self.name, data))

    def handle_endtag(self, tag):
        if tag == 'script':
            self.name = None


def main():
    scripts = []
    seen = set()
    for page in sorted((ROOT / 'dist').rglob('*.html')):
        document = page.read_bytes()
        digest = sha256(document).digest()
        if digest in seen:
            continue
        seen.add(digest)
        parser = InlineScripts(page.relative_to(ROOT))
        parser.feed(document.decode('utf-8'))
        parser.close()
        scripts.extend(parser.scripts)
    if not scripts:
        raise ValueError('Build the release pages before running this check')
    check = """
const fs = require('node:fs');
const vm = require('node:vm');
const scripts = JSON.parse(fs.readFileSync(0, 'utf8'));
for (const [filename, source] of scripts) {
    new vm.Script(source, {filename});
}
console.log('Parsed ' + scripts.length + ' inline scripts.');
"""
    subprocess.run(['node', '-e', check], input=json.dumps(scripts), text=True, check=True)


if __name__ == '__main__':
    main()

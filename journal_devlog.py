"""Render public release notes from the Studio's dated change history."""
import json
from collections import defaultdict
from datetime import date
from html import escape
from pathlib import Path


def render_devlog(history: Path) -> tuple[str, str]:
    releases = defaultdict(list)
    for release in json.loads(history.read_text(encoding='utf-8')):
        releases[release['date']].append(release)

    sections = []
    jump_links = []
    for day in sorted(releases, reverse=True):
        label = date.fromisoformat(day).strftime('%B %d, %Y').replace(' 0', ' ')
        jump_links.append(f'<a href="#release-{day}">{label}</a>')
        editions = []
        for release in releases[day]:
            areas = defaultdict(list)
            for area, title, change, reason in release['entries']:
                areas[area].append(
                    f'<details><summary>{escape(title)}</summary><p>{escape(change)}</p>'
                    f'<p><strong>Why it changed</strong> · {escape(reason)}</p></details>'
                )
            topics = ''.join(
                f'<h4>{escape(area)}</h4>' + ''.join(areas[area]) for area in sorted(areas)
            )
            editions.append(f'<div class="devlog-edition"><h3>{escape(release["edition"])}</h3>{topics}</div>')
        sections.append(
            f'<section id="release-{day}" class="section"><div class="wrap journal-column">'
            f'<h2><time datetime="{day}">{label}</time></h2>{"".join(editions)}</div></section>'
        )
    return '<nav class="contents-links devlog-dates" aria-label="Release dates">' + ' '.join(jump_links) + '</nav>', '\n'.join(sections)

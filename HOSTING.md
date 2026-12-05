# Build and restore FERVOR

A clean checkout and Python 3.10 or newer can build the frontend without network access or additional packages. From the repository root, run

```sh
python3 build_fervor.py
python3 demo/build.py
python3 -m pip install -r tests/requirements.txt
python3 -m unittest discover -s tests -v
```

With Node.js installed, run `python3 tests/check_scripts.py` to parse the executable inline JavaScript in every release page. GitHub also runs this check.

| Product | Editable source | Publish directory |
| --- | --- | --- |
| Studio at app.usefervor.com | `studio/document.html`, its named scripts, styles and assets, and the shared files in `studio/shared-inputs.json` | `dist/app` |
| Company at usefervor.com | `landing.html`, article templates, and `company/` | `dist/landing` |
| Public demo | `demo/`, `shared/wrapped-geometry.js`, and the Mold and Gallop showcase templates | `dist/demo` |

See [Studio architecture](docs/studio-architecture.md) for service ownership, dependency direction and recovery guarantees.

## Making a change

Open the named source file for the feature. The Studio document sets the execution order and embeds each module with `{{FV:file:path}}`. Binary assets use `{{FV:base64:path}}`. Paths start at the repository root. Studio checks every source file under its directory and the shared inputs listed in its inventory. Missing, duplicate, circular, and unused module includes fail the build. The release check also validates the mapping between the editor and its standalone preview.

The company pages use one header, stylesheet, radio script and controls. The public demo and company showcases share their page templates. Named demo sections in those templates select the appropriate controls for each edition. Workspace-specific sources live under `studio/account`, `studio/bay`, `studio/home`, `studio/mold`, `studio/stitch`, and `studio/suite`. The Stitch engine entry declares the initialization order of its feature files. New Project renders its form directly from its template.

## Shared module boundaries

`studio/document.html` controls when each public browser API becomes available. Both the hosted editor and the offline preview assemble standalone modules through `{{FV:module:path}}`. A module exports its implementation through `module.exports`. The build wraps it in a private scope inside the HTML.

- `studio/core/display-units.js` handles measurement conversion. `unit-controls.js` owns the display preference and translates fields between the displayed value and the millimetres read by fabrication tools.
- `studio/mold/finish-settings.js` maps a finish, layer spacing and texture to shader parameters. The renderer in `material-surface.js` owns the WebGL binding and per-material cache.
- `studio/suite/workspace-adapters.js` supplies editor services to `register-workspaces.js`. Services that can appear after startup are read when a command runs. The adapters preserve each workspace’s save, undo and export behavior.
- `studio/stitch/formats/` contains the independent machine-file writers. Byte regression fixtures use a fixed date for the JEF header and cover color changes, long movements and cuts.

For these modules, use two-space indentation and descriptive names for physical quantities. Keep measurement units and coordinate conventions beside conversions. For optional browser storage, document the fallback where access can fail.

## Comparing two releases

Build both frontend directories. With Node.js, Playwright and Chromium available in the test environment, run the comparison from the edited checkout:

```sh
node tests/compare_releases.cjs /path/to/original/frontend
```

Set `CHROME_BIN` to use an installed Chrome executable. The comparison opens the two local builds, checks the browser’s cascade for the edited stylesheets and compares screenshots, material settings and wrap placement. It also opens each standalone editor with network access disabled.

## Hosting and offline use

Render runs `python3 build_fervor.py` for the company site and Studio. Serve a local preview with `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/app`. Production account and Drive features also require the configured account service.

The private handoff build is a single file at `dist/offline/FERVOR_Studio.html`. Send that file when an offline request is approved. Only `dist/app` is published to the Studio host.

In Art mode, the home wallpaper keeps the theme color until a museum painting loads. The gallery, slideshow controls, and radio load on first use. Studio fetches their scripts and styles from content-addressed files under `features/`. The offline build embeds the same sources. Studio's feature launchers are in `studio/home/optional-features.js`. The company pages load their optional modules through `company/optional-controls.js`. Run `node tests/optional_features.cjs` with Playwright and Chromium to exercise both editors with optional requests blocked, and to check the online and offline controls.

The offline request page opens an email to Kevin for manual review. The legacy ZIP contains only a link to that page. The hosted editor is public browser code. Reviewing offline requests controls distribution of the official package.

GitHub checks all three builds and the release tests on pushes and pull requests. A frontend source backup contains the code and public assets. Restoring the cloud service, its configuration, account records, or a user's projects requires the appropriate separate backup or Drive account.

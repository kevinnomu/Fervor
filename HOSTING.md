# Build and restore FERVOR

A clean checkout and Python 3.10 or newer can build the frontend without network access or additional packages. From the repository root, run

```sh
python3 build_fervor.py
python3 demo/build.py
python3 -m unittest discover -s tests -v
```

With Node.js installed, run `python3 tests/check_scripts.py` to parse the executable inline JavaScript in every release page. GitHub also runs this check.

| Product | Editable source | Publish directory |
| --- | --- | --- |
| Studio at app.usefervor.com | `studio/document.html`, its named scripts, styles and assets, and the shared files in `studio/shared-inputs.json` | `dist/app` |
| Company at usefervor.com | `landing.html`, article templates, and `company/` | `dist/landing` |
| Public demo | `demo/`, `shared/wrapped-geometry.js`, and the Mold and Gallop showcase templates | `dist/demo` |

## Making a change

Open the named source file for the feature. The Studio document sets the execution order and embeds each module with `{{FV:file:path}}`. Binary assets use `{{FV:base64:path}}`. Paths start at the repository root. Studio checks every source file under its directory and the shared inputs listed in its inventory. Missing, duplicate, circular, and unused module includes fail the build. The release check also validates the mapping between the editor and its standalone preview.

The company pages use one header, stylesheet, radio script and controls. The public demo and company showcases share their page templates. Named demo sections in those templates select the appropriate controls for each edition. Workspace-specific sources live under `studio/account`, `studio/bay`, `studio/home`, `studio/mold`, `studio/stitch`, and `studio/suite`. The Stitch engine entry declares the initialization order of its feature files. New Project renders its form directly from its template.

## Hosting and offline use

Render runs `python3 build_fervor.py` for the company site and Studio. Serve a local preview with `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/app`. Production account and Drive features also require the configured account service.

Studio still ships as a single HTML file so a downloaded copy can run on its own. The hosted document has the entrance guard expected by the account service. The offline page sends the password to that service, which packages the current hosted document for download after access is granted. The ZIP in each public build contains only download directions.

GitHub checks all three builds and the release tests on pushes and pull requests. A frontend source backup contains the code and public assets. Restoring the cloud service, its configuration, account records, or a user's projects requires the appropriate separate backup or Drive account.

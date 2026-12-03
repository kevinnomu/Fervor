# FERVOR Studio · standalone edition

Bay, Stitch, Mold and the built-in Prompt navigation guide run in the browser. This release runs without a ChatGPT subscription, API key, application server or database.

## Run the ready-made site

Extract FERVOR_Hosting.zip. Upload its three files together to a static web host. The host should serve index.html at the site root. Open /devlog.html for the development log and /welcome.html for the optional introduction. Use HTTPS on your public domain.

To preview locally, run the following from the extracted hosting folder and open http://localhost:8000 in your browser.

    python3 -m http.server 8000 --bind 127.0.0.1

For offline use, keep a copy of index.html on your device and open it in desktop Chrome. A first visit to the hosted URL requires network access. Optional museum artwork and radio streams use external providers and depend on connectivity.

## Build from source

Extract FERVOR_Source.zip. From the FERVOR folder, run the following command with Python 3.10 or newer. All inputs are included.

    python3 build_fervor.py

The Studio website is in dist/app. To preview that build directly, run:

    python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/app

## Publish on Render

Use a Static Site connected to the repository containing this folder's files. Set the root directory to the folder containing build_fervor.py (leave blank if the files are at repository root). Set the build command to python3 build_fervor.py and the publish directory to dist/app. Deploy and open the app at its existing custom domain. Publishing on the same domain preserves access to projects already stored there by that browser. The independent hosting edition ignores FERVOR_CHAT_ORIGIN.

If you also operate the separate marketing site, publish dist/landing there. Its launch button points to https://app.usefervor.com and its download link serves a local copy of Studio. Edit landing.html before building to change that destination.

## Where the code lives

- FERVOR_9_1_12_MVP.html is the pinned base release. It contains its browser libraries, fonts, and embedded assets.
- upstream/source contains the original modular frontend, vendor code, and bundled notices. upstream/fabrication-acceptance contains the supplied fabrication checks. These directories document the baseline. The standalone builder starts from the pinned release.
- The Python, JavaScript, CSS and JSON files at the root apply the newer Studio changes. Edit those files and rebuild to change the shipped app.
- devlog.json supplies the in-app guide and the standalone devlog.html. landing.html supplies the optional public introduction.

## Projects and backups

Bay keeps projects on the current device, browser profile and website address. Guest work is temporary. Download an editable .fer when you want to move between devices or keep an independent copy. In Mold, Output → Create project opens the model and offers separate checkboxes for Bay and computer copies. You can select either, both or neither.

# Hosting FERVOR

| Address | Render service | Publish directory |
| --- | --- | --- |
| app.usefervor.com | usefervor-studio | dist/app |
| usefervor.com | usefervor-landing | dist/landing |

Both services build from the main branch of kevinnomu/Fervor with `python3 build_fervor.py`. The app opens the Studio loading screen and local workspace. The company site introduces FERVOR and links to Studio.

## Ship a Studio release

1. Build the current editable Studio source with `python3 build_fervor.py`. Run the source checkout’s welcome and workspace regression checks.
2. Copy its `dist/app/FERVOR_Studio_Offline.zip` to the root of this repository. Copy the matching `devlog.json`. The ZIP contains one file, FERVOR_Studio.html, with the fonts, assets and editor embedded.
3. Run the public build with Python 3.10 or later. It reads the packaged editor directly into `dist/app/index.html` and copies the same download to both publish directories. Preview with `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/app`.
4. Commit the release and its documentation together. On the usefervor-studio service, deploy that commit. Open the app address in a fresh browser profile, watch the welcome sequence and enter the workspace. Compare the SHA-256 of the served HTML with the HTML inside the download.

The root FERVOR_9_1_12_MVP.html and its patch scripts document an earlier build. The current editor comes from FERVOR_Studio_Offline.zip. The company homepage and articles come from landing.html, art.html, radio.html, stitch.html, mold.html and guide.html. Publish mold-demo.html for the interactive Mold showcase. Publish museum-slideshow.js, seurat-grande-jatte.jpg and wheat-field-cypresses.jpg alongside the company HTML for the Art theme. The slideshow and Studio are built from the same artwork repository. It includes all five discovery sources and keeps bundled paintings available while remote images load. The app also offers the company introduction at welcome.html and the Studio release log at devlog.html.

## Projects and backups

Bay keeps projects on the current device, browser profile and website address. Guest work is temporary. Download an editable .fer to move a project between installations or keep an independent backup. Public release files contain the application. A maker’s Bay projects stay in their browser unless they export or share them.

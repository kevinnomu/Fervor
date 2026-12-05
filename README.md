# FERVOR

FERVOR is a local-first creative fabrication studio by Kevin Nomu. It brings two maker workflows into one browser workspace. An embroidery designer can turn a drawing into a needle path and a machine file. An object designer can shape a vessel, explore a finish, and prepare geometry and specifications for a manufacturer.

[Open FERVOR Studio](https://app.usefervor.com) · [Download the offline edition](https://app.usefervor.com/offline.html) · [Studio guide](https://app.usefervor.com/guide.html)

Open the app and choose **Enter workspace**. For offline use, unzip the download and open FERVOR_Studio.html in desktop Chrome. The download contains the same editor served at the app address.

## Inside the studio

| Workspace | What you can do |
| --- | --- |
| **Bay** | Reopen editable projects and keep artwork and production exports together in a browser-local library. |
| **Stitch** | Trace artwork, size it in millimeters, inspect stitch order and jumps, preview the stitching, and export JEF, PES, DST or EXP. |
| **Mold** | Start with a shape, refine the form, inspect layers, and preview how the selected material could be fabricated. Export geometry and specifications for supplier review. |

## Try a complete workflow

1. Create a **Stitch** project and choose **Try the sample** to load the Gallop artwork.
2. Choose **Set cap artwork to 90 mm**. Inspect the resulting stitch count and the fit warning for your selected hoop.
3. Choose **Save**, reload, and select **Open Last Project** to continue editing.
4. Choose **Export → Download JEF** to generate the machine file.

In a local Chrome check of 9.1.12, Gallop retained its 90 mm width setting and 3,932 stitches after reload. The JEF export reported a stitched extent of 87.9 × 68.0 mm. Actual fit and stitch quality still require a stitched sample on the intended machine and fabric.

![Earlier Gallop walkthrough showing artwork, stitch planning, and the sewn sample](gallop-workflow.gif)

In **Mold**, try a vessel, change the material in the right sidebar, then choose **Simulate** beside **Layers** to inspect the illustrated process. A supplier must confirm dimensions, tolerances, and material suitability before production.

## Files and storage

The browser stores projects in the current profile and origin. Download an editable project backup before switching browsers, moving between the offline file and the hosted app, or clearing site data. The built-in Prompt works offline. Online design chat requires a connected service on a supported origin.

The editable Studio source is in `studio/`. The company pages share their header, design, and radio controls through `company/`. Run `python3 build_fervor.py` to produce `dist/app` and `dist/landing`. Each directory is a separate publish root.

The machine-file encoders live in `studio/stitch/formats/`. Each can be loaded in Node without opening the editor. Studio and the offline edition use the same encoders. To check them, build both sites and the demo, install `tests/requirements.txt` in a Python virtual environment, and run `python -m unittest discover -s tests -v`. The tests decode the release output and compare it with independently generated embroidery files in `tests/fixtures/stitch/`.

[Hosting and release instructions](HOSTING.md) · [Development log](https://app.usefervor.com/devlog.html) · [Kevin Nomu](https://kevinnomu.com)

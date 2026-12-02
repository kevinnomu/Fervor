# FERVOR

FERVOR is a local-first creative fabrication studio by Kevin Nomu. It brings two maker workflows into one browser workspace. An embroidery designer can turn a drawing into a needle path and a machine file. An object designer can shape a vessel, explore a finish, and prepare geometry and specifications for a manufacturer.

**Try the 9.1.12 browser beta.** [Download the standalone app](https://github.com/kevinnomu/Fervor/raw/refs/heads/main/FERVOR_9_1_12_MVP.html), open the downloaded HTML in desktop Chrome, and choose **Create new**. Local editing works without an account or API key.

## Inside the studio

| Workspace | What you can do |
| --- | --- |
| **Bay** | Reopen editable projects and keep artwork and production exports together in a browser-local library. |
| **Stitch** | Trace artwork, size it in millimeters, inspect stitch order and jumps, preview the sew-out, and export a Janome JEF. |
| **Mold** | Start with a shape, refine the form, inspect layers, and preview how the selected material could be fabricated. Export geometry and specifications for supplier review. |

## Try a complete workflow

1. Create a **Stitch** project and choose **Try the sample** to load the Gallop artwork.
2. Choose **Set cap artwork to 90 mm**. Inspect the resulting stitch count and the fit warning for your selected hoop.
3. Choose **Save**, reload, and select **Open Last Project** to continue editing.
4. Choose **Export → Download JEF** to generate the machine file.

In a local Chrome check of 9.1.12, Gallop retained its 90 mm width setting and 3,932 stitches after reload. The JEF export reported a stitched extent of 87.9 × 68.0 mm. Actual fit and stitch quality still require a sew-out on the intended machine and fabric.

![Earlier Gallop walkthrough showing artwork, stitch planning, and the sewn sample](gallop-workflow.gif)

In **Mold**, try a vessel, change the material in the right sidebar, then choose **Simulate** beside **Layers** to inspect the illustrated process. A supplier must confirm dimensions, tolerances, and material suitability before production.

## Files and storage

The browser stores projects in the current profile and origin. Download an editable project backup before switching browsers, moving between the offline file and the hosted app, or clearing site data. Live AI and hosted Light sharing are disabled in this distribution.

The repository includes the standalone browser app, the landing page, and the static-site build script. Run `python3 build_fervor.py` to produce `dist/app` and `dist/landing`. Each directory is a separate publish root.

[Kevin Nomu](https://kevinnomu.com)

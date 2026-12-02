# FERVOR

FERVOR is a local-first creative fabrication studio by Kevin Nomu. It brings embroidery and object design into one browser workspace. A textile maker can turn a drawing into a needle path and machine file. An object designer can shape a vessel, explore a finish, and prepare geometry and specifications for a manufacturer.

## Inside the studio

| Workspace | What you can do |
| --- | --- |
| **Bay** | Reopen editable projects and keep artwork and production exports in a browser-local library. |
| **Stitch** | Trace artwork, size it in millimeters, inspect stitches and jumps, preview the sew-out, and export a Janome JEF. |
| **Mold** | Shape homeware and tableware, inspect layers, compare finishes, and preview the fabrication steps for a material. Export geometry and specifications for supplier review. |

## Try the 9.1.12 browser beta

[Download the standalone app](https://github.com/kevinnomu/Fervor/releases/download/v9.1.12/FERVOR_9_1_12_MVP.html) and open the downloaded HTML in desktop Chrome. Local editing works without an account or API key.

1. Choose **Create new → Stitch**, then **Try the sample** to load the Gallop artwork.
2. Choose **Set cap artwork to 90 mm**. Inspect the stitch count, stitched dimensions, and hoop-fit warning.
3. Choose **Save**, reload, and select **Open Last Project** to resume editing.
4. Choose **Export → Download JEF** to generate a machine file.

In a local Chrome check of 9.1.12, the saved project retained its 90 mm width setting and 3,932 stitches after reload. The JEF export reported a stitched extent of 87.9 × 68.0 mm. Actual fit and stitch quality require a sew-out on the intended machine and fabric.

![Earlier Gallop walkthrough showing artwork, stitch planning, and a sewn sample](gallop-workflow.gif)

For a different workflow, start a **Mold** project with a vessel. Change its material in the right sidebar, then choose **Simulate** beside **Layers** to explore the illustrated process. A supplier must confirm material suitability, dimensions, and tolerances before production.

## Files and storage

Projects live in the current browser profile and origin. Download an editable project backup before changing browsers, moving from the offline file to a hosted copy, or clearing site data. Live AI and hosted Light sharing are disabled in this distribution.

[Kevin Nomu](https://kevinnomu.com)

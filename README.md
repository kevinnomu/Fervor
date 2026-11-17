# FERVOR

**Turn a drawing into something you can sew.**

FERVOR is a local-first vector and embroidery studio by Kevin Nomu. Trace artwork into editable paths, set the dimensions in millimeters, preview what the needle will do, and export a Janome JEF.

[Download for Mac](https://github.com/kevinnomu/Fervor/releases/download/v5.46/FERVOR_5_46_Mac.zip) · [Download the demo JEF](https://github.com/kevinnomu/Fervor/releases/download/v5.46/Gallop-90mm.jef)

![45-second Gallop walkthrough showing the original horse-and-rider silhouette, its traced contours, the decoded needle paths building up, and an earlier physical sew-out.](gallop-workflow.gif)

The walkthrough uses the actual vector contours and needle coordinates decoded from the downloadable JEF. The final frame is an earlier Gallop test on fabric. [View the still stitch plan](gallop-stitch-plan.png) or [see the embroidered piece](gallop-sewout.png).

## From artwork to embroidery

1. Open **Vector** and choose **Try the sample** to load Gallop, or open your own image. Trace and expand it to edit the paths.
2. Choose **Send to Stitch Lab**, set the design size, and adjust the stitch recipe.
3. Play the sew-out to check stitch order, needle travel, and hoop fit. Export a **JEF** for the machine.

![The Gallop design in Stitch Lab, with thread texture previewed over fabric and the artwork controls visible.](stitch-lab.jpg)

## How it works

- **Raster to geometry.** The browser segments the image, simplifies edges, and retains internal holes as editable contours.
- **Geometry to stitch plan.** Stitch Lab works in millimeters and turns contours into ordered needle paths. Fill, satin, and outline recipes determine how those paths run. The preview uses the ordered plan that feeds export.
- **JEF readback.** The exporter checks that its output decodes to the expected stitch and command counts. The included Gallop JEF decodes to **89.9 × 69.2 mm** and **2,242 stitches**. I also tested earlier Gallop designs on my Janome Memory Craft 500E.

Core tracing, planning, and JEF export run locally in the browser. The JavaScript app builds into a single HTML file. The Mac launcher starts a small Python service for integrations that need it.

## Run on Mac

1. Download and unzip the Mac package.
2. Open `FERVOR_5_46.html` in your browser for the standalone editor, or open `Open_FERVOR.command` with Python 3 available for the local service.
3. Select **Enter Workspace**, then **Open Vector** or **Open Stitch Lab**.

**Kevin Nomu** · [kevinnomu.com](https://kevinnomu.com)

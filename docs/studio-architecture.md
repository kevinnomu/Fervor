# Studio architecture

The hosted editor and the single-file offline edition are built from the same editable sources. Studio is a browser application. Opening and saving a local project works without signing in or reaching a server.

## Where changes belong

| Owner | Entry point | Responsibility |
| --- | --- | --- |
| Suite | `studio/suite/file-router.js` and `file-routes.js` | Classify a file selection before changing the active editor. A model and its companion files travel together. FER files go to the document reader. |
| Workspace commands | `studio/suite/workspace-adapters.js` and `register-workspaces.js` | Register save, undo, redo and export commands with each workspace. Resolve editor services when commands run. The active editor owns its working state and undo history. |
| Stitch | `studio/stitch/formats/` | Encode the machine files. The workspace supplies its stitch plan. The writers own coordinate conventions, movement limits and headers. |
| Mold | `studio/mold/finish-settings.js`, `material-surface.js` and `shared/wrapped-geometry.js` | Finish settings feed the preview shader. Wrapped geometry is shared with the demo. Changes to a rendered finish and changes to fabrication geometry are reviewed and tested separately. |
| FER | `studio/modules/fer-document.js` | Encode and decode portable documents using the authored-object validator and archive service. The codec owns the container contract. |
| Bay | `studio/bay/portable-project-store.js` | Validate portable files, persist them in IndexedDB and retrieve verified recovery copies. Database, transaction, request and decode functions are supplied by the project-files integration. |
| Home | `studio/home/optional-features.js`, `opening-wallpaper.js` and `art-dock.js` | Mount controls in Art mode, discover wallpaper and forward gestures to gallery commands. A failed discovery leaves the selected background color visible. |
| Shared loading | `studio/core/feature-loader.js` | Fetch feature resources and prerequisites concurrently, then install each feature in declared order. Concurrent callers share a promise. A failed resource read can be retried. |

## Persistence across revisions

Bay serializes writes for each project ID. The document must decode and match its project ID and workspace before it enters storage. The write transaction checks whether another window has saved since the prior read. A successful replacement retains one verified revision. A damaged current file cannot displace that recovery copy. The caller receives save failures and chooses whether to retry or reopen. These rules apply to portable saves. Each editor still owns its live editing state.

## Loading and compatibility

The build expands `{{FV:module:path}}` into a private module scope and `{{FV:file:path}}` into the enclosing source. The document still controls startup order for legacy integrations. Introduce independently testable services behind the existing browser entry points when changing those integrations.

The hosted build combines the four museum catalogue scripts in declared order into one content-addressed resource. The gallery declares the catalogue and the home dock as prerequisites. The radio loads independently. The offline edition reads embedded sources through the same loader. Discovering new museum images requires a working source connection.

## Checking a change

Run the builds and unit tests in [HOSTING.md](../HOSTING.md). The service tests exercise file classification, failed loads, concurrent saves and recovery. The release comparison opens the previous and candidate editions in Chromium, checks editor screenshots and exercises project interchange. The optional-feature browser tests exercise the Art dock, museum failure and offline startup. Use the existing geometry and machine-file fixtures for changes to fabrication code. Physical validation requires a sample produced on the intended machine.

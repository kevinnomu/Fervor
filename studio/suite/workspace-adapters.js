// Capture the editors at registration. File, account and navigation services
// are resolved when a command runs, including in the standalone document.
{{FV:module:studio/suite/register-workspaces.js}}({
  app: window.FervorApp,
  workspace: window.FervorWorkspace,
  vector: window.FervorVector,
  fabrication: window.FervorFabrication,
  moldStudio: window.FervorMoldStudio,
  get docs() { return window.FervorDocs; },
  get projectDocument() { return window.FervorDocument; },
  get screen() { return window.FervorScreen; },
  get exports() { return window.FervorExport; },
  get suite() { return window.FervorSuite; },
  get hub() { return window.FervorHub; },
  get bay() { return window.FervorBay; },
  get files() { return window.FervorFiles; },
  get builder() { return window.FervorMold; },
  toggleStitchInspector() {
    return window.FervorStitchInspector(document.getElementById('stitch-lab').classList.contains('sl-inspector-closed'));
  },
  isOfflineFile() { return location.protocol === 'file:'; }
});

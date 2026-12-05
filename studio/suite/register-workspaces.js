'use strict';

module.exports = function registerWorkspaceAdapters(services) {
  const { app, workspace, vector, fabrication, moldStudio } = services;
  function downloadFabricationProject(kind, project) {
    const archive = { format: 'FERVOR fabrication', version: 8, workspace: kind, project };
    services.files.download(
      new Blob([JSON.stringify(archive)], { type: 'application/json' }),
      project.name + '.fervor.json'
    );
    return true;
  }
  const flushStitch = () => services.docs.flush('stitch'),
    flushPrint = () => services.docs.flush('screen');
  const stitch = {
    undo: () => workspace.undoEdit(false),
    redo: () => workspace.undoEdit(true),
    id: () => services.docs.currentFileId('stitch'),
    flush: flushStitch,
    save: (as) => services.projectDocument.save(as),
    export: (trigger) =>
      services.screen.active
        ? services.screen.exportPacket()
        : services.exports.open('stitch', trigger),
    inspector: () => services.toggleStitchInspector(),
    rename: () => services.docs.rename(),
    async create(name) {
      await services.suite.open('stitch');
      await services.docs.newDocument();
      workspace.renameCurrent(name);
      services.docs.afterOpen();
      await workspace.saveCurrent();
    }
  };
  app.register('stitch', stitch);
  app.register('screen', {
    ...stitch,
    id: () => services.docs.currentFileId('screen'),
    flush: flushPrint,
    inspector: () => services.screen.toggleInspector(),
    async create(name) {
      await services.suite.open('screen');
      await services.docs.newDocument();
      services.screen.restore(null);
      services.screen.enter();
      workspace.renameCurrent(name);
      services.docs.afterOpen();
      await workspace.saveCurrent();
    }
  });
  app.register('vector', {
    id: () => vector.currentFileId(),
    flush: () => (vector.hasContent() ? vector.saveCurrent() : Promise.resolve()),
    save: (as) => services.projectDocument.save(as),
    export: (trigger) => services.exports.open('vector', trigger),
    inspector: () => vector.toggleInspector(),
    rename: () => vector.rename(),
    undo: () => vector.undo(),
    redo: () => vector.redo(),
    async create(name) {
      await services.suite.open('vector');
      await vector.createTab();
      await vector.renameTo(name);
      await vector.saveCurrent();
    }
  });
  app.register('bay', {
    id: () => services.hub.currentId(),
    flush: () => services.hub.flush(),
    save: () => services.hub.saveActive(),
    export: () => services.hub.backup(),
    inspector: () => services.bay.toggleInspector()
  });
  for (const kind of ['pattern', 'laser'])
    app.register(kind, {
      preflight() {
        if (services.isOfflineFile())
          throw Error(
            'Open the desktop app or start the included browser launcher to use saved Pattern and Laser projects.'
          );
      },
      id: () => (fabrication.kind === kind ? fabrication.snapshot()?.id : null),
      flush: () => (fabrication.kind === kind ? fabrication.flush() : Promise.resolve()),
      save: async () => {
        await fabrication.save();
        const p = fabrication.snapshot();
        return downloadFabricationProject(kind, p);
      },
      export: () => fabrication.exportPacket(),
      rename: () => fabrication.rename(),
      undo: () => fabrication.undo(),
      redo: () => fabrication.redo(),
      async create(name) {
        await services.suite.open(kind);
        await fabrication.newProject(name);
      }
    });
  app.register('mold', {
    id: () => moldStudio.currentId(),
    flush: async () => {
      await moldStudio.flush();
      try {
        services.builder.flushDraft?.();
      } catch (e) {
        workspace.notify(e.message, true);
      }
    },
    save: async () => {
      await moldStudio.flush();
      const p = await moldStudio.archiveSnapshot();
      return downloadFabricationProject('mold', p);
    },
    export: (trigger) => services.exports.open('mold', trigger),
    rename: () =>
      moldStudio.currentId() === 'builder' ? services.builder.rename() : moldStudio.rename(),
    undo: () =>
      moldStudio.currentId() === 'builder' ? services.builder.undoEdit(false) : moldStudio.undo(),
    redo: () =>
      moldStudio.currentId() === 'builder' ? services.builder.undoEdit(true) : moldStudio.redo(),
    inspector: () => moldStudio.toggleInspector(),
    async create(name) {
      await services.suite.open('mold');
      await services.builder.startNewProject(name);
    }
  });
};

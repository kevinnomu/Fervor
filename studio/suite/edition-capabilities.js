// Standalone previews can be downloaded in this edition. The editor also reads
// these capabilities when it is embedded in installations with hosted sharing.
window.FervorWebServices = Object.freeze({
  hosted: false,
  headers: () => ({}),
  configure: async () => false,
  async publish() {
    throw Error('Publishing canceled.');
  }
});

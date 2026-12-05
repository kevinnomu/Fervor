// Fetch siblings concurrently. Install each feature once, in source order and
// only after every dependency and payload is ready.
module.exports = function createFeatureLoader({dependencies, blocksFor, read, install, ready}) {
  const pending = new Map();
  function load(feature) {
    if (pending.has(feature)) return pending.get(feature);
    const blocks = blocksFor(feature);
    const prerequisites = Promise.all((dependencies[feature] || []).map(load));
    const payloads = Promise.all(blocks.map(block => read(block, feature)));
    const task = Promise.all([prerequisites, payloads]).then(([, sources]) => {
      blocks.forEach((block, index) => install(block, sources[index]));
      ready(feature);
    }).catch(error => {
      pending.delete(feature);
      throw error;
    });
    pending.set(feature, task);
    return task;
  }
  return load;
};

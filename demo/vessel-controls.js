// Runs inside the public Shape Builder, using the same mesh and controls as the editor.
const picker = document.createElement('label');
picker.className = 'preset-picker project-label';
picker.textContent = 'Starting shape';
const selectForm = document.createElement('select');
picker.append(selectForm);
const presets = [
  ['Cup', 0, 'vertical', 'bands'],
  ['Vase', 1, 'none', 'flutes'],
  ['Bowl', 2, 'none', 'none'],
  ['Tumbler', 3, 'none', 'spiral']
];
for (const [name] of presets) selectForm.add(new Option(name, name));
const inspector = document.querySelector('aside');
inspector.prepend(picker);
inspector.insertAdjacentHTML('beforeend', '<section class="workspace-spec"><h2>Vessel dimensions</h2><dl><div><dt>Height</dt><dd id="spec-height"></dd></div><div><dt>Rim diameter</dt><dd id="spec-rim"></dd></div><div><dt>Wall thickness</dt><dd id="spec-wall"></dd></div></dl></section>');
function updateVesselSpecs() {
  by('spec-height').textContent = state.height + ' mm';
  by('spec-rim').textContent = +(2 * state.profile.at(-1)).toFixed(1) + ' mm';
  by('spec-wall').textContent = state.wall + ' mm';
}
function startForm() {
  stop();
  const [, formIndex, handle, pattern] = presets[selectForm.selectedIndex];
  state.height = forms[formIndex].height;
  state.profile = [...forms[formIndex].profile];
  state.profileZ = MoldMesh.profileKnots(state.profile);
  state.handleStyle = handle;
  state.pattern = pattern;
  by('rib-pattern').value = pattern;
  by('pitch').disabled = by('relief').disabled = pattern === 'none';
  fit();
  rebuild();
  openTool(document.querySelector('[data-tool=shape]'), false);
}
selectForm.onchange = startForm;
state.material = 'clay';

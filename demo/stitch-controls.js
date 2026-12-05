const inspector = document.querySelector('.panel');
const projectName = document.createElement('span');
projectName.className = 'project-label';
projectName.textContent = 'Gallop';
inspector.prepend(projectName);
const properties = document.createElement('details');
properties.className = 'design-properties';
properties.open = true;
properties.innerHTML = '<summary>Design settings</summary>';
inspector.querySelector('.acts').before(properties);
properties.append($('styles'), $('edit'));
inspector.insertAdjacentHTML('beforeend', '<section class="workspace-spec"><h2>Stitch plan</h2><dl><div><dt>Stitches</dt><dd id="plan-count"></dd></div><div><dt>Design size</dt><dd id="plan-size"></dd></div><div><dt>Hoop</dt><dd>140 × 200 mm</dd></div></dl></section>');
function updatePlanSpecs() {
  $('plan-count').textContent = plan.stats.stitches.toLocaleString();
  $('plan-size').textContent = plan.parsed.width + ' × ' + plan.parsed.height + ' mm';
}
properties.addEventListener('focusin', () => {
  playing = tour = false;
  labels();
  schedule();
});

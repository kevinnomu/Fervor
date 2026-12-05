const main = stage.parentElement;
const rail = main.querySelector('nav');
const controls = by('controls');
const workflow = ['shape', 'materials', 'surface', 'handles', 'brief'];
const toolButtons = new Map(workflow.map(id => [id, rail.querySelector('[data-tool="' + id + '"]')]));
const popup = by('tool-popup');
const menu = by('toolbar-menu');
const lightPanel = by('light-options');
const panelNames = {rail: 'Tools', inspector: 'Inspector'};
const panels = {rail, inspector};
const storageKey = 'fervor.shapeBuilder.layout.v1';
let layout = {};
try { layout = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
if (!Array.isArray(layout.order) || workflow.some(id => !layout.order.includes(id)) || layout.order.length !== workflow.length) {
  layout.order = [...workflow];
}
const saveLayout = () => { try { localStorage.setItem(storageKey, JSON.stringify(layout)); } catch {} };
let menuOwner = 'rail';
let anchor = null;
let popupAnchor = null;
const triggers = {};
const viewActions = by('view-actions');
stage.append(viewActions);
viewActions.prepend(rail.querySelector('[data-tool="orbit"]'), by('fit'));
by('fit').onclick = () => { stop(); fit(); };
const orbit = viewActions.querySelector('[data-tool]');
orbit.onclick = () => openTool(orbit);
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown']) viewActions.addEventListener(type, e => e.stopPropagation());
rail.querySelector('[data-tool="walls"]').remove();
const walls = controls.querySelector('[data-settings="walls"]');
walls.removeAttribute('data-settings');
walls.hidden = false;
const wallDetails = document.createElement('details');
wallDetails.innerHTML = '<summary>Walls and base</summary>';
wallDetails.append(walls);
controls.querySelector('[data-settings="shape"]').append(wallDetails);
tools.shape[0] = 'Shape';
tools.surface[1] = 'Set the surface pattern or emboss a logo or lettering onto the vessel.';
rail.setAttribute('aria-label', 'Shape Builder tools');
inspector.setAttribute('aria-label', 'Inspector');
inspector.id = 'builder-inspector';
by('toggle-inspector').setAttribute('aria-controls', inspector.id);

function positionPanel(panel, x, y) {
  const rect = panel.getBoundingClientRect();
  panel.style.left = Math.round(clamp(x, 4, Math.max(4, innerWidth - rect.width - 4))) + 'px';
  panel.style.top = Math.round(clamp(y, 4, Math.max(4, innerHeight - rect.height - 4))) + 'px';
}
function placeNear(panel, button) {
  const a = button.getBoundingClientRect(), b = panel.getBoundingClientRect();
  const x = a.right + b.width + 8 <= innerWidth ? a.right + 5 : a.left - b.width - 5;
  positionPanel(panel, x, a.top);
}
function closeSettings() {
  if (controls.parentElement === popup) inspector.insertBefore(controls, inspector.querySelector('.workspace-spec'));
  popup.hidden = true;
  popupAnchor = null;
}
function closeMenu() {
  menu.hidden = true;
  anchor?.setAttribute('aria-expanded', 'false');
}
function closeLight() {
  lightPanel.hidden = true;
  by('light-button').setAttribute('aria-expanded', 'false');
}
function setCollapsed(value) {
  layout.collapsed = value;
  main.classList.toggle('inspector-closed', value);
  inspector.hidden = value;
  const toggle = by('toggle-inspector');
  toggle.textContent = value ? 'Show inspector' : 'Hide inspector';
  toggle.setAttribute('aria-expanded', String(!value));
  saveLayout();
}
function openTool(button, interactive = true) {
  closeSettings(); closeMenu(); closeLight();
  choose(button.dataset.tool);
  if (!interactive) return;
  if (layout.popups || layout.collapsed) {
    by('popup-name').textContent = tools[button.dataset.tool][0];
    popup.append(controls);
    popup.hidden = false;
    popupAnchor = button;
    placeNear(popup, button);
  }
}
by('close-popup').onclick = () => { const button = popupAnchor; closeSettings(); button?.focus(); };
by('toggle-inspector').onclick = () => { closeSettings(); closeMenu(); setCollapsed(!layout.collapsed); };

function orderTools(selected) {
  const list = by('order-item');
  list.replaceChildren();
  for (const id of layout.order) {
    const button = toolButtons.get(id);
    rail.append(button);
    list.add(new Option(button.textContent.trim(), id));
  }
  list.value = layout.order.includes(selected) ? selected : layout.order[0];
  updateMoveButtons();
}
function updateMoveButtons() {
  const i = layout.order.indexOf(by('order-item').value);
  by('move-earlier').disabled = i <= 0;
  by('move-later').disabled = i === layout.order.length - 1;
}
by('order-item').onchange = updateMoveButtons;
function moveTool(step) {
  const id = by('order-item').value, i = layout.order.indexOf(id);
  if (i + step < 0 || i + step >= layout.order.length) return;
  layout.order.splice(i, 1); layout.order.splice(i + step, 0, id);
  orderTools(id); saveLayout();
}
by('move-earlier').onclick = () => moveTool(-1);
by('move-later').onclick = () => moveTool(1);

function applyDock(name) {
  const p = panels[name], point = layout[name];
  const floating = point && Number.isFinite(point.x) && Number.isFinite(point.y);
  p.classList.toggle('floating', !!floating);
  main.classList.toggle(name + '-floating', !!floating);
  if (floating) positionPanel(p, point.x, point.y);
  else { p.style.left = ''; p.style.top = ''; }
}
function toggleFloat(name) {
  const p = panels[name], rect = p.getBoundingClientRect();
  if (p.classList.contains('floating')) delete layout[name];
  else layout[name] = {x: rect.left + (rect.left < innerWidth / 2 ? 16 : -16), y: rect.top + 12};
  applyDock(name); closeSettings(); closeMenu(); saveLayout();
  triggers[name].focus();
}
function showMenu(name) {
  const button = triggers[name], wasOpen = !menu.hidden && menuOwner === name;
  closeSettings(); closeLight(); closeMenu();
  if (wasOpen) return;
  menuOwner = name; anchor = button;
  by('menu-name').textContent = panelNames[name];
  by('detach-toolbar').textContent = (panels[name].classList.contains('floating') ? 'Dock ' : 'Detach ') + panelNames[name].toLowerCase();
  by('tools-options').hidden = name !== 'rail';
  by('popup-mode').checked = !!layout.popups;
  menu.hidden = false;
  button.setAttribute('aria-expanded','true'); placeNear(menu, button);
}
for (const [name, panel] of Object.entries(panels)) {
  const bar = document.createElement('div');
  bar.className = 'panel-grip';
  bar.innerHTML = '<span>' + panelNames[name] + '</span><button type="button" aria-expanded="false" aria-controls="toolbar-menu" aria-label="' + panelNames[name] + ' options">•••</button>';
  panel.prepend(bar);
  triggers[name] = bar.querySelector('button');
  triggers[name].onclick = () => showMenu(name);
  let dragging;
  bar.onpointerdown = e => {
    if (!panel.classList.contains('floating') || e.target.closest('button') || e.button !== 0) return;
    closeMenu(); closeSettings();
    const r = panel.getBoundingClientRect();
    dragging = [e.clientX-r.left, e.clientY-r.top];
    bar.setPointerCapture(e.pointerId);
  };
  bar.onpointermove = e => { if (dragging) positionPanel(panel, e.clientX-dragging[0], e.clientY-dragging[1]); };
  bar.onlostpointercapture = () => {
    if (!dragging) return;
    const r = panel.getBoundingClientRect(); layout[name] = {x:r.left, y:r.top}; dragging = null; saveLayout();
  };
  bar.tabIndex = 0; bar.setAttribute('aria-label', panelNames[name] + ' grip. When detached, use arrow keys to move.');
  bar.onkeydown = e => {
    if (e.target !== bar || !panel.classList.contains('floating')) return;
    const delta = {ArrowLeft:[-12,0], ArrowRight:[12,0], ArrowUp:[0,-12], ArrowDown:[0,12]}[e.key];
    if (!delta) return;
    e.preventDefault(); const r = panel.getBoundingClientRect();
    positionPanel(panel, r.left+delta[0], r.top+delta[1]);
    layout[name] = {x:parseFloat(panel.style.left), y:parseFloat(panel.style.top)}; saveLayout();
  };
}
rail.querySelector('strong').remove();
by('detach-toolbar').onclick = () => toggleFloat(menuOwner);
by('swap-sides').onclick = () => {
  layout.swapped = !layout.swapped; delete layout.rail; delete layout.inspector;
  main.classList.toggle('swapped', layout.swapped); applyDock('rail'); applyDock('inspector'); closeMenu(); saveLayout();
};
by('popup-mode').onchange = e => { layout.popups = e.target.checked; closeMenu(); saveLayout(); };
by('reset-layout').onclick = () => {
  layout = {order: [...workflow]}; closeMenu(); closeSettings(); main.classList.remove('swapped');
  orderTools(); applyDock('rail'); applyDock('inspector'); setCollapsed(false);
};
orderTools();
main.classList.toggle('swapped', !!layout.swapped);
setCollapsed(!!layout.collapsed);
applyDock('rail'); applyDock('inspector');
window.addEventListener('resize', () => {
  applyDock('rail'); applyDock('inspector');
  if (!menu.hidden) placeNear(menu, anchor);
  if (!popup.hidden) placeNear(popup, popupAnchor);
  if (!lightPanel.hidden) placeNear(lightPanel, by('light-button'));
});
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#toolbar-menu,.panel-grip')) closeMenu();
  if (!e.target.closest('#tool-popup,[data-tool]')) closeSettings();
  if (!e.target.closest('#light-options,#light-button')) closeLight();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const opener = !menu.hidden ? anchor : !popup.hidden ? popupAnchor : !lightPanel.hidden ? by('light-button') : null;
  closeMenu(); closeSettings(); closeLight(); opener?.focus();
});

state.light = MoldLook.light();
function syncLighting() {
  for (const key of ['azimuth', 'elevation', 'brightness']) {
    by('light-' + key).value = state.light[key];
    by('light-' + key + '-value').textContent = key === 'brightness' ? Math.round(state.light[key]*100) + '%' : state.light[key] + '°';
  }
  view.setLight(state.light);
}
for (const key of ['azimuth', 'elevation', 'brightness']) by('light-' + key).oninput = e => {
  state.light[key] = Number(e.target.value); syncLighting();
};
by('reset-light').onclick = () => { state.light = MoldLook.light(); syncLighting(); };
by('light-button').onclick = e => {
  const open = lightPanel.hidden; closeMenu(); closeSettings(); closeLight();
  if (open) { lightPanel.hidden = false; e.currentTarget.setAttribute('aria-expanded', 'true'); placeNear(lightPanel, e.currentTarget); }
};
syncLighting();

const emboss = by('emboss-controls');
controls.querySelector('[data-settings="surface"]').append(emboss);
state.marks = [];
let uploadedShape = null;
let uploadSequence = 0;
const feedback = by('mark-feedback');
function updateMarkKind() {
  const text = by('mark-kind').value === 'text';
  by('word-label').hidden = !text;
  by('logo-label').hidden = text;
  by('upload-label').hidden = text || by('mark-logo').value !== 'upload';
  feedback.textContent = '';
}
by('mark-kind').onchange = by('mark-logo').onchange = updateMarkKind;
by('mark-level').oninput = e => { by('mark-level-value').textContent = e.target.value + '%'; };
function describeMarks() {
  return state.marks.map(m => 'Emboss · ' + m.label + ' · ' + m.size + ' mm wide × ' + m.rise + ' mm raised · ' + ((m.y + 100)/2) + '% up vessel');
}
function refreshMarks() {
  const list = by('marks-list');
  list.replaceChildren();
  for (const mark of state.marks) {
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = mark.label;
    const remove = document.createElement('button');
    remove.type = 'button'; remove.textContent = 'Remove';
    remove.setAttribute('aria-label', 'Remove ' + mark.label);
    remove.onclick = () => {
      state.marks.splice(state.marks.indexOf(mark), 1); refreshMarks(); edit();
      feedback.textContent = mark.label + ' removed.';
    };
    row.append(name, remove); list.append(row);
  }
}
by('mark-file').onchange = async e => {
  const version = ++uploadSequence;
  const file = e.target.files[0]; uploadedShape = null;
  if (!file) return;
  let bitmap;
  try {
    if (!['image/png','image/jpeg'].includes(file.type)) throw Error('Choose a PNG or JPEG.');
    bitmap = await createImageBitmap(file);
    if (version !== uploadSequence) return;
    const factor = Math.min(1, 480 / Math.max(bitmap.width,bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(bitmap.width*factor));
    canvas.height = Math.max(1,Math.round(bitmap.height*factor));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const {data} = ctx.getImageData(0,0,canvas.width,canvas.height);
    const hasAlpha = data.some((v,i) => i%4 === 3 && v < 64);
    const pixels = Uint8Array.from({length:canvas.width*canvas.height}, (_,i) => {
      const j = i*4;
      return hasAlpha ? data[j+3] : 255-(.21*data[j]+.72*data[j+1]+.07*data[j+2]);
    });
    uploadedShape = MoldEmboss.mask(pixels,canvas.width,canvas.height);
    feedback.textContent = 'Logo ready to emboss.';
  } catch { if (version === uploadSequence) feedback.textContent = 'Choose a silhouette on transparency or a dark logo on white.'; }
  finally { bitmap?.close(); }
};
by('apply-mark').onclick = () => {
  try {
    const kind = by('mark-kind').value;
    const word = by('mark-word').value.trim(), variant = by('mark-logo').value;
    const sizeField = by('mark-size'), riseField = by('mark-rise');
    if (!sizeField.value || !sizeField.reportValidity() || !riseField.value || !riseField.reportValidity()) {
      feedback.textContent = 'Set a width from 6 to 52 mm and a raised height from 0.2 to 3 mm.'; return;
    }
    const size = sizeField.valueAsNumber, rise = riseField.valueAsNumber;
    const shape = kind === 'text' ? MoldEmboss.lettering(word,'sans') : variant === 'upload' ? uploadedShape : MoldEmboss.logo(variant);
    if (!shape) throw Error('Choose a logo image first.');
    const level = +by('mark-level').value;
    const height = size*shape.height/shape.width;
    if (height/2 > state.height*Math.min(level,100-level)/100) throw Error('Reduce the mark width or move it closer to the middle of the vessel.');
    const label = kind === 'text' ? word : variant === 'upload' ? by('mark-file').files[0].name : by('mark-logo').selectedOptions[0].textContent;
    state.marks.push({kind, label, word, shape, size, height, rise, angle:0, x:-readAngle()/1.8, y:2*level-100});
    refreshMarks(); edit();
    feedback.textContent = label + ' embossed. Orbit to inspect the relief.';
  } catch (error) { feedback.textContent = error.message; }
};

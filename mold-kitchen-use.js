// Kitchen-use guidance for the selected material in both Mold editors.
function showKitchenUse(panel, id, name, surface) {
  const glaze = surface?.glaze || '';
  const key = JSON.stringify([id, name, glaze]);
  let card = panel.querySelector('.md-kitchen-use');
  if (card?.dataset.selection === key) return;
  if (!card) {
    card = document.createElement('section');
    card.className = 'md-kitchen-use';
    panel.querySelector('.md-mat-current').after(card);
  }
  card.dataset.selection = key;
  const food = 'Only if rated for food contact';
  const microwave = 'Only if microwave-rated';
  const dishwasher = 'Only if dishwasher-rated';
  const avoid = 'Do not use';
  const hand = 'Hand wash';
  const fda = ['FDA food-contact guidance', 'https://www.fda.gov/food/packaging-food-contact-substances-fcs/determining-regulatory-status-components-food-contact-material'];
  const pottery = ['FDA pottery guidance', 'https://www.fda.gov/food/environmental-contaminants-food/questions-and-answers-lead-glazed-traditional-pottery'];
  const glass = ['Bullseye Glass food-use guidance', 'https://www.bullseyeglass.com/food-safety/'];
  const wood = ['Wood care guidance', 'https://www.johnboos.com/frequently-asked-questions'];
  let uses = [avoid, avoid, avoid], source = fda;
  let reason = 'This preview has no verified kitchen-use specification. Choose a making material and check the supplier’s instructions for the finished piece.';

  if (M.ceramicIds.has(id)) {
    uses = [food, microwave, dishwasher];
    source = pottery;
    reason = glaze === 'none'
      ? 'For unglazed ware, confirm that the fired body is suitable for food and can be cleaned. Follow the potter’s microwave and dishwasher ratings.'
      : 'Confirm the actual glaze, clay body and firing are suitable for food together. A glaze color or gloss level cannot establish that. Follow the potter’s appliance ratings.';
    if (id === 'ceramicResin') reason = 'These conditions apply only after complete debinding and firing. Keep the uncured or partly processed piece out of kitchen use.';
    reason += ' Keep metallic luster and trim out of the microwave.';
  } else if (M.glassIds.has(id)) {
    uses = [food, microwave, dishwasher];
    source = glass;
    reason = 'Confirm the finished food-contact surface with the glassmaker, including colors, frit and decoration. Use heat or dishwasher cycles only as directed for this piece. Keep metallic trim out of the microwave.';
  } else if (familyOf(id).id === 'metal') {
    uses = [food, avoid, dishwasher];
    reason = 'Confirm the exact alloy, lining and finish for the intended food and temperature. Keep this metal piece out of the microwave.';
    if (id === 'copper' || id === 'bronze') reason += ' Avoid acidic foods on exposed copper or copper alloy.';
    if (['silver','copper','bronze','gold','aluminum'].includes(id)) {
      uses[2] = 'Hand wash unless rated';
      reason += ' Detergent can damage some metal finishes.';
    }
  } else if (familyOf(id).id === 'solidWood') {
    uses = [food, avoid, hand];
    source = wood;
    reason = 'For a real wooden piece, verify the species, finish and any glue for food contact. Hand wash and dry promptly. The wood swatch specifies appearance only.';
  } else if (['resin','tough','flexResin','castResin'].includes(id)) {
    reason = id === 'castResin' ? 'This resin makes a sacrificial casting pattern. Assess the finished casting using its actual alloy and finish.'
      : 'Treat this hobby or engineering resin as a prototype. A cured surface alone does not qualify it for eating, heating or dishwashing.';
  } else if (familyOf(id).id === 'polymer') {
    uses = ['Unverified print · avoid', 'Unverified print · avoid', 'Unverified print · avoid'];
    reason = 'A food-contact resin or filament grade alone does not qualify a printed part. Verify additives, printing equipment, surface cleanability and the finished part’s heat limits before kitchen use.';
  } else if (familyOf(id).id === 'composite') {
    reason = 'This filled or experimental material is a prototype choice. Its binder, fillers and finished surface need a specific kitchen-use assessment.';
  } else if (id.startsWith('concept:')) {
    uses = ['Unknown', 'Unknown', 'Unknown'];
    reason = 'This is an appearance only. Check the actual base material and coating before using the piece for food, microwaving or dishwashing.';
  }

  function element(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }
  const heading = element('h4','Kitchen use · ' + name);
  const rows = document.createElement('dl');
  ['Food contact','Microwave','Dishwasher'].forEach((label, index) => {
    rows.append(element('dt',label), element('dd',uses[index]));
  });
  const details = document.createElement('details');
  details.open = !!card.querySelector('details[open]');
  details.append(element('summary','Conditions for use'),element('p', reason));
  for (const [title,url] of [source,['USDA microwave guidance','https://ask.fsis.usda.gov/article/Are-utensils-microwave-safe']]) {
    const link = element('a',title);
    link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    details.append(link);
  }
  card.replaceChildren(heading,rows,details);
}

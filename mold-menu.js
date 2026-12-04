 if (config.key === 'mold') {
  const command = name => common.querySelector('[data-common-action="' + name + '"]');
  const tool = id => specific.querySelector('#' + id);
  function group(title, controls, open = false) {
   const section = document.createElement('details');
   section.className = 'fv-mold-menu-group';
   section.open = open;
   const heading = document.createElement('summary');
   heading.textContent = title;
   const items = document.createElement('div');
   items.className = 'fv83-menu-actions';
   items.append(...controls.filter(Boolean));
   section.append(heading, items);
   menu.append(section);
   return items;
  }
  group('Project files', ['new','open','examples','rename','save','history','archive','exportAll','clientPreview','share'].map(command).concat(tool('ms-reopen')), true);
  group('Edit', [command('undo'), command('redo'), tool('ms-back-edit')]);
  group('Design & fabrication', [tool('ms-start-prompt'), tool('ms-new-text'), command('objectEngine'), command('fabricationCheck'), tool('md-print'), command('copyTextile')]);
  group('Workspace', [menu.querySelector('.fv-unit-menu'), command('inspector')]);
  group('Account & help', [command('help'), reportButton]).dataset.accountMenu = '';
  // Retain additional workspace or extension actions if the command list grows.
  for (const list of [common, specific]) {
   if (list.children.length) menu.append(list);
   else list.remove();
  }
 }

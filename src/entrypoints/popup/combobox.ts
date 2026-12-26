import { search, type Choice } from '../../lib/search.ts';

/** A text box that filters a list: type, then pick with the mouse or the arrows and Enter. */
export function combobox(input: HTMLInputElement, list: HTMLUListElement, empty: HTMLElement, choices: Choice[], pick: (code: string) => void) {
  let selected = '';
  let shown: Choice[] = [];
  let active = 0;

  const nameOf = (code: string) => choices.find((choice) => choice.code === code)?.names[0] ?? '';
  const isOpen = () => input.getAttribute('aria-expanded') === 'true';

  const highlight = (index: number) => {
    active = Math.max(0, Math.min(index, shown.length - 1));
    [...list.children].forEach((item, i) => item.classList.toggle('active', i === active));
    const item = list.children[active];
    item?.scrollIntoView({ block: 'nearest' });
    if (item) input.setAttribute('aria-activedescendant', item.id);
    else input.removeAttribute('aria-activedescendant');
  };

  const render = (query: string) => {
    shown = search(choices, query);
    list.replaceChildren(
      ...shown.map(({ code, names }) => {
        const item = document.createElement('li');
        item.id = `option-${code || 'real'}`;
        item.role = 'option';
        item.dataset.code = code;
        item.ariaSelected = String(code === selected);
        const tag = document.createElement('small');
        tag.textContent = code;
        item.append(names[0] ?? code, tag);
        if (code) {
          const flag = document.createElement('img');
          flag.src = `/flags/${code}.svg`;
          flag.alt = '';
          flag.loading = 'lazy';
          item.append(flag);
        }
        return item;
      }),
    );
    empty.hidden = shown.length > 0;
  };

  const open = (query: string) => {
    input.setAttribute('aria-expanded', 'true');
    list.hidden = false;
    render(query);
    highlight(query ? 0 : shown.findIndex(({ code }) => code === selected));
  };

  const close = () => {
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    list.hidden = true;
    empty.hidden = true;
    input.value = nameOf(selected);
  };

  const choose = (code: string) => {
    const changed = code !== selected;
    selected = code;
    close();
    if (changed) pick(code);
  };

  input.addEventListener('click', () => {
    if (isOpen()) return;
    open('');
    input.select();
  });
  input.addEventListener('input', () => open(input.value));
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen()) open('');
      else highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter' && isOpen()) {
      event.preventDefault();
      const choice = shown[active];
      if (choice) choose(choice.code);
    } else if (event.key === 'Escape' && isOpen()) {
      // Otherwise Chrome closes the whole popup.
      event.preventDefault();
      close();
    }
  });
  // Keeps the focus in the box, so a click on the list is not lost to blur.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  list.addEventListener('click', (event) => {
    const code = (event.target as Element).closest('li')?.dataset.code; // the list only holds options
    if (code !== undefined) choose(code);
  });

  return {
    set(code: string) {
      selected = code;
      close();
    },
  };
}

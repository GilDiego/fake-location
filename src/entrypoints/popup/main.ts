import { COUNTRIES } from '../../lib/countries.ts';
import type { SetRule } from '../../lib/messages.ts';
import { parseRules, ruleFor, siteOf } from '../../lib/rules.ts';
import { combobox } from './combobox.ts';

type Text = 'extName' | 'label' | 'ipNote' | 'real' | 'faking' | 'notFaking' | 'noSite' | 'noResults' | 'failed' | 'remove';
const t = (name: Text, value = ''): string => browser.i18n.getMessage(name, value);

function get<E extends Element>(selector: string): E {
  const found = document.querySelector<E>(selector);
  if (!found) throw new Error(`missing ${selector}`);
  return found;
}

const language = browser.i18n.getUILanguage();
const local = new Intl.DisplayNames([language], { type: 'region' });
const english = new Intl.DisplayNames(['en'], { type: 'region' });
const nameOf = (code: string) => local.of(code) ?? code;

/** "Faking <country> <flag> on this site.", with the country in bold. */
function faking(code: string): (string | Node)[] {
  // The mark shows where this language puts the country.
  const [before = '', after = ''] = t('faking', '\u0000').split('\u0000');
  const country = document.createElement('strong');
  country.textContent = nameOf(code);
  const flag = document.createElement('img');
  flag.src = `/flags/${code}.svg`;
  flag.alt = '';
  return [before, country, ' ', flag, after];
}

async function main(): Promise<void> {
  for (const element of document.querySelectorAll<HTMLElement>('[data-t]')) element.textContent = t(element.dataset.t as Text); // the locale test checks every name
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const host = siteOf(tab?.url);
  const input = get<HTMLInputElement>('#country');
  const status = get('#status');
  let site = host;

  const choices = COUNTRIES.map(({ code }) => ({ code, names: [nameOf(code), english.of(code) ?? code] })).sort((a, b) =>
    nameOf(a.code).localeCompare(nameOf(b.code), language),
  );
  const box = combobox(input, get('#countries'), get('#empty'), [{ code: '', names: [t('real')] }, ...choices], (code) => {
    if (site) void change({ site, code: code || null });
  });

  const change = async (request: SetRule): Promise<void> => {
    const done: unknown = await browser.runtime.sendMessage(request);
    if (done !== true) {
      await show();
      status.textContent = t('failed');
      return;
    }
    if (tab?.id !== undefined && host && (host === request.site || host.endsWith(`.${request.site}`))) await browser.tabs.reload(tab.id);
    await show();
  };

  const show = async (): Promise<void> => {
    const rules = parseRules((await browser.storage.local.get('rules')).rules);
    const current = host ? ruleFor(rules, host) : null;
    site = current?.site ?? host;
    get('#site').textContent = site ?? '';
    input.disabled = !host;
    box.set(current?.code ?? '');
    // One span, so the badge lays its text out as a single line of words.
    const message = document.createElement('span');
    message.append(...(current ? faking(current.code) : [t(host ? 'notFaking' : 'noSite')]));
    status.replaceChildren(message);
    status.classList.toggle('on', current !== null);
    get('#others').replaceChildren(
      ...Object.entries(rules)
        .filter(([other]) => other !== current?.site)
        .map(([other, code]) => {
          const item = document.createElement('li');
          const button = document.createElement('button');
          button.textContent = '✕';
          button.title = t('remove');
          button.ariaLabel = `${t('remove')}: ${other}`;
          button.onclick = () => void change({ site: other, code: null });
          item.append(`${other} · ${nameOf(code)}`, button);
          return item;
        }),
    );
  };
  await show();
}

void main();

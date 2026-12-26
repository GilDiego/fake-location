import { parseSetRule, type SetRule } from '../lib/messages.ts';
import { headerRulesFor, parseRules, scriptsFor, type Rules } from '../lib/rules.ts';

const load = async (): Promise<Rules> => parseRules((await browser.storage.local.get('rules')).rules);

/** Makes what Chrome has registered match the saved rules. */
async function apply(rules: Rules): Promise<void> {
  await browser.scripting.unregisterContentScripts();
  const scripts = scriptsFor(rules);
  if (scripts.length > 0) await browser.scripting.registerContentScripts(scripts);
  const old = await browser.declarativeNetRequest.getDynamicRules();
  await browser.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old.map((rule) => rule.id), addRules: headerRulesFor(rules) });
}

async function set({ site, code }: SetRule): Promise<void> {
  const rules = await load();
  if (code) rules[site] = code;
  else delete rules[site];
  await apply(rules);
  await browser.storage.local.set({ rules });
}

export default defineBackground(() => {
  // One change at a time: two at once would register the same script twice.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = (job: () => Promise<void>): Promise<void> => {
    const next = queue.then(job);
    queue = next.catch(() => undefined);
    return next;
  };

  // An update of the extension drops its registered scripts.
  browser.runtime.onInstalled.addListener(() => void inTurn(async () => apply(await load())));
  browser.runtime.onMessage.addListener((message: unknown, _sender, respond) => {
    const request = parseSetRule(message);
    if (!request) return false;
    inTurn(() => set(request)).then(
      () => respond(true),
      (error: unknown) => {
        console.error(error);
        respond(false);
      },
    );
    return true;
  });
});

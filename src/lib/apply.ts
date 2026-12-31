import type { SetRule } from './messages.ts';
import { headerRulesFor, parseRules, scriptsFor, type Rules } from './rules.ts';

export const load = async (): Promise<Rules> => parseRules((await browser.storage.local.get('rules')).rules);

/** Keep existing sites registered. Chrome validates each batch before changing it. */
export async function apply(rules: Rules, previous?: Rules): Promise<void> {
  const { scripting, declarativeNetRequest: network } = browser;
  const old = await scripting.getRegisteredContentScripts();
  const headers = await network.getDynamicRules();
  const desired = scriptsFor(rules);
  const nextHeaders = headerRulesFor(rules);
  const existing = new Set(old.map(({ id }) => id));
  const wanted = new Set(desired.map(({ id }) => id));
  const additions = desired.filter(({ id }) => !existing.has(id));
  const updates = desired.filter(({ id }) => existing.has(id));
  const obsolete = old.filter(({ id }) => !wanted.has(id)).map(({ id }) => id);

  // An omitted property in updateContentScripts retains its old value.
  const undo: (() => Promise<void>)[] = [];
  try {
    if (additions.length) {
      await scripting.registerContentScripts(additions);
      undo.push(() => scripting.unregisterContentScripts({ ids: additions.map(({ id }) => id) }));
    }
    if (updates.length) {
      await scripting.updateContentScripts(updates.map((item) => ({ excludeMatches: [], ...item })));
      const restore = old.filter(({ id }) => wanted.has(id)).map((item) => ({ excludeMatches: [], ...item }));
      undo.push(() => scripting.updateContentScripts(restore));
    }
    await network.updateDynamicRules({ removeRuleIds: headers.map(({ id }) => id), addRules: nextHeaders });
    undo.push(() => network.updateDynamicRules({ removeRuleIds: nextHeaders.map(({ id }) => id), addRules: headers }));
    if (previous) {
      await browser.storage.local.set({ rules });
      undo.push(() => browser.storage.local.set({ rules: previous }));
    }
    // Only remove obsolete scripts after all replacements are active.
    if (obsolete.length) await scripting.unregisterContentScripts({ ids: obsolete });
  } catch (error) {
    for (const restore of undo.reverse()) await restore().catch((failure: unknown) => console.error(failure));
    throw error;
  }
}

export async function set({ site, code }: SetRule): Promise<void> {
  const previous = await load();
  const rules = { ...previous };
  if (code) rules[site] = code;
  else delete rules[site];
  await apply(rules, previous);
}

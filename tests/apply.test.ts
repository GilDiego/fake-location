import { afterEach, expect, test, vi } from 'vitest';
import { set } from '../src/lib/apply.ts';
import { headerRulesFor, scriptsFor, type Rules } from '../src/lib/rules.ts';

afterEach(() => vi.unstubAllGlobals());

const original = { 'example.com': 'JP', 'other.test': 'FR' };
type Script = ReturnType<typeof scriptsFor>[number];
type Headers = ReturnType<typeof headerRulesFor>;

function fixture(reject: string) {
  let rules: Rules = original;
  let headers = headerRulesFor(original);
  const scripts = new Map(scriptsFor(original).map((script) => [script.id, script]));
  function check(action: string): Promise<void> {
    return action === reject ? Promise.reject(new Error(action)) : Promise.resolve();
  }
  vi.stubGlobal('browser', {
    storage: { local: {
      get: () => Promise.resolve({ rules }),
      set: async (data: { rules: Rules }) => { await check('save'); rules = data.rules; },
    } },
    scripting: {
      getRegisteredContentScripts: () => Promise.resolve([...scripts.values()]),
      registerContentScripts: async (items: Script[]) => {
        await check('register');
        for (const script of items) scripts.set(script.id, script);
      },
      updateContentScripts: async (items: Script[]) => {
        await check('update');
        for (const script of items) scripts.set(script.id, script);
      },
      unregisterContentScripts: async (filter?: { ids: string[] }) => {
        await check('remove');
        for (const id of filter?.ids ?? scripts.keys()) scripts.delete(id);
      },
    },
    declarativeNetRequest: {
      getDynamicRules: () => Promise.resolve(headers),
      updateDynamicRules: async ({ addRules }: { addRules: Headers }) => { await check('headers'); headers = addRules; },
    },
  });
  return () => ({ rules, headers, scripts: [...scripts.values()].map((item) => ({ excludeMatches: [], ...item })) });
}

test.each([
  { reject: 'register', site: 'new.test', code: 'JP' },
  { reject: 'update', site: 'example.com', code: 'FR' },
  { reject: 'headers', site: 'shop.example.com', code: 'FR' },
  { reject: 'save', site: 'example.com', code: 'FR' },
  { reject: 'remove', site: 'example.com', code: null },
])('keeps earlier protection when Chrome rejects $reject', async ({ reject, site, code }) => {
  const state = fixture(reject);
  const before = state();
  await expect(set({ site, code })).rejects.toThrow(reject);
  expect(state()).toEqual(before);
});

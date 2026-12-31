import { afterEach, expect, test, vi } from 'vitest';
import { set } from '../src/lib/apply.ts';
import { headerRulesFor, scriptsFor, type Rules } from '../src/lib/rules.ts';

afterEach(() => vi.unstubAllGlobals());

const original = { 'example.com': 'JP', 'other.test': 'FR' };
type Script = ReturnType<typeof scriptsFor>[number];
type Headers = ReturnType<typeof headerRulesFor>;

function fixture(reject: string, afterBatch: (scripts: Script[]) => void = () => {}) {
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
        afterBatch([...scripts.values()]);
      },
      updateContentScripts: async (items: Script[]) => {
        await check('update');
        for (const script of items) scripts.set(script.id, script);
        afterBatch([...scripts.values()]);
      },
      unregisterContentScripts: async (filter?: { ids: string[] }) => {
        await check('remove');
        for (const id of filter?.ids ?? scripts.keys()) scripts.delete(id);
        afterBatch([...scripts.values()]);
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

test('parent and child never both run on a newly opened subdomain during a change', async () => {
  const counts: number[] = [];
  const state = fixture('', (scripts) => {
    const matches = (pattern: string) => ['*://*.example.com/*', '*://*.shop.example.com/*'].includes(pattern);
    counts.push(scripts.filter((item) => item.matches.some(matches) && !item.excludeMatches?.some(matches)).length);
  });
  await set({ site: 'shop.example.com', code: 'FR' });
  expect(state().rules['shop.example.com']).toBe('FR');
  await set({ site: 'shop.example.com', code: null });
  expect(state().rules).toEqual(original);
  expect(counts.length).toBeGreaterThan(1);
  expect(counts.every((count) => count === 1)).toBe(true);
});

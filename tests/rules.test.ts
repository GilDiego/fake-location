import { expect, test } from 'vitest';
import { headerRulesFor, matchPattern, parseRules, ruleFor, scriptsFor, siteOf } from '../src/lib/rules.ts';

test('only web pages have a site', () => {
  expect(siteOf('https://www.example.com/a?b')).toBe('example.com');
  expect(siteOf('chrome://extensions')).toBeNull();
  expect(siteOf(undefined)).toBeNull();
});

test('stored data that is not a rule is dropped', () => {
  expect(parseRules({ 'a.com': 'JP', 'b.com': 'nowhere', 'c.com': 3 })).toEqual({ 'a.com': 'JP' });
  expect(parseRules(undefined)).toEqual({});
});

test('a subdomain has its own country and wins over the parent', () => {
  const rules = { 'example.com': 'JP', 'shop.example.com': 'FR' };
  expect(ruleFor(rules, 'a.shop.example.com')).toEqual({ site: 'shop.example.com', code: 'FR' });
  expect(ruleFor(rules, 'mail.example.com')).toEqual({ site: 'example.com', code: 'JP' });
  expect(ruleFor(rules, 'other.com')).toBeNull();
  const [japan] = scriptsFor(rules);
  expect(japan?.matches).toEqual(['*://*.example.com/*']);
  expect(japan?.excludeMatches).toEqual(['*://*.shop.example.com/*']);
  // A country that comes back deeper down: each site is covered by its own script only.
  const deep = scriptsFor({ ...rules, 'eu.shop.example.com': 'JP' });
  expect(deep.map(({ matches, excludeMatches = [], js }) => [matches[0], excludeMatches.length, js[0]])).toEqual([
    ['*://*.example.com/*', 2, 'c/JP.js'],
    ['*://*.shop.example.com/*', 1, 'c/FR.js'],
    ['*://*.eu.shop.example.com/*', 0, 'c/JP.js'],
  ]);
});

test('addresses and single names take no wildcard', () => {
  expect(matchPattern('127.0.0.1')).toBe('*://127.0.0.1/*');
  expect(matchPattern('localhost')).toBe('*://localhost/*');
});

test('each site sends the language of its country', () => {
  const [first] = headerRulesFor({ 'example.com': 'JP' });
  expect(first?.action.requestHeaders?.[0]?.value).toBe('ja-JP,ja;q=0.9,en;q=0.8');
});

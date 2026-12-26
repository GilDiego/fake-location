import type { Browser } from 'wxt/browser';
import { findCountry } from './countries.ts';

/** Site (a host name, subdomains included) to country code. */
export type Rules = Record<string, string>;

export function parseRules(value: unknown): Rules {
  if (typeof value !== 'object' || value === null) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && findCountry(entry[1]) !== undefined),
  );
}

export function siteOf(url: string | undefined): string | null {
  if (!url || !/^https?:\/\//.test(url)) return null;
  return new URL(url).hostname.replace(/^www\./, '');
}

/** The rule that covers a host: its own, or the closest parent's. */
export function ruleFor(rules: Rules, host: string): { site: string; code: string } | null {
  const labels = host.split('.');
  for (let start = 0; start < labels.length; start += 1) {
    const site = labels.slice(start).join('.');
    const code = rules[site];
    if (code) return { site, code };
  }
  return null;
}

// Chrome rejects "*." before an IP address.
export const matchPattern = (site: string): string =>
  /^[\d.]+$|^\[|^[^.]+$/.test(site) ? `*://${site}/*` : `*://*.${site}/*`;

export function acceptLanguage(locale: string): string {
  const language = locale.split('-')[0] ?? locale;
  return language === 'en' ? `${locale},en;q=0.9` : `${locale},${language};q=0.9,en;q=0.8`;
}

/** One script per site. A subdomain with its own rule is left to that rule. */
export function scriptsFor(rules: Rules) {
  const sites = Object.keys(rules);
  return Object.entries(rules).map(([site, code]) => {
    const inner = sites.filter((other) => other.endsWith(`.${site}`));
    return {
      id: `site-${site}`,
      matches: [matchPattern(site)],
      ...(inner.length > 0 && { excludeMatches: inner.map(matchPattern) }),
      js: [`c/${code}.js`, 'spoof.js'],
      runAt: 'document_start' as const,
      world: 'MAIN' as const,
      allFrames: true,
      matchOriginAsFallback: true,
    };
  });
}

const TYPES = ['sub_frame', 'stylesheet', 'script', 'image', 'font', 'object', 'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'other'] as const;

/** Makes the Accept-Language header agree with the country, for what a site receives and what its pages ask for. */
export function headerRulesFor(rules: Rules): Browser.declarativeNetRequest.Rule[] {
  return Object.entries(rules).flatMap(([site, code], index) => {
    const country = findCountry(code);
    if (!country) return [];
    const action = {
      type: 'modifyHeaders' as const,
      requestHeaders: [{ header: 'accept-language', operation: 'set' as const, value: acceptLanguage(country.locale) }],
    };
    const priority = site.split('.').length * 2;
    return [
      { id: index * 2 + 1, priority, action, condition: { requestDomains: [site], resourceTypes: ['main_frame' as const, ...TYPES] } },
      // Not main_frame: a link to another site belongs to that site's rule.
      { id: index * 2 + 2, priority: priority + 1, action, condition: { initiatorDomains: [site], resourceTypes: [...TYPES] } },
    ];
  });
}

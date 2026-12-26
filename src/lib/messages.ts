import { findCountry } from './countries.ts';

/** The popup asks the background to fake a country for a site, or to stop (code null). */
export interface SetRule {
  site: string;
  code: string | null;
}

export function parseSetRule(value: unknown): SetRule | null {
  if (typeof value !== 'object' || value === null || !('site' in value) || !('code' in value)) return null;
  const { site, code } = value;
  if (typeof site !== 'string' || !site) return null;
  if (code === null) return { site, code };
  return typeof code === 'string' && findCountry(code) ? { site, code } : null;
}

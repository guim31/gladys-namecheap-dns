// -----------------------------------------------------------------------------
// Integration configuration (the `config_schema` of the manifest), normalized
// so the rest of the code never deals with `undefined`, stray spaces, a domain
// pasted as a URL or a host written in full.
//
// One domain, its Dynamic DNS password (Namecheap gives one per domain), and
// the hosts to keep updated: "@" (the domain itself), "www", "*" (wildcard),
// "home", "nas.lab"... A host written in full ("www.example.com") is accepted.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

// How often the public address is read, in seconds (select of the manifest).
export const INTERVALS = [60, 300, 900, 1800, 3600];

// The widget shows 10 rows (one status list): the public address and 9 hosts.
export const MAX_HOSTS = 9;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js).
export const DEFAULT_CONFIG = {
  domain: '',
  password: '',
  hosts: '@',
  interval: '300',
  language: 'fr',
};

const LABEL = '[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?';
const DOMAIN = new RegExp(`^(?=.{3,253}$)${LABEL}(?:\\.${LABEL})+$`);
const HOST = new RegExp(`^(?:@|\\*|(?:\\*\\.)?${LABEL}(?:\\.${LABEL})*)$`);

const trimmed = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * The domain, lower case, without scheme, path or final dot; null if invalid.
 * @param {unknown} value
 */
export function parseDomain(value) {
  let domain = trimmed(value)
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/\.$/, '');
  // "www.example.com" is a host, not the domain Namecheap knows.
  if (/^www\.[^.]+\.[^.]+/.test(domain)) {
    domain = domain.slice(4);
  }
  // An internationalized domain, in the ASCII form Namecheap expects.
  if (/[^\x20-\x7e]/.test(domain)) {
    try {
      domain = new URL(`http://${domain}`).hostname;
    } catch {
      return null;
    }
  }
  return DOMAIN.test(domain) ? domain : null;
}

/**
 * One host relative to the domain, or null.
 * @param {string} text
 * @param {string} domain
 */
export function parseHost(text, domain) {
  let host = trimmed(text).toLowerCase().replace(/\.$/, '');
  if (host === domain) {
    return '@';
  }
  if (host.endsWith(`.${domain}`)) {
    host = host.slice(0, -domain.length - 1);
  }
  // "_wildcard" is the id of "*": refused as a literal host.
  return HOST.test(host) && !/(?:^|\.)_wildcard(?:\.|$)/.test(host) ? host : null;
}

/** The full name of a host: "@" is the domain, "*" stays a wildcard. */
export const fullName = (host, domain) => (host === '@' ? domain : `${host}.${domain}`);

/**
 * The stable id of a host (its device): the full name, the wildcard spelled
 * out, as an external id should not carry a "*".
 */
export const hostId = (host, domain) => fullName(host, domain).replace(/\*/g, '_wildcard');

/** A short hash of the password: a new password sends every host again. */
export const passwordHash = (password) =>
  createHash('sha256').update(password).digest('hex').slice(0, 12);

/**
 * The hosts of the field: separated by commas, semicolons, spaces or new
 * lines. Duplicates are dropped; the order is kept.
 * @param {unknown} value
 * @param {string} domain
 * @returns {{ hosts: string[], malformed: number }}
 */
export function parseHosts(value, domain) {
  const hosts = [];
  let malformed = 0;
  for (const part of trimmed(value)
    .split(/[\s,;]+/)
    .filter(Boolean)) {
    const host = parseHost(part, domain);
    if (!host) {
      malformed += 1;
    } else if (!hosts.includes(host)) {
      hosts.push(host);
    }
  }
  return { hosts, malformed };
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const config = raw ?? {};
  const domainText = trimmed(config.domain);
  const domain = parseDomain(domainText);
  const password = trimmed(config.password);
  const hostsText = config.hosts === undefined ? DEFAULT_CONFIG.hosts : config.hosts;
  const parsed = domain ? parseHosts(hostsText, domain) : { hosts: [], malformed: 0 };
  const hash = password ? passwordHash(password) : null;
  const entries =
    domain && password
      ? parsed.hosts.slice(0, MAX_HOSTS).map((host) => ({
          host,
          domain,
          password,
          hash,
          name: fullName(host, domain),
          id: hostId(host, domain),
        }))
      : [];
  const interval = Number(config.interval);
  return {
    domain,
    // What is missing, in the order the user fills the form.
    missing: !domainText ? 'noDomain' : !domain ? 'badDomain' : !password ? 'noPassword' : null,
    entries,
    malformed: parsed.malformed + Math.max(0, parsed.hosts.length - MAX_HOSTS),
    noHost: Boolean(domain && parsed.hosts.length === 0),
    interval_ms: (INTERVALS.includes(interval) ? interval : Number(DEFAULT_CONFIG.interval)) * 1000,
    language: LANGUAGES.includes(config.language) ? config.language : DEFAULT_CONFIG.language,
  };
}

// -----------------------------------------------------------------------------
// The Namecheap Dynamic DNS update interface.
//
//   https://dynamicdns.park-your-domain.com/update?host=<host>&domain=<domain>
//     &password=<Dynamic DNS password>&ip=<ip>
//
// IPv4 only (A + Dynamic DNS records). Every answer is HTTP 200 with a small
// XML document, success or not: `ErrCount` decides, `Err1` says why.
// Answers (test/fixtures/namecheap/README.md says which were captured on the
// real service):
//
//   ok             <IP>203.0.113.5</IP> <ErrCount>0</ErrCount>
//   bad password   <ErrCount>1</ErrCount> <Err1>Passwords do not match</Err1>
//   bad domain     <ErrCount>1</ErrCount> <Err1>Domain name not found</Err1>
//   unknown host   <Err1>No Records updated. A record not Found;</Err1>
//   bad address    <Err1>Invalid IP</Err1>
// -----------------------------------------------------------------------------

import { NetworkError, httpGet } from './http.js';

export const UPDATE_URL = 'https://dynamicdns.park-your-domain.com/update';

export const RESULTS = {
  UPDATED: 'updated',
};

// Why an update failed. `password`, `domain` and `host` wait for a change (a
// new address, a new configuration, a forced update): retrying cannot help.
export const ERROR_KINDS = {
  PASSWORD: 'password',
  DOMAIN: 'domain',
  HOST: 'host',
  REFUSED: 'refused',
  SERVER: 'server',
  UNREACHABLE: 'unreachable',
};
export const PERMANENT_KINDS = [ERROR_KINDS.PASSWORD, ERROR_KINDS.DOMAIN, ERROR_KINDS.HOST];

export const UPDATE_TIMEOUT_MS = 15000;

export class NamecheapError extends Error {
  constructor(kind, answer = '') {
    super(`Namecheap update failed (${kind})${answer ? `: ${answer}` : ''}`);
    this.name = 'NamecheapError';
    this.kind = kind;
    this.answer = answer;
  }
}

/**
 * The update URL of a host.
 * @param {{ host: string, domain: string, password: string }} entry
 * @param {string|null} address the address to set; null lets Namecheap take the caller's
 */
export function updateUrl(entry, address) {
  const url = new URL(UPDATE_URL);
  url.searchParams.set('host', entry.host);
  url.searchParams.set('domain', entry.domain);
  url.searchParams.set('password', entry.password);
  if (address) {
    url.searchParams.set('ip', address);
  }
  return url.toString();
}

const unescape = (text) =>
  text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');

/** The text of the first `<tag>` of a small XML document, or null. */
export function tagText(xml, tag) {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i').exec(xml);
  return match ? unescape(match[1]).trim() : null;
}

/** One line, short, without anything that looks like a password. */
export const sanitize = (text) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[A-Za-z0-9]{20,}/g, '…')
    .slice(0, 160);

const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/**
 * Reads an answer.
 * @param {number} status HTTP status
 * @param {string} text body
 * @returns {{ result: string, address: string|null }}
 * @throws {NamecheapError}
 */
export function parseAnswer(status, text) {
  const body = String(text ?? '');
  const count = tagText(body, 'ErrCount');
  if (status !== 200 || count === null || !/<interface-response>/i.test(body)) {
    // A proxy page, maintenance, rate limiting: worth a retry.
    throw new NamecheapError(ERROR_KINDS.SERVER, `HTTP ${status}`);
  }
  if (count === '0') {
    const ip = tagText(body, 'IP');
    return { result: RESULTS.UPDATED, address: ip && IPV4.test(ip) ? ip : null };
  }
  const answer = sanitize(tagText(body, 'Err1') ?? tagText(body, 'Description') ?? '');
  if (/password/i.test(answer)) {
    throw new NamecheapError(ERROR_KINDS.PASSWORD, answer);
  }
  if (/domain name not found|domain.*not (?:found|active|valid)/i.test(answer)) {
    throw new NamecheapError(ERROR_KINDS.DOMAIN, answer);
  }
  if (/record not found|no records updated/i.test(answer)) {
    throw new NamecheapError(ERROR_KINDS.HOST, answer);
  }
  // Any other error (an address refused, a block): retried later.
  throw new NamecheapError(ERROR_KINDS.REFUSED, answer || 'unknown error');
}

/**
 * Sends one update.
 * @param {object} entry a configuration entry (src/config.js)
 * @param {string|null} address
 * @param {{ request?: typeof httpGet }} [options]
 */
export async function sendUpdate(entry, address, { request = httpGet } = {}) {
  let response;
  try {
    response = await request(updateUrl(entry, address), { timeout: UPDATE_TIMEOUT_MS });
  } catch (err) {
    if (err instanceof NetworkError) {
      throw new NamecheapError(ERROR_KINDS.UNREACHABLE, err.code);
    }
    throw err;
  }
  // An answer never shows the password, even if Namecheap echoed it.
  const text = String(response.text ?? '');
  return parseAnswer(response.status, entry.password ? text.replaceAll(entry.password, '…') : text);
}

// -----------------------------------------------------------------------------
// A fake internet for the tests: the IP-echo services and Namecheap Dynamic
// DNS, behind the `request(url, options)` the integration is given. Namecheap
// answers with the XML documents of test/fixtures/namecheap (README.md there
// says which ones were captured on the real service).
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { NetworkError } from '../../src/http.js';
import { SOURCES } from '../../src/publicIp.js';

export const fixture = (name) =>
  readFileSync(new URL(`../fixtures/namecheap/${name}.xml`, import.meta.url), 'utf8');

export const DOMAIN = 'example.com';
export const PASSWORD = '0123456789abcdef0123456789abcdef';
export const WRONG_PASSWORD = 'ffffffffffffffffffffffffffffffff';
export const IPV4 = '203.0.113.5';
export const IPV4_NEW = '198.51.100.7';

export function createFakeInternet() {
  const fake = {
    ipv4: IPV4,
    liar: null, // one IP-echo service answering this instead
    down: null, // a NetworkError code for Namecheap
    answer: null, // { status, text } forced for every update
    password: PASSWORD,
    // The A + Dynamic DNS records Namecheap knows: host → ip.
    records: { '@': null, www: null, '*': null, nas: null },
    sourceCalls: 0,
    updates: [], // { host, domain, password, ip }
    async request(url) {
      const index = SOURCES.ipv4.findIndex((source) => source.url === url);
      if (index >= 0) {
        fake.sourceCalls += 1;
        const value = index === 0 && fake.liar ? fake.liar : fake.ipv4;
        if (!value) {
          throw new NetworkError('ENETUNREACH');
        }
        return { status: 200, text: `${value}\n` };
      }
      const parsed = new URL(url);
      if (parsed.origin + parsed.pathname !== 'https://dynamicdns.park-your-domain.com/update') {
        throw new Error(`unexpected request to ${parsed.hostname}`);
      }
      const update = Object.fromEntries(
        ['host', 'domain', 'password', 'ip'].map((key) => [key, parsed.searchParams.get(key)]),
      );
      fake.updates.push(update);
      if (fake.down) {
        throw new NetworkError(fake.down);
      }
      if (fake.answer) {
        return fake.answer;
      }
      if (update.domain !== DOMAIN) {
        return { status: 200, text: fixture('domain-not-found') };
      }
      if (update.password !== fake.password) {
        return { status: 200, text: fixture('password-mismatch') };
      }
      if (!(update.host in fake.records)) {
        return { status: 200, text: fixture('host-not-found') };
      }
      const ip = update.ip ?? fake.ipv4;
      fake.records[update.host] = ip;
      return { status: 200, text: fixture('success').replace('203.0.113.5', ip) };
    },
  };
  return fake;
}

export function createMemoryStore(initial = {}) {
  return {
    data: structuredClone(initial),
    saves: 0,
    async load() {
      return structuredClone(this.data);
    },
    save(data) {
      this.data = structuredClone(data);
      this.saves += 1;
      return Promise.resolve();
    },
    flush() {
      return Promise.resolve();
    },
  };
}

/** Timers run by hand: `timers.pending` lists them, `timers.runAll()` fires them. */
export function createManualTimers() {
  const timers = {
    pending: [],
    set(callback, delay) {
      const timer = { callback, delay };
      timers.pending.push(timer);
      return timer;
    },
    clear(timer) {
      timers.pending = timers.pending.filter((entry) => entry !== timer);
    },
    /** Fires every pending timer once; resolves once the callbacks settled. */
    async runAll() {
      const due = timers.pending;
      timers.pending = [];
      await Promise.all(due.map((timer) => timer.callback()));
    },
  };
  return timers;
}

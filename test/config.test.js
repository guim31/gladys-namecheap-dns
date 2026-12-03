import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  hostId,
  normalizeConfig,
  parseDomain,
  parseHost,
  parseHosts,
} from '../src/config.js';
import { PASSWORD } from './helpers/fakeNamecheap.js';

test('the domain: lower case, without scheme, path or final dot', () => {
  assert.equal(parseDomain(' Example.COM '), 'example.com');
  assert.equal(parseDomain('https://www.example.co.uk/path?x'), 'example.co.uk');
  assert.equal(parseDomain('www.example.com'), 'example.com');
  assert.equal(parseDomain('www.com'), 'www.com');
  assert.equal(parseDomain('Bücher.ch'), 'xn--bcher-kva.ch');
  assert.equal(parseDomain('example.com.'), 'example.com');
  for (const wrong of ['', 'example', 'exa mple.com', '-bad.com', 'a..com', 42]) {
    assert.equal(parseDomain(wrong), null, String(wrong));
  }
});

test('a host: relative or full, apex, wildcard, subdomains', () => {
  assert.equal(parseHost('@', 'example.com'), '@');
  assert.equal(parseHost('Example.com', 'example.com'), '@');
  assert.equal(parseHost('WWW', 'example.com'), 'www');
  assert.equal(parseHost('www.example.com.', 'example.com'), 'www');
  assert.equal(parseHost('*', 'example.com'), '*');
  assert.equal(parseHost('*.lab', 'example.com'), '*.lab');
  assert.equal(parseHost('nas.lab', 'example.com'), 'nas.lab');
  for (const wrong of ['a*', 'x.*', '!!', 'a b', '-a', '@@', '_wildcard', 'x._wildcard']) {
    assert.equal(parseHost(wrong, 'example.com'), null, wrong);
  }
});

test('hosts: separated by commas or spaces, duplicates dropped, bad ones counted', () => {
  assert.deepEqual(parseHosts('@, www;WWW\n* bad! example.com', 'example.com'), {
    hosts: ['@', 'www', '*'],
    malformed: 1,
  });
  assert.equal(hostId('*', 'example.com'), '_wildcard.example.com');
  assert.equal(hostId('*.lab', 'example.com'), '_wildcard.lab.example.com');
  assert.equal(hostId('@', 'example.com'), 'example.com');
});

test('the configuration, with its defaults', () => {
  const empty = normalizeConfig({});
  assert.equal(empty.missing, 'noDomain');
  assert.deepEqual(empty.entries, []);
  assert.equal(empty.interval_ms, 300000);
  assert.equal(empty.language, DEFAULT_CONFIG.language);
  assert.equal(normalizeConfig({ domain: 'example.com' }).missing, 'noPassword');
  assert.equal(normalizeConfig({ domain: 'nope', password: 'x' }).missing, 'badDomain');
  const config = normalizeConfig({
    domain: 'example.com',
    password: ` ${PASSWORD} `,
    interval: '3600',
    language: 'de',
  });
  assert.equal(config.missing, null);
  assert.deepEqual(
    config.entries.map(({ host, id, name, password }) => [host, id, name, password]),
    [['@', 'example.com', 'example.com', PASSWORD]],
    'the default host is the domain itself',
  );
  assert.match(config.entries[0].hash, /^[0-9a-f]{12}$/);
  assert.equal(config.interval_ms, 3600000);
  assert.equal(normalizeConfig({ interval: '42', language: 'it' }).interval_ms, 300000);
  assert.equal(normalizeConfig({ language: 'it' }).language, 'fr');
  const none = normalizeConfig({ domain: 'example.com', password: PASSWORD, hosts: '' });
  assert.equal(none.noHost, true);
  const many = Array.from({ length: 30 }, (_, i) => `h${i}`).join(',');
  assert.equal(
    normalizeConfig({ domain: 'example.com', password: PASSWORD, hosts: many }).entries.length,
    9,
  );
  assert.equal(
    normalizeConfig({ domain: 'example.com', password: PASSWORD, hosts: many }).malformed,
    21,
    'the hosts beyond 9 are said',
  );
});

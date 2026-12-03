// -----------------------------------------------------------------------------
// The Namecheap answers, from the XML documents of test/fixtures/namecheap.
// -----------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ERROR_KINDS,
  NamecheapError,
  RESULTS,
  parseAnswer,
  sanitize,
  sendUpdate,
  tagText,
  updateUrl,
} from '../src/namecheap.js';
import { NetworkError } from '../src/http.js';
import { PASSWORD, fixture } from './helpers/fakeNamecheap.js';

const failure = (status, text) => {
  try {
    parseAnswer(status, text);
  } catch (err) {
    assert.ok(err instanceof NamecheapError);
    return [err.kind, err.answer];
  }
  assert.fail('no error');
};

const ENTRY = { host: '*', domain: 'example.com', password: PASSWORD };

test('the update URL, every value encoded', () => {
  assert.equal(
    updateUrl(ENTRY, '203.0.113.5'),
    `https://dynamicdns.park-your-domain.com/update?host=*&domain=example.com&password=${PASSWORD}&ip=203.0.113.5`,
  );
  assert.equal(
    updateUrl({ ...ENTRY, host: '@', password: 'a&b c' }, null),
    'https://dynamicdns.park-your-domain.com/update?host=%40&domain=example.com&password=a%26b+c',
  );
});

test('a success: ErrCount 0, the address Namecheap set', () => {
  assert.deepEqual(parseAnswer(200, fixture('success')), {
    result: RESULTS.UPDATED,
    address: '203.0.113.5',
  });
  assert.deepEqual(
    parseAnswer(200, '<interface-response><ErrCount>0</ErrCount></interface-response>'),
    { result: RESULTS.UPDATED, address: null },
  );
});

test('the errors captured on the real service, and the others', () => {
  assert.deepEqual(failure(200, fixture('password-mismatch')), [
    ERROR_KINDS.PASSWORD,
    'Passwords do not match',
  ]);
  assert.deepEqual(failure(200, fixture('domain-not-found')), [
    ERROR_KINDS.DOMAIN,
    'Domain name not found',
  ]);
  assert.deepEqual(failure(200, fixture('host-not-found')), [
    ERROR_KINDS.HOST,
    'No Records updated. A record not Found;',
  ]);
  assert.deepEqual(failure(200, fixture('invalid-ip')), [ERROR_KINDS.REFUSED, 'Invalid IP']);
  assert.deepEqual(failure(503, '<html>Service Unavailable</html>'), [
    ERROR_KINDS.SERVER,
    'HTTP 503',
  ]);
  assert.deepEqual(failure(200, '<html>Just a moment...</html>'), [ERROR_KINDS.SERVER, 'HTTP 200']);
});

test('the XML helpers', () => {
  assert.equal(tagText('<a><Err1><![CDATA[x &amp; y]]></Err1></a>', 'Err1'), 'x & y');
  assert.equal(tagText('<a/>', 'Err1'), null);
  assert.equal(sanitize(`  line one\n  ${'k'.repeat(32)}  `), 'line one …');
});

test('sendUpdate: the network errors, and never the password in an answer', async () => {
  await assert.rejects(
    sendUpdate(ENTRY, '203.0.113.5', {
      request: async () => {
        throw new NetworkError('ETIMEDOUT');
      },
    }),
    (err) => err.kind === ERROR_KINDS.UNREACHABLE && err.answer === 'ETIMEDOUT',
  );
  const echo = `<interface-response><ErrCount>1</ErrCount><errors><Err1>Bad pass ${'x'.repeat(4)}${PASSWORD}</Err1></errors></interface-response>`;
  await assert.rejects(
    sendUpdate({ ...ENTRY, password: PASSWORD }, '203.0.113.5', {
      request: async () => ({ status: 200, text: echo }),
    }),
    (err) => !err.message.includes(PASSWORD) && !err.answer.includes(PASSWORD),
  );
  let asked;
  const ok = await sendUpdate(ENTRY, '203.0.113.5', {
    request: async (url) => {
      asked = url;
      return { status: 200, text: fixture('success') };
    },
  });
  assert.equal(ok.result, RESULTS.UPDATED);
  assert.match(asked, /^https:\/\/dynamicdns\.park-your-domain\.com\/update\?/);
});

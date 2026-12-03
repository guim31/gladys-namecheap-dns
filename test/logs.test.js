// -----------------------------------------------------------------------------
// What reaches `docker logs`: the lifecycle at info level, a normal check at
// debug level only, a repeated failure once, and never the password.
// -----------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, createFakeInternet } from './helpers/fakeNamecheap.js';
import { BASE_CONFIG, createWorld } from './helpers/world.js';

function captureLogs(t) {
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'debug';
  const lines = [];
  const capture = (prefix, ...args) => {
    const [, level] = /\[(DEBUG|INFO|WARN|ERROR)\]/.exec(prefix) ?? [];
    const text = args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');
    lines.push({ level: level?.toLowerCase(), text: `${prefix} ${text}` });
  };
  t.mock.method(console, 'log', capture);
  t.mock.method(console, 'error', capture);
  t.after(() => {
    if (previous === undefined) {
      delete process.env.LOG_LEVEL;
    } else {
      process.env.LOG_LEVEL = previous;
    }
  });
  return {
    lines,
    at: (...levels) => lines.filter((line) => levels.includes(line.level)).map((l) => l.text),
    clear: () => lines.splice(0),
  };
}

test('a normal check writes nothing at info level', async (t) => {
  const logs = captureLogs(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  assert.ok(logs.at('info').some((line) => /2 Namecheap host\(s\) configured/.test(line)));
  logs.clear();
  for (let i = 0; i < 3; i += 1) {
    world.advance(300000);
    await world.timers.runAll();
  }
  assert.deepEqual(logs.at('info', 'warn', 'error'), []);
});

test('a failure repeated at every retry is logged once, and its end once', async (t) => {
  const logs = captureLogs(t);
  const internet = createFakeInternet();
  internet.down = 'ECONNREFUSED';
  const world = await createWorld({ internet, config: { ...BASE_CONFIG, hosts: '@' } });
  t.after(() => world.app.stop());
  for (let i = 0; i < 4; i += 1) {
    world.advance(3600 * 1000);
    await world.timers.runAll();
  }
  assert.equal(logs.at('warn').length, 1);
  internet.down = null;
  world.advance(3600 * 1000);
  await world.timers.runAll();
  assert.equal(logs.at('info').filter((line) => /accepts the update again/.test(line)).length, 1);
});

test('no log line, at any level, carries the password', async (t) => {
  const logs = captureLogs(t);
  const internet = createFakeInternet();
  // Even an answer echoing the password.
  internet.answer = {
    status: 200,
    text: `<interface-response><ErrCount>1</ErrCount><errors><Err1>Bad ${PASSWORD}</Err1></errors></interface-response>`,
  };
  const world = await createWorld({ internet });
  t.after(() => world.app.stop());
  await world.fake.action('update_now', {});
  assert.ok(logs.lines.length > 3);
  for (const line of logs.lines) {
    assert.ok(!line.text.includes(PASSWORD), line.text);
  }
});

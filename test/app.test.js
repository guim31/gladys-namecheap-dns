// -----------------------------------------------------------------------------
// The integration end to end, against the fake Gladys of the SDK and the fake
// internet: Namecheap is only called when a host must change.
// -----------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import {
  ACTION_KEY,
  FORCE_COOLDOWN_MS,
  RETRY_FIRST_MS,
  SCENE_ACTION_KEY,
  TRIGGERS,
  retryDelay,
} from '../src/app.js';
import { WIDGET_ACTION, WIDGET_KEY } from '../src/widgets.js';
import {
  DOMAIN,
  IPV4,
  IPV4_NEW,
  PASSWORD,
  WRONG_PASSWORD,
  createFakeInternet,
} from './helpers/fakeNamecheap.js';
import { BASE_CONFIG, createWorld } from './helpers/world.js';

const APEX = 'ext:test-integration:host:example.com';
const WWW = 'ext:test-integration:host:www.example.com';
const PUBLIC = 'ext:test-integration:public:home';
const events = (world, key) => world.fake.sceneEvents.filter((event) => event.key === key);

test('the first check sends each host once, with the detected address', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  assert.deepEqual(world.internet.updates, [
    { host: '@', domain: DOMAIN, password: PASSWORD, ip: IPV4 },
    { host: 'www', domain: DOMAIN, password: PASSWORD, ip: IPV4 },
  ]);
  assert.equal(world.fake.lastState(`${APEX}:ip`), IPV4);
  assert.equal(world.fake.lastState(`${APEX}:result`), 'Up to date');
  assert.equal(world.fake.lastState(`${APEX}:last_update`), '2026-12-03 10:00');
  assert.equal(world.fake.lastState(`${WWW}:ip`), IPV4);
  assert.equal(world.fake.lastState(`${PUBLIC}:ipv4`), IPV4);
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
  assert.deepEqual(
    world.fake.discoveredDevices.map((device) => device.name),
    ['example.com (Namecheap)', 'www.example.com (Namecheap)', 'Public address (Namecheap)'],
  );
  assert.equal(events(world, TRIGGERS.HOST_UPDATED).length, 2);
  assert.equal(world.timers.pending.at(-1).delay, 300000, 'next check after the interval');
});

test('an unchanged address calls no Namecheap, one IP-echo service only', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const sources = world.internet.sourceCalls;
  world.advance(300000);
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 2);
  assert.equal(world.internet.sourceCalls - sources, 1);
});

test('a restart with the stored state sends nothing to Namecheap', async (t) => {
  const first = await createWorld();
  await first.app.stop();
  assert.ok(!JSON.stringify(first.store.data).includes(PASSWORD), 'no password under /data');
  const world = await createWorld({ stored: first.store.data, internet: first.internet });
  t.after(() => world.app.stop());
  assert.equal(world.internet.updates.length, 2, 'only the two updates of the first run');
  assert.equal(world.fake.lastState(`${APEX}:result`), 'Up to date');
});

test('a new public address: one trigger, one update per host', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  world.internet.ipv4 = IPV4_NEW;
  world.advance(300000);
  await world.timers.runAll();
  assert.deepEqual(
    world.internet.updates.slice(2).map((update) => update.ip),
    [IPV4_NEW, IPV4_NEW],
  );
  assert.deepEqual(events(world, TRIGGERS.PUBLIC_IP_CHANGED), [
    { key: TRIGGERS.PUBLIC_IP_CHANGED, data: { ip: IPV4_NEW, previous_ip: IPV4 } },
  ]);
  assert.deepEqual(events(world, TRIGGERS.HOST_UPDATED).at(-1).data, {
    device: WWW,
    name: 'www.example.com',
    ip: IPV4_NEW,
  });
  assert.equal(world.fake.lastState(`${APEX}:ip`), IPV4_NEW);
  assert.equal(world.fake.lastState(`${APEX}:last_update`), '2026-12-03 10:05');
});

test('one lying IP-echo service never moves a host', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  world.internet.liar = '192.0.2.66';
  for (let i = 0; i < 3; i += 1) {
    world.advance(300000);
    await world.timers.runAll();
  }
  assert.equal(world.internet.updates.length, 2);
  assert.equal(events(world, TRIGGERS.PUBLIC_IP_CHANGED).length, 0);
});

test('a refused password: one event per host, no retry until the address changes', async (t) => {
  const world = await createWorld({
    config: { ...BASE_CONFIG, password: WRONG_PASSWORD, hosts: '@', language: 'fr' },
  });
  t.after(() => world.app.stop());
  assert.equal(world.internet.updates.length, 1);
  assert.equal(world.fake.lastState(`${APEX}:result`), 'Mot de passe refusé');
  assert.equal(world.fake.connectionStatus.connected, false);
  assert.match(world.fake.connectionStatus.message.fr, /mot de passe/);
  const [event] = events(world, TRIGGERS.UPDATE_FAILED);
  assert.deepEqual(event.data, {
    device: APEX,
    name: 'example.com',
    reason: 'password',
    error: 'Passwords do not match',
  });
  world.advance(3 * 3600 * 1000);
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 1, 'not retried');
  world.internet.ipv4 = IPV4_NEW;
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 2, 'retried on a new address');
  assert.equal(events(world, TRIGGERS.UPDATE_FAILED).length, 1, 'once per error');
  // The right password: sent at once, without waiting for the address.
  await world.fake.configUpdated({ ...BASE_CONFIG, hosts: '@' });
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 3);
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
});

test('an unknown domain and a host without a Dynamic DNS record', async (t) => {
  const world = await createWorld({ config: { ...BASE_CONFIG, hosts: 'www, ghost' } });
  t.after(() => world.app.stop());
  const ghost = 'ext:test-integration:host:ghost.example.com';
  assert.equal(world.fake.lastState(`${ghost}:result`), 'No such Dynamic DNS record');
  assert.equal(world.fake.lastState(`${WWW}:result`), 'Up to date');
  assert.match(world.fake.connectionStatus.message.en, /A \+ Dynamic DNS record/);
  const other = await createWorld({ config: { ...BASE_CONFIG, domain: 'example.org' } });
  t.after(() => other.app.stop());
  assert.equal(
    other.fake.lastState('ext:test-integration:host:example.org:result'),
    'Domain not found',
  );
  assert.match(other.fake.connectionStatus.message.en, /does not find the domain/);
});

test('Namecheap unreachable: retried with a growing delay, then recovers', async (t) => {
  const internet = createFakeInternet();
  internet.down = 'ECONNREFUSED';
  const world = await createWorld({ internet, config: { ...BASE_CONFIG, hosts: '@' } });
  t.after(() => world.app.stop());
  assert.equal(world.internet.updates.length, 1);
  assert.equal(world.fake.connectionStatus.connected, false);
  world.advance(RETRY_FIRST_MS - 1000);
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 1, 'not before the delay');
  world.advance(1000);
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 2);
  assert.equal(retryDelay(2), 2 * RETRY_FIRST_MS);
  assert.equal(retryDelay(20), 3600 * 1000);
  internet.down = null;
  world.advance(retryDelay(2));
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 3);
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
  assert.equal(events(world, TRIGGERS.UPDATE_FAILED).length, 1);
});

test('the public address unreadable: nothing sent, said in the status', async (t) => {
  const internet = createFakeInternet();
  internet.ipv4 = null;
  const world = await createWorld({ internet });
  t.after(() => world.app.stop());
  assert.equal(internet.updates.length, 0);
  assert.match(world.fake.connectionStatus.message.en, /public address cannot be read/);
  assert.equal(world.fake.lastState(`${APEX}:result`), 'Waiting');
  const ack = await world.fake.action(ACTION_KEY, {});
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /Public address unknown/);
});

test('the "Update now" action: green on success, red on failure, once a minute', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const ok = await world.fake.action(ACTION_KEY, {});
  assert.equal(ok.success, true);
  assert.equal(ok.data.message.fr, 'Namecheap : 2 hôte(s) sur 2 à jour.');
  assert.equal(world.internet.updates.length, 4, 'sent even unchanged');
  const busy = await world.fake.action(ACTION_KEY, {});
  assert.equal(busy.success, false);
  assert.match(busy.error.fr, /réessayez dans une minute/);
  world.advance(FORCE_COOLDOWN_MS);
  world.internet.down = 'ETIMEDOUT';
  const failed = await world.fake.action(ACTION_KEY, {});
  assert.equal(failed.success, false);
  assert.equal(failed.error.fr, 'Namecheap : 2 hôte(s) non mis à jour : Namecheap injoignable.');
});

test('the action without configuration fails in red, saying what is missing', async (t) => {
  const world = await createWorld({ config: {} });
  t.after(() => world.app.stop());
  const ack = await world.fake.action(ACTION_KEY, {});
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /Aucun domaine/);
  assert.equal(world.fake.connectionStatus.connected, false);
  assert.deepEqual(world.fake.discoveredDevices, []);
  await world.fake.configUpdated({ domain: DOMAIN });
  assert.match(world.fake.connectionStatus.message.en, /No Dynamic DNS password/);
  await world.fake.configUpdated({ domain: 'not a domain', password: PASSWORD });
  assert.match(world.fake.connectionStatus.message.en, /domain is not valid/);
  await world.fake.configUpdated({ domain: DOMAIN, password: PASSWORD, hosts: '!!' });
  assert.match(world.fake.connectionStatus.message.en, /No valid host/);
  assert.equal(world.internet.updates.length, 0);
});

test('the scene action returns its outputs, and fails when nothing was updated', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const ack = await world.fake.sceneAction(SCENE_ACTION_KEY, {});
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs, { updated: 2, ip: IPV4 });
  world.advance(FORCE_COOLDOWN_MS);
  world.internet.answer = { status: 503, text: '<html>Service Unavailable</html>' };
  const failed = await world.fake.sceneAction(SCENE_ACTION_KEY, {});
  assert.equal(failed.success, false);
  assert.match(failed.error.en, /Namecheap error/);
});

test('the widget: valid content, rows per host, its button forces an update', async (t) => {
  const world = await createWorld({
    devices: [{ external_id: APEX, name: 'My domain', features: [] }],
  });
  t.after(() => world.app.stop());
  const ack = await world.fake.widgetGet(WIDGET_KEY, { settings: {}, language: 'de' });
  const content = ack.data.content;
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((component) => component.type === 'status');
  assert.deepEqual(
    status.items.map((item) => [item.label, item.value]),
    [
      ['Öffentliche IPv4', IPV4],
      ['My domain', IPV4],
      ['www.example.com', IPV4],
    ],
  );
  const hidden = await world.fake.widgetGet(WIDGET_KEY, {
    settings: { show_public_ip: false, show_update_button: false },
    language: 'en',
  });
  assert.ok(!hidden.data.content.components.some((component) => component.type === 'button'));
  assert.equal(hidden.data.content.components.find((c) => c.type === 'status').items.length, 2);
  const tap = await world.fake.widgetAction(WIDGET_KEY, WIDGET_ACTION, {}, { settings: {} });
  assert.equal(tap.success, true);
  assert.equal(world.internet.updates.length, 4);
});

test('the widget without configuration says what to do', async (t) => {
  const world = await createWorld({ config: {} });
  t.after(() => world.app.stop());
  const ack = await world.fake.widgetGet(WIDGET_KEY, { settings: {}, language: 'en' });
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  assert.match(ack.data.content.components[0].text, /No domain/);
});

test('a device added in Gladys gets every state again, and the widget a refresh', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const device = world.fake.discoveredDevices[0];
  const before = world.fake.states.length;
  const refreshes = world.fake.widgetRefreshes.length;
  await world.fake.deviceCreated(device);
  const sent = world.fake.states.slice(before).map((state) => state.device_feature_external_id);
  assert.ok(sent.includes(`${APEX}:ip`));
  assert.ok(sent.includes(`${APEX}:result`));
  assert.ok(sent.includes(`${APEX}:last_update`));
  assert.ok(world.fake.widgetRefreshes.length > refreshes);
});

test('a new configuration checks at once; a removed host is forgotten', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  await world.fake.configUpdated({ ...BASE_CONFIG, hosts: '@, *' });
  await world.timers.runAll();
  assert.deepEqual(Object.keys(world.store.data.records).sort(), [
    '_wildcard.example.com',
    'example.com',
  ]);
  assert.equal(world.internet.updates.length, 3, 'only the new host is sent');
  assert.equal(world.internet.updates[2].host, '*');
  assert.equal(world.fake.discoveredDevices[1].name, '*.example.com (Namecheap)');
});

test('"Update now" without a public address read now: red, nothing sent', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  world.internet.ipv4 = null;
  const ack = await world.fake.action(ACTION_KEY, {});
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /Public address unknown/);
  assert.equal(world.internet.updates.length, 2, 'the old address is not sent again');
});

test('a password refused for one host is not sent for the next ones', async (t) => {
  const world = await createWorld({
    config: { ...BASE_CONFIG, password: WRONG_PASSWORD, hosts: '@, www, nas' },
  });
  t.after(() => world.app.stop());
  assert.equal(world.internet.updates.length, 1);
  for (const host of ['example.com', 'www.example.com', 'nas.example.com']) {
    assert.equal(
      world.fake.lastState(`ext:test-integration:host:${host}:result`),
      'Password refused',
    );
  }
  assert.equal(events(world, TRIGGERS.UPDATE_FAILED).length, 3);
});

test('saving the configuration again retries a refused host once', async (t) => {
  const world = await createWorld({ config: { ...BASE_CONFIG, hosts: 'ghost' } });
  t.after(() => world.app.stop());
  assert.equal(world.internet.updates.length, 1);
  world.internet.records.ghost = null; // the user created the record
  await world.fake.configUpdated({ ...BASE_CONFIG, hosts: 'ghost' });
  await world.timers.runAll();
  assert.equal(world.internet.updates.length, 2);
  assert.equal(
    world.fake.lastState('ext:test-integration:host:ghost.example.com:result'),
    'Up to date',
  );
});

test('a host removed during a check is forgotten', async (t) => {
  const world = await createWorld({ check: false });
  t.after(() => world.app.stop());
  const original = world.internet.request;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  world.internet.request = async (url) => {
    if (url.includes('park-your-domain')) {
      await gate;
    }
    return original(url);
  };
  const first = world.timers.runAll();
  await new Promise((resolve) => setImmediate(resolve));
  await world.fake.configUpdated({ ...BASE_CONFIG, hosts: '@' });
  release();
  await first;
  await world.timers.runAll();
  assert.deepEqual(Object.keys(world.store.data.records), ['example.com']);
});

test('the scene action fails when one host could not be updated', async (t) => {
  const world = await createWorld({ config: { ...BASE_CONFIG, hosts: '@, ghost' } });
  t.after(() => world.app.stop());
  const ack = await world.fake.sceneAction(SCENE_ACTION_KEY, {});
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /1 host\(s\) not updated: No such Dynamic DNS record/);
});

test('the widget shows every host, up to 9, and the public address', async (t) => {
  const hosts = Array.from({ length: 9 }, (_, i) => `h${i}`);
  const internet = createFakeInternet();
  for (const host of hosts) {
    internet.records[host] = null;
  }
  const world = await createWorld({ internet, config: { ...BASE_CONFIG, hosts: hosts.join(',') } });
  t.after(() => world.app.stop());
  const ack = await world.fake.widgetGet(WIDGET_KEY, { settings: {}, language: 'en' });
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  const rows = ack.data.content.components
    .filter((component) => component.type === 'status')
    .flatMap((component) => component.items);
  assert.equal(rows.length, 10);
});

test('a restart does not retry a refused host; saving the configuration does', async (t) => {
  const first = await createWorld({ config: { ...BASE_CONFIG, hosts: 'ghost' } });
  await first.app.stop();
  const world = await createWorld({
    config: { ...BASE_CONFIG, hosts: 'ghost' },
    stored: first.store.data,
    internet: first.internet,
  });
  t.after(() => world.app.stop());
  assert.equal(world.internet.updates.length, 1, 'nothing sent at the restart');
});

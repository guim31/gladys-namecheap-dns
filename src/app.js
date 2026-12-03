// -----------------------------------------------------------------------------
// The integration: keeps the hosts of a Namecheap domain pointed at the public
// IPv4 address of the home (Namecheap Dynamic DNS).
//
// - A timer (the "Check of the public address" setting, 5 minutes by default)
//   reads the public IPv4 from IP-echo services (src/publicIp.js). Namecheap
//   is only called when a host must change: an address different from the
//   last one Namecheap accepted, a new host or password, a forced update, or
//   the retry of a failed update (2, 4, 8... minutes, one hour at most). A
//   password, domain or host Namecheap refuses is not retried before the
//   address or the configuration changes.
// - What Namecheap accepted is kept under /data, so a restart sends nothing.
// - Devices: one per host and one "Public address" (src/devices.js); the
//   states are published when they change, and every 12 hours.
// - "Update now" (action, widget button, scene action): every host, now, at
//   most once a minute.
// - Scene triggers: public address changed, host updated, update failed
//   (once per error until the host works again).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { buildDevices, buildStates, hostIds } from './devices.js';
import { ERROR_KINDS, NamecheapError, PERMANENT_KINDS, sendUpdate } from './namecheap.js';
import { httpGet } from './http.js';
import { createFailureLog } from './log.js';
import { detectAddress } from './publicIp.js';
import { Store } from './store.js';
import { REPORT_TEXT, RESULT_TEXT, STATUS_TEXT, all } from './texts.js';
import { WIDGET_ACTION, WIDGET_KEY, buildWidgetContent } from './widgets.js';

const logger = createLogger({ name: 'namecheap' });

/**
 * A failed user action: Gladys shows in red what a handler throws, in green
 * what it returns. The message is the multi-language object of the report.
 */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}

export const ACTION_KEY = 'update_now';
export const SCENE_ACTION_KEY = 'update_now';
export const TRIGGERS = {
  PUBLIC_IP_CHANGED: 'public_ip_changed',
  HOST_UPDATED: 'host_updated',
  UPDATE_FAILED: 'update_failed',
};
export const FAILURE_REASONS = Object.values(ERROR_KINDS);
// Report only: nothing was sent, the public address is not known.
const NO_ADDRESS = 'no_address';
// Errors that hold for every host of the domain (one password per domain).
const DOMAIN_WIDE_KINDS = [ERROR_KINDS.PASSWORD, ERROR_KINDS.DOMAIN, ERROR_KINDS.UNREACHABLE];

export const RETRY_FIRST_MS = 2 * 60 * 1000;
export const RETRY_MAX_MS = 60 * 60 * 1000;
export const FORCE_COOLDOWN_MS = 60 * 1000;
export const HEARTBEAT_MS = 12 * 60 * 60 * 1000;

const emptyState = () => ({ public: null, records: {}, last_check: null });

/** The persisted state, whatever the file holds. */
function restoreState(data) {
  const state = emptyState();
  state.public = typeof data?.public === 'string' ? data.public : null;
  if (data?.records && typeof data.records === 'object') {
    state.records = { ...data.records };
  }
  state.last_check = typeof data?.last_check === 'string' ? data.last_check : null;
  return state;
}

export const retryDelay = (failures) =>
  Math.min(RETRY_FIRST_MS * 2 ** Math.max(0, failures - 1), RETRY_MAX_MS);

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {object} [options] replaced by the tests
 * @param {typeof httpGet} [options.request]
 * @param {{ load(): Promise<object>, save(data: object): Promise<void>, flush(): Promise<void> }} [options.store]
 * @param {() => Date} [options.now]
 * @param {typeof setTimeout} [options.setTimer]
 * @param {typeof clearTimeout} [options.clearTimer]
 */
export function registerHandlers(gladys, options = {}) {
  const {
    request = httpGet,
    store = new Store(),
    now = () => new Date(),
    setTimer = setTimeout,
    clearTimer = clearTimeout,
  } = options;

  let config = normalizeConfig({});
  let state = emptyState();
  const loaded = store.load().then((data) => {
    state = restoreState(data);
  });
  let configured = false; // a configuration was applied at least once
  let timer = null;
  let running = null;
  let stopped = false;
  let rotation = 0; // start index of the IP-echo services, spread the load
  let lastForce = 0;
  let lastStatus = null;
  let lastDevices = null;
  let lastShown = null;

  const statusLog = createFailureLog(logger, { recovered: 'Connection status published again' });
  const publishLog = createFailureLog(logger, { recovered: 'States published again' });
  const eventLog = createFailureLog(logger, { recovered: 'Scene events published again' });
  const publicLog = createFailureLog(logger, {
    recovered: 'The public IPv4 address can be read again',
  });
  const hostLogs = new Map();
  const hostLog = (entry) => {
    if (!hostLogs.has(entry.id)) {
      hostLogs.set(
        entry.id,
        createFailureLog(logger, {
          recovered: `${entry.name}: Namecheap accepts the update again`,
        }),
      );
    }
    return hostLogs.get(entry.id);
  };

  /** The message of the connection status, null when everything works. */
  function statusMessage() {
    if (config.missing) {
      return STATUS_TEXT[config.missing];
    }
    if (config.noHost) {
      return STATUS_TEXT.noHost;
    }
    if (config.malformed > 0) {
      return STATUS_TEXT.malformed;
    }
    const records = config.entries.map((entry) => state.records[entry.id] ?? {});
    const permanent = PERMANENT_KINDS.find((kind) => records.some((r) => r.error === kind));
    if (permanent) {
      return STATUS_TEXT[permanent];
    }
    if (state.last_check && !state.public) {
      return STATUS_TEXT.noAddress;
    }
    if (records.some((record) => record.error)) {
      return STATUS_TEXT.failing;
    }
    return null;
  }

  // --- Gladys side effects, never fatal --------------------------------------

  async function publishStatus() {
    const message = statusMessage();
    const key = JSON.stringify(message);
    if (key === lastStatus || !gladys.connected) {
      return;
    }
    try {
      await (message
        ? gladys.setConnectionStatus(false, message)
        : gladys.setConnectionStatus(true));
      lastStatus = key;
      statusLog.ok();
    } catch (err) {
      statusLog.fail(`Cannot publish the connection status: ${err.message}`);
    }
  }

  async function publishDevices() {
    if (!gladys.connected) {
      return;
    }
    const devices = buildDevices(gladys, config);
    const key = JSON.stringify(devices);
    if (key === lastDevices) {
      return;
    }
    try {
      await gladys.publishDiscoveredDevices(devices);
      lastDevices = key;
    } catch (err) {
      logger.error(`Cannot publish the discovered devices: ${err.message}`);
    }
  }

  async function publishStates() {
    if (!gladys.connected) {
      return;
    }
    try {
      await gladys.publishChangedStates(buildStates(gladys, config, state), {
        heartbeat: HEARTBEAT_MS,
      });
      publishLog.ok();
    } catch (err) {
      publishLog.fail(`Cannot publish the states: ${err.message}`);
    }
  }

  async function fire(key, data) {
    if (!gladys.connected) {
      return;
    }
    try {
      await gladys.publishSceneEvent(key, data);
      eventLog.ok();
    } catch (err) {
      eventLog.fail(`Cannot publish the scene event ${key}: ${err.message}`);
    }
  }

  function refreshWidget() {
    if (gladys.connected) {
      gladys.requestWidgetRefresh(WIDGET_KEY);
    }
  }

  async function publishAll() {
    await publishDevices();
    await publishStates();
    await publishStatus();
  }

  // --- The check -------------------------------------------------------------

  /** Whether a host must be sent to Namecheap now. */
  function isDue(entry, record, address, at) {
    if (!address) {
      return false; // nothing to send: the public address is not known yet
    }
    if (record.key !== entry.hash) {
      return true; // a new host, or a new password
    }
    if (!record.error) {
      return record.ip !== address;
    }
    if (record.error_address !== address) {
      return true; // the address moved since the failure
    }
    if (PERMANENT_KINDS.includes(record.error)) {
      return false; // refused: wait for a change
    }
    return at.getTime() >= (record.retry_at ?? 0);
  }

  /** Records a failed update of a host (sent, or skipped after a domain-wide error). */
  async function recordFailure(entry, record, address, at, report, err, log) {
    const kind = err instanceof NamecheapError ? err.kind : ERROR_KINDS.SERVER;
    const answer = err instanceof NamecheapError ? err.answer : '';
    const failures = (record.key === entry.hash ? (record.failures ?? 0) : 0) + 1;
    if (record.key !== entry.hash) {
      record.notified = null; // a new host or password: a new error is news
    }
    Object.assign(record, {
      key: entry.hash,
      error: kind,
      error_text: answer,
      error_address: address,
      failures,
      retry_at: PERMANENT_KINDS.includes(kind) ? null : at.getTime() + retryDelay(failures),
    });
    log(`${entry.name}: ${err.message}`);
    report.failed.push(kind);
    if (record.notified !== kind) {
      record.notified = kind;
      await fire(TRIGGERS.UPDATE_FAILED, {
        device: hostIds(gladys, entry).device,
        name: entry.name,
        reason: kind,
        error: answer,
      });
    }
  }

  /**
   * @param {object} entry
   * @param {string|null} address the address to send, null when not known
   * @param {boolean} force
   * @param {Date} at
   * @param {object} report
   * @param {{ error: Error|null }} domain an error that holds for every host
   *   of the domain (password, domain, Namecheap unreachable): the next hosts
   *   are not sent, they get the same error.
   */
  async function syncHost(entry, address, force, at, report, domain) {
    const record = state.records[entry.id] ?? {};
    state.records[entry.id] = record;
    if (!address && force) {
      report.failed.push(NO_ADDRESS);
      return;
    }
    if (!address || (!force && !isDue(entry, record, address, at))) {
      if (record.error && record.key === entry.hash) {
        report.failed.push(record.error);
      } else if (record.ip && record.key === entry.hash) {
        report.ok += 1;
      }
      return;
    }
    const log = hostLog(entry);
    const device = hostIds(gladys, entry).device;
    if (domain.error) {
      await recordFailure(entry, record, address, at, report, domain.error, (text) =>
        logger.debug(text),
      );
      return;
    }
    try {
      const answer = await sendUpdate(entry, address, { request });
      const ip = answer.address ?? address;
      const changed = record.ip !== ip;
      Object.assign(record, {
        ip,
        result: answer.result,
        synced_at: at.toISOString(),
        key: entry.hash,
        error: null,
        error_text: null,
        error_address: null,
        failures: 0,
        retry_at: null,
        notified: null,
      });
      log.ok();
      report.ok += 1;
      logger.debug(`${entry.name}: Namecheap accepted ${ip}`);
      if (changed) {
        logger.info(`${entry.name}: Namecheap updated`);
        await fire(TRIGGERS.HOST_UPDATED, { device, name: entry.name, ip });
      }
    } catch (err) {
      if (err instanceof NamecheapError && DOMAIN_WIDE_KINDS.includes(err.kind)) {
        domain.error = err;
      }
      await recordFailure(entry, record, address, at, report, err, (text) => log.fail(text));
    }
  }

  /** Forgets the hosts no longer in the configuration. */
  function purgeRecords() {
    const ids = new Set(config.entries.map((entry) => entry.id));
    for (const id of Object.keys(state.records)) {
      if (!ids.has(id)) {
        delete state.records[id];
      }
    }
  }

  async function check(force) {
    await loaded;
    const at = now();
    const report = { ok: 0, failed: [], total: config.entries.length };
    if (config.entries.length > 0) {
      const previous = state.public;
      const detected = await detectAddress({
        family: 'ipv4',
        current: previous,
        start: rotation,
        request,
      });
      rotation += 1;
      if (detected.reachable) {
        publicLog.ok();
      } else {
        publicLog.fail('Cannot read the public IPv4 address (no service answered)');
      }
      if (detected.confirmed && detected.address !== previous) {
        state.public = detected.address;
        if (previous) {
          logger.info('The public IPv4 address changed');
          await fire(TRIGGERS.PUBLIC_IP_CHANGED, { ip: detected.address, previous_ip: previous });
        } else {
          logger.info('Public IPv4 address found');
        }
      }
      // A forced update never sends an address it could not confirm now.
      const address = force && !detected.confirmed ? null : state.public;
      const domain = { error: null };
      for (const entry of config.entries) {
        await syncHost(entry, address, force, at, report, domain);
      }
      state.last_check = at.toISOString();
    }
    // The configuration may have changed during the check.
    purgeRecords();
    await store.save(state);
    await publishAll();
    // The widget shows the time of the last check, but its TTL covers that:
    // a refresh only when something else changed.
    const shown = JSON.stringify({ ...state, last_check: null });
    if (force || shown !== lastShown) {
      lastShown = shown;
      refreshWidget();
    }
    return report;
  }

  function run(force = false) {
    // One check at a time: a second one waits for the first.
    const next = (running ?? Promise.resolve()).then(() => check(force));
    const tracked = next
      .catch(() => {})
      .finally(() => {
        if (running === tracked) {
          running = null;
        }
      });
    running = tracked;
    return next;
  }

  function schedule(delay) {
    if (timer) {
      clearTimer(timer);
    }
    timer = null;
    if (stopped) {
      return;
    }
    timer = setTimer(async () => {
      timer = null;
      try {
        await run();
      } catch (err) {
        logger.error(`Check failed: ${err.message}`);
      }
      schedule(config.interval_ms);
    }, delay);
  }

  async function applyConfig(raw) {
    await loaded;
    const previous = JSON.stringify(config);
    config = normalizeConfig(raw);
    purgeRecords();
    // Saving the configuration (not a restart) retries the refused hosts
    // once: the user may have fixed the record or the domain at Namecheap.
    if (configured) {
      for (const record of Object.values(state.records)) {
        if (PERMANENT_KINDS.includes(record.error)) {
          record.error_address = null;
        }
      }
    }
    if (!configured || JSON.stringify(config) !== previous) {
      logger.info(
        `${config.entries.length} Namecheap host(s) configured` +
          (config.malformed ? `, ${config.malformed} host(s) ignored` : ''),
      );
    }
    configured = true;
    await publishAll();
    refreshWidget();
    schedule(0);
  }

  /** "Update now": every host, at most once a minute. */
  async function forceUpdate() {
    await loaded;
    const missing = statusMessage();
    if (config.entries.length === 0) {
      throw new ActionFailure(missing ?? STATUS_TEXT.noHost);
    }
    const at = now().getTime();
    if (at - lastForce < FORCE_COOLDOWN_MS) {
      throw new ActionFailure(all((lang) => REPORT_TEXT[lang].busy));
    }
    lastForce = at;
    logger.info('Update requested');
    try {
      return await run(true);
    } catch (err) {
      logger.error(`Update failed: ${err.message}`);
      throw new ActionFailure(STATUS_TEXT.unexpected);
    } finally {
      schedule(config.interval_ms);
    }
  }

  function reportText(report) {
    if (report.failed.length > 0) {
      const reason = report.failed[0];
      return {
        ok: false,
        text: all((lang) =>
          REPORT_TEXT[lang].failed(report.failed.length, RESULT_TEXT[reason][lang]),
        ),
      };
    }
    return { ok: true, text: all((lang) => REPORT_TEXT[lang].done(report.ok, report.total)) };
  }

  async function updateAction() {
    const { ok, text } = reportText(await forceUpdate());
    if (!ok) {
      throw new ActionFailure(text);
    }
    return text;
  }

  // --- Handlers --------------------------------------------------------------

  gladys.on('connected', async () => {
    if (!configured) {
      await applyConfig(gladys.config);
      return;
    }
    lastStatus = null;
    lastDevices = null;
    await publishAll();
  });

  gladys.onConfigUpdated((raw) => applyConfig(raw));

  gladys.onDeviceCreated(async () => {
    await publishStates();
    refreshWidget();
  });
  gladys.onDeviceUpdated(async () => refreshWidget());
  gladys.onDeviceDeleted(async () => refreshWidget());

  gladys.onAction(ACTION_KEY, () => updateAction());

  gladys.onSceneAction(SCENE_ACTION_KEY, async () => {
    const report = await forceUpdate();
    if (report.failed.length > 0) {
      throw new ActionFailure(reportText(report).text);
    }
    return { updated: report.ok, ip: state.public ?? '' };
  });

  gladys.onWidgetGet(WIDGET_KEY, async ({ settings, language }) => {
    await loaded;
    return buildWidgetContent(gladys, config, state, { settings, language });
  });

  gladys.onWidgetAction(WIDGET_KEY, async (actionKey) => {
    if (actionKey !== WIDGET_ACTION) {
      throw new Error(`Unknown widget action ${actionKey}`);
    }
    return updateAction();
  });

  return {
    /** Runs one check now (tests). */
    check: () => run(),
    get state() {
      return state;
    },
    get config() {
      return config;
    },
    async stop() {
      stopped = true;
      if (timer) {
        clearTimer(timer);
        timer = null;
      }
      await running?.catch(() => {});
      await store.flush();
    },
  };
}

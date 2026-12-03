// -----------------------------------------------------------------------------
// The devices offered on the Discovery screen:
//
// - one per host of the configuration, "<full name> (Namecheap)", with three
//   read-only texts: `ip` (the last address Namecheap accepted), `result` (up
//   to date, or the last error) and `last_update` (when Namecheap last
//   accepted it, in the time zone of Gladys);
// - one "Public address (Namecheap)" device with the public IPv4 of the home.
//
// External ids: `host:<full name>` (wildcard spelled `_wildcard`) and
// `public:home`, stable for life. `should_poll` stays false: the integration
// reads the public address on its own timer (CLAUDE.md, "Polling").
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { NAMES, RESULT_TEXT, formatDate, pick } from './texts.js';

export const DEVICE_TYPES = { HOST: 'host', PUBLIC: 'public' };
export const PUBLIC_ID = 'home';
export const FEATURES = {
  IP: 'ip',
  RESULT: 'result',
  LAST_UPDATE: 'last_update',
  IPV4: 'ipv4',
};

const text = (name, externalId) => ({
  name,
  external_id: externalId,
  category: DEVICE_FEATURE_CATEGORIES.TEXT,
  type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
  read_only: true,
  has_feedback: false,
  keep_history: true,
  min: 0,
  max: 0,
});

export const hostIds = (gladys, entry) => gladys.externalIds(DEVICE_TYPES.HOST, entry.id);
export const publicIds = (gladys) => gladys.externalIds(DEVICE_TYPES.PUBLIC, PUBLIC_ID);

/** The result code of a host: an error kind, a result, or pending. */
export const resultOf = (record) => record?.error ?? record?.result ?? 'pending';

/**
 * @param {object} gladys
 * @param {object} config normalized (src/config.js)
 */
export function buildDevices(gladys, config) {
  const { language } = config;
  const devices = config.entries.map((entry) => {
    const ids = hostIds(gladys, entry);
    return {
      name: `${entry.name} (Namecheap)`,
      external_id: ids.device,
      model: 'Namecheap Dynamic DNS',
      should_poll: false,
      features: [
        text(pick(NAMES.ip, language), ids.feature(FEATURES.IP)),
        text(pick(NAMES.result, language), ids.feature(FEATURES.RESULT)),
        text(pick(NAMES.lastUpdate, language), ids.feature(FEATURES.LAST_UPDATE)),
      ],
    };
  });
  if (devices.length > 0) {
    const ids = publicIds(gladys);
    devices.push({
      name: pick(NAMES.publicDevice, language),
      external_id: ids.device,
      model: 'Namecheap Dynamic DNS',
      should_poll: false,
      features: [text(pick(NAMES.publicIpv4, language), ids.feature(FEATURES.IPV4))],
    });
  }
  return devices;
}

/** The states of every device; a value not known yet is left out. */
export function buildStates(gladys, config, state) {
  const { language } = config;
  const states = [];
  const add = (id, value) => {
    if (value) {
      states.push({ device_feature_external_id: id, text: String(value) });
    }
  };
  for (const entry of config.entries) {
    const ids = hostIds(gladys, entry);
    const record = state.records[entry.id];
    add(ids.feature(FEATURES.IP), record?.ip);
    add(ids.feature(FEATURES.RESULT), pick(RESULT_TEXT[resultOf(record)], language));
    add(
      ids.feature(FEATURES.LAST_UPDATE),
      record?.synced_at ? formatDate(new Date(record.synced_at)) : null,
    );
  }
  if (config.entries.length > 0) {
    add(publicIds(gladys).feature(FEATURES.IPV4), state.public);
  }
  return states;
}

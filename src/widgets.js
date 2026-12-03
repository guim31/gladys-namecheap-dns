// -----------------------------------------------------------------------------
// The "Namecheap Dynamic DNS" dashboard widget: the public address of the
// home, one row per host (its address when up to date, the error otherwise), the
// time of the last check, and an "Update now" button. Each optional block has
// a setting to hide it.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { ERROR_KINDS, RESULTS } from './namecheap.js';
import { hostIds, resultOf } from './devices.js';
import { RESULT_TEXT, formatDate, pick } from './texts.js';

export const WIDGET_KEY = 'status';
export const WIDGET_ACTION = 'update_now';
export const MAX_ROWS = 10;

export const TEXT = {
  publicIpv4: {
    en: 'Public IPv4',
    fr: 'IPv4 publique',
    de: 'Öffentliche IPv4',
    es: 'IPv4 pública',
  },
  unknown: { en: 'Unknown', fr: 'Inconnue', de: 'Unbekannt', es: 'Desconocida' },
  update: {
    en: 'Update now',
    fr: 'Mettre à jour',
    de: 'Jetzt aktualisieren',
    es: 'Actualizar ahora',
  },
  checked: {
    en: 'Last check: {time}',
    fr: 'Dernier contrôle : {time}',
    de: 'Letzte Prüfung: {time}',
    es: 'Última comprobación: {time}',
  },
  empty: {
    en: 'No host: enter the domain and its Dynamic DNS password.',
    fr: 'Aucun hôte : saisissez le domaine et son mot de passe Dynamic DNS.',
    de: 'Kein Host: Gib die Domain und ihr Dynamic-DNS-Passwort ein.',
    es: 'Ningún host: introduzca el dominio y su contraseña Dynamic DNS.',
  },
};

const COLORS = {
  [RESULTS.UPDATED]: WIDGET_COLORS.SUCCESS,
  pending: WIDGET_COLORS.NEUTRAL,
  [ERROR_KINDS.SERVER]: WIDGET_COLORS.WARNING,
  [ERROR_KINDS.UNREACHABLE]: WIDGET_COLORS.WARNING,
};

const enabled = (value) => value !== false && value !== 'false';

/**
 * @param {object} gladys
 * @param {object} config normalized
 * @param {object} state persisted state
 * @param {{ settings?: object, language?: string }} request
 */
export function buildWidgetContent(gladys, config, state, { settings = {}, language } = {}) {
  const lang = language ?? config.language;
  if (config.entries.length === 0) {
    return { ttl_seconds: 300, components: [{ type: 'text', text: pick(TEXT.empty, lang) }] };
  }
  const items = [];
  if (enabled(settings.show_public_ip)) {
    items.push({
      label: pick(TEXT.publicIpv4, lang),
      value: state.public ?? pick(TEXT.unknown, lang),
      icon: 'globe',
      color: state.public ? WIDGET_COLORS.INFO : WIDGET_COLORS.WARNING,
    });
  }
  const names = new Map((gladys.devices ?? []).map((device) => [device.external_id, device.name]));
  for (const entry of config.entries) {
    const record = state.records[entry.id];
    const result = resultOf(record);
    const ok = result === RESULTS.UPDATED;
    items.push({
      label: names.get(hostIds(gladys, entry).device) ?? entry.name,
      value: ok && record?.ip ? record.ip : pick(RESULT_TEXT[result], lang),
      color: COLORS[result] ?? WIDGET_COLORS.DANGER,
    });
  }
  const components = [{ type: 'status', items: items.slice(0, MAX_ROWS) }];
  if (state.last_check) {
    components.unshift({
      type: 'text',
      variant: 'caption',
      text: pick(TEXT.checked, lang).replace('{time}', formatDate(new Date(state.last_check))),
    });
  }
  if (enabled(settings.show_update_button)) {
    components.push({
      type: 'button',
      label: pick(TEXT.update, lang),
      icon: 'refresh-cw',
      style: 'secondary',
      action: { key: WIDGET_ACTION },
    });
  }
  return { ttl_seconds: 60, components };
}

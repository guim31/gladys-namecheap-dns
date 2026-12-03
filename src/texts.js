// -----------------------------------------------------------------------------
// Texts the integration sends to Gladys: device and feature names, the result
// of a host, the connection status, the reports of the "Update now" action.
// Four languages, the four of the Gladys interface; German says "du", Spanish
// "usted". test/i18n.test.js checks every table.
// -----------------------------------------------------------------------------

import { LANGUAGES } from './config.js';
import { ERROR_KINDS, RESULTS } from './namecheap.js';

export const LANGUAGE_FALLBACK = 'en';

export const pick = (text, language) => text[language] ?? text[LANGUAGE_FALLBACK];

/** A multi-language object built by a function of the language. */
export const all = (render) => Object.fromEntries(LANGUAGES.map((lang) => [lang, render(lang)]));

// Feature names (frozen at creation in Gladys) and device names.
export const NAMES = {
  publicDevice: {
    en: 'Public address (Namecheap)',
    fr: 'Adresse publique (Namecheap)',
    de: 'Öffentliche Adresse (Namecheap)',
    es: 'Dirección pública (Namecheap)',
  },
  publicIpv4: {
    en: 'Public IPv4',
    fr: 'IPv4 publique',
    de: 'Öffentliche IPv4',
    es: 'IPv4 pública',
  },
  ip: {
    en: 'Last address sent',
    fr: 'Dernière adresse envoyée',
    de: 'Zuletzt gesendete Adresse',
    es: 'Última dirección enviada',
  },
  result: {
    en: 'Last result',
    fr: 'Dernier résultat',
    de: 'Letztes Ergebnis',
    es: 'Último resultado',
  },
  lastUpdate: {
    en: 'Last update',
    fr: 'Dernière mise à jour',
    de: 'Letzte Aktualisierung',
    es: 'Última actualización',
  },
};

// The result of a host, as the "Last result" feature and the widget show it.
export const RESULT_TEXT = {
  [RESULTS.UPDATED]: {
    en: 'Up to date',
    fr: 'À jour',
    de: 'Aktuell',
    es: 'Al día',
  },
  no_address: {
    en: 'Public address unknown',
    fr: 'Adresse publique inconnue',
    de: 'Öffentliche Adresse unbekannt',
    es: 'Dirección pública desconocida',
  },
  pending: {
    en: 'Waiting',
    fr: 'En attente',
    de: 'Wartet',
    es: 'En espera',
  },
  [ERROR_KINDS.PASSWORD]: {
    en: 'Password refused',
    fr: 'Mot de passe refusé',
    de: 'Passwort abgelehnt',
    es: 'Contraseña rechazada',
  },
  [ERROR_KINDS.DOMAIN]: {
    en: 'Domain not found',
    fr: 'Domaine introuvable',
    de: 'Domain nicht gefunden',
    es: 'Dominio no encontrado',
  },
  [ERROR_KINDS.HOST]: {
    en: 'No such Dynamic DNS record',
    fr: 'Enregistrement Dynamic DNS absent',
    de: 'Kein solcher Dynamic-DNS-Eintrag',
    es: 'Registro Dynamic DNS inexistente',
  },
  [ERROR_KINDS.REFUSED]: {
    en: 'Refused by Namecheap',
    fr: 'Refusé par Namecheap',
    de: 'Von Namecheap abgelehnt',
    es: 'Rechazado por Namecheap',
  },
  [ERROR_KINDS.SERVER]: {
    en: 'Namecheap error',
    fr: 'Erreur de Namecheap',
    de: 'Namecheap-Fehler',
    es: 'Error de Namecheap',
  },
  [ERROR_KINDS.UNREACHABLE]: {
    en: 'Namecheap unreachable',
    fr: 'Namecheap injoignable',
    de: 'Namecheap nicht erreichbar',
    es: 'Namecheap inaccesible',
  },
};

// The connection status of the Configuration screen, and the failures of the
// actions (src/app.js).
export const STATUS_TEXT = {
  noDomain: {
    en: 'No domain: enter the domain registered at Namecheap (example.com).',
    fr: 'Aucun domaine : saisissez le domaine enregistré chez Namecheap (exemple.fr).',
    de: 'Keine Domain: Gib die bei Namecheap registrierte Domain ein (example.com).',
    es: 'Ningún dominio: introduzca el dominio registrado en Namecheap (ejemplo.es).',
  },
  badDomain: {
    en: 'The domain is not valid: write only the name, like example.com.',
    fr: "Le domaine n'est pas valide : écrivez seulement le nom, comme exemple.fr.",
    de: 'Die Domain ist ungültig: Schreib nur den Namen, wie example.com.',
    es: 'El dominio no es válido: escriba solo el nombre, como ejemplo.es.',
  },
  noPassword: {
    en: 'No Dynamic DNS password: copy it from Advanced DNS in the Namecheap dashboard.',
    fr: 'Aucun mot de passe Dynamic DNS : copiez-le depuis Advanced DNS dans le tableau de bord Namecheap.',
    de: 'Kein Dynamic-DNS-Passwort: Kopiere es aus Advanced DNS im Namecheap-Dashboard.',
    es: 'Ninguna contraseña Dynamic DNS: cópiela desde Advanced DNS en el panel de Namecheap.',
  },
  noHost: {
    en: 'No valid host: write @ for the domain itself, www, * or a subdomain.',
    fr: 'Aucun hôte valide : écrivez @ pour le domaine lui-même, www, * ou un sous-domaine.',
    de: 'Kein gültiger Host: Schreib @ für die Domain selbst, www, * oder eine Subdomain.',
    es: 'Ningún host válido: escriba @ para el propio dominio, www, * o un subdominio.',
  },
  malformed: {
    en: 'A host is not valid, or beyond the 9 allowed, and is ignored: check the configuration.',
    fr: "Un hôte n'est pas valide, ou dépasse les 9 permis, et est ignoré : vérifiez la configuration.",
    de: 'Ein Host ist ungültig oder überschreitet die erlaubten 9 und wird ignoriert: Prüfe die Konfiguration.',
    es: 'Un host no es válido, o supera los 9 permitidos, y se ignora: revise la configuración.',
  },
  unexpected: {
    en: 'The update failed because of an unexpected error: see the logs.',
    fr: "La mise à jour a échoué à cause d'une erreur inattendue : voir les logs.",
    de: 'Das Update ist wegen eines unerwarteten Fehlers fehlgeschlagen: Sieh in den Protokollen nach.',
    es: 'La actualización ha fallado por un error inesperado: consulte los registros.',
  },
  [ERROR_KINDS.PASSWORD]: {
    en: 'Namecheap refuses the password: copy the Dynamic DNS password of the domain again.',
    fr: 'Namecheap refuse le mot de passe : recopiez le mot de passe Dynamic DNS du domaine.',
    de: 'Namecheap lehnt das Passwort ab: Kopiere das Dynamic-DNS-Passwort der Domain erneut.',
    es: 'Namecheap rechaza la contraseña: copie de nuevo la contraseña Dynamic DNS del dominio.',
  },
  [ERROR_KINDS.DOMAIN]: {
    en: 'Namecheap does not find the domain: check its spelling and that it uses Namecheap DNS.',
    fr: "Namecheap ne trouve pas le domaine : vérifiez son orthographe et qu'il utilise les DNS de Namecheap.",
    de: 'Namecheap findet die Domain nicht: Prüfe die Schreibweise und ob sie die DNS von Namecheap nutzt.',
    es: 'Namecheap no encuentra el dominio: compruebe su ortografía y que use los DNS de Namecheap.',
  },
  [ERROR_KINDS.HOST]: {
    en: 'A host has no A + Dynamic DNS record at Namecheap: create it in Advanced DNS.',
    fr: "Un hôte n'a pas d'enregistrement A + Dynamic DNS chez Namecheap : créez-le dans Advanced DNS.",
    de: 'Ein Host hat bei Namecheap keinen A + Dynamic DNS Record: Lege ihn in Advanced DNS an.',
    es: 'Un host no tiene registro A + Dynamic DNS en Namecheap: créelo en Advanced DNS.',
  },
  failing: {
    en: 'A Namecheap update failed: it will be retried, see the logs.',
    fr: 'Une mise à jour Namecheap a échoué : elle sera retentée, voir les logs.',
    de: 'Ein Namecheap-Update ist fehlgeschlagen: Es wird wiederholt, sieh in den Protokollen nach.',
    es: 'Una actualización de Namecheap ha fallado: se reintentará, consulte los registros.',
  },
  noAddress: {
    en: 'The public address cannot be read: check the internet connection of Gladys.',
    fr: "L'adresse publique ne peut pas être lue : vérifiez la connexion internet de Gladys.",
    de: 'Die öffentliche Adresse kann nicht gelesen werden: Prüfe die Internetverbindung von Gladys.',
    es: 'No se puede leer la dirección pública: compruebe la conexión a internet de Gladys.',
  },
};

// The "Update now" report (action, widget toast, scene action error).
export const REPORT_TEXT = {
  en: {
    done: (ok, total) => `Namecheap: ${ok} of ${total} host(s) up to date.`,
    failed: (failed, reason) => `Namecheap: ${failed} host(s) not updated: ${reason}.`,
    busy: 'Namecheap: an update was just sent, try again in a minute.',
  },
  fr: {
    done: (ok, total) => `Namecheap : ${ok} hôte(s) sur ${total} à jour.`,
    failed: (failed, reason) => `Namecheap : ${failed} hôte(s) non mis à jour : ${reason}.`,
    busy: 'Namecheap : une mise à jour vient de partir, réessayez dans une minute.',
  },
  de: {
    done: (ok, total) => `Namecheap: ${ok} von ${total} Host(s) aktuell.`,
    failed: (failed, reason) => `Namecheap: ${failed} Host(s) nicht aktualisiert: ${reason}.`,
    busy: 'Namecheap: Gerade wurde ein Update gesendet, versuche es in einer Minute erneut.',
  },
  es: {
    done: (ok, total) => `Namecheap: ${ok} de ${total} host(s) al día.`,
    failed: (failed, reason) => `Namecheap: ${failed} host(s) sin actualizar: ${reason}.`,
    busy: 'Namecheap: se acaba de enviar una actualización, inténtelo dentro de un minuto.',
  },
};

/** "2026-12-03 14:05", in the time zone of Gladys (TZ). */
export function formatDate(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

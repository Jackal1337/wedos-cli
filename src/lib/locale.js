/**
 * Czech locale utilities for WEDOS CLI
 */

const TIMEZONE = 'Europe/Prague';

/**
 * Format date in Czech format (DD.MM.YYYY)
 */
export function formatDate(date) {
  if (!date) return '-';

  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) {
    // Try parsing YYYY-MM-DD format
    if (typeof date === 'string' && date.match(/^\d{4}-\d{2}-\d{2}/)) {
      const [year, month, day] = date.split(/[-T]/);
      return `${day}.${month}.${year}`;
    }
    return date; // Return as-is if can't parse
  }

  return d.toLocaleDateString('cs-CZ', { timeZone: TIMEZONE });
}

/**
 * Format datetime in Czech format (DD.MM.YYYY HH:mm)
 */
export function formatDateTime(date) {
  if (!date) return '-';

  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return date;

  return d.toLocaleString('cs-CZ', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Format timestamp to Czech datetime
 */
export function formatTimestamp(timestamp) {
  if (!timestamp) return '-';
  const d = new Date(timestamp * 1000);
  return formatDateTime(d);
}

/**
 * Get current time in Prague timezone
 */
export function getPragueTime() {
  return new Date().toLocaleString('cs-CZ', { timeZone: TIMEZONE });
}

/**
 * Response code translations
 */
export const RESPONSE_MESSAGES = {
  1000: 'OK',
  1001: 'Čeká na zpracování (asynchronní operace)',
  1300: 'Žádné čekající notifikace',
  2000: 'Chyba parsování požadavku',
  2009: 'Neplatný požadavek - prázdný požadavek',
  2051: 'Přístup z této IP adresy není povolen',
  2201: 'Nepodporovaná TLD',
  2202: 'Neplatný název domény',
  2203: 'Neplatná perioda',
  3002: 'Nedostatečný kredit',
  3201: 'Doména je již zaregistrována',
  3204: 'Doména je v karanténě',
  3205: 'Doména je rezervována',
  3206: 'Doména je blokována',
  3209: 'Nepodařilo se odeslat AUTH-ID',
  3217: 'Připojení k registru selhalo',
  3218: 'Transfer není možný',
  3222: 'Nepodařilo se získat informace o doméně',
  3229: 'Chyba při načítání kontaktu',
  3231: 'Kontakt již existuje',
  3238: 'Chyba autorizace',
  3305: 'Doména je uzamčena pro úpravy',
  5001: 'Interní chyba serveru',
};

/**
 * Status translations
 */
export const STATUS_LABELS = {
  active: 'aktivní',
  expired: 'expirovaná',
  deleted: 'smazaná',
  pending: 'čekající',
  available: 'volná',
  registered: 'zaregistrovaná',
  quarantine: 'karanténa',
  reserved: 'rezervovaná',
  blocked: 'blokovaná',
  unknown: 'neznámý',
};

/**
 * Get Czech status label
 */
export function getStatusLabel(status) {
  if (!status) return STATUS_LABELS.unknown;
  return STATUS_LABELS[status.toLowerCase()] || status;
}

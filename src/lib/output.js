import chalk from 'chalk';
import boxen from 'boxen';
import { getConfig } from './config.js';
import { isSuccess } from './wapi.js';
import { formatDate, formatDateTime, RESPONSE_MESSAGES, getStatusLabel } from './locale.js';
import {
  createTable,
  printApiStatus,
  printDomainCard,
  printDomainCheck,
  printSuccessBox,
  printErrorBox,
  printInfoBox,
  printWarningBox,
  printHeader,
  formatDnsType,
  wedosGradient,
} from './ui.js';

/**
 * Format API response for output
 */
export function formatResponse(response, options = {}) {
  const config = getConfig();
  const format = options.format || config.outputFormat;

  if (format === 'json') {
    console.log(JSON.stringify(response, null, 2));
    return;
  }

  const code = parseInt(response.code);
  const success = isSuccess(code);
  const message = RESPONSE_MESSAGES[code] || response.result || (success ? 'OK' : 'Chyba');

  printApiStatus(code, message, response.svTRID);

  if (response.data && Object.keys(response.data).length > 0) {
    formatData(response.data, options);
  }
}

/**
 * Format data object for display
 */
export function formatData(data, options = {}) {
  const config = getConfig();
  const format = options.format || config.outputFormat;

  if (format === 'json') {
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  // Handle array of domains
  if (data.domain && Array.isArray(data.domain)) {
    printHeader('Seznam domén', '🌐');

    const table = createTable(['Doména', 'Stav', 'Expirace', 'Vlastník']);

    for (const domain of data.domain) {
      table.push([
        chalk.white.bold(domain.name || '-'),
        formatStatusBadge(domain.status),
        formatDate(domain.expiration),
        domain.owner || '-',
      ]);
    }

    console.log(table.toString());
    console.log(chalk.gray(`\n  📊 Celkem: ${data.domain.length} doména(y)`));
    return;
  }

  // Handle single domain info
  if (data.name && (data.status || data.expiration)) {
    printDomainCard(data);
    return;
  }

  // Handle DNS records
  if (data.row) {
    const records = Array.isArray(data.row) ? data.row : [data.row];
    printHeader('DNS záznamy', '📋');

    const table = createTable(['ID', 'Název', 'Typ', 'TTL', 'Data']);

    for (const row of records) {
      table.push([
        chalk.gray(row.ID || row.id || '-'),
        chalk.white(row.name || '@'),
        formatDnsType(row.rdtype || row.type),
        chalk.yellow(row.ttl || '-'),
        truncate(row.rdata || '-', 45),
      ]);
    }

    console.log(table.toString());
    console.log(chalk.gray(`\n  📊 Celkem: ${records.length} záznam(ů)`));
    return;
  }

  // Handle domain check results (multiple domains)
  if (typeof data === 'object' && !Array.isArray(data)) {
    // Check if this looks like domain availability data
    const firstValue = Object.values(data)[0];
    if (firstValue && typeof firstValue === 'object' && 'avail' in firstValue) {
      printHeader('Dostupnost domén', '🔍');
      console.log('');

      for (const [domain, info] of Object.entries(data)) {
        const available = info.avail === '1' || info.avail === 1;
        printDomainCheck(domain, available, info.reason);
      }
      console.log('');
      return;
    }

    // Generic object display
    console.log('');
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'object' && value !== null) {
        console.log(chalk.cyan.bold(`  ${key}:`));
        for (const [k, v] of Object.entries(value)) {
          console.log(`    ${chalk.gray(k)}: ${chalk.white(v)}`);
        }
      } else {
        console.log(`  ${chalk.cyan(key)}: ${chalk.white(value)}`);
      }
    }
  }
}

function formatStatusBadge(status) {
  const statusConfig = {
    active: { bg: 'bgGreen', fg: 'black', label: ' AKTIVNÍ ' },
    expired: { bg: 'bgRed', fg: 'white', label: ' EXPIROVANÁ ' },
    deleted: { bg: 'bgGray', fg: 'white', label: ' SMAZANÁ ' },
    pending: { bg: 'bgYellow', fg: 'black', label: ' ČEKAJÍCÍ ' },
  };

  const config = statusConfig[status?.toLowerCase()] || { bg: 'bgWhite', fg: 'black', label: ` ${status || '?'} ` };
  return chalk[config.bg][config.fg](config.label);
}

function truncate(str, len) {
  if (!str) return '-';
  return str.length > len ? str.substring(0, len - 3) + '...' : str;
}

/**
 * Print error
 */
export function printError(error) {
  const message = error.message || error;
  const czechMessage = RESPONSE_MESSAGES[error.code] || message;
  printErrorBox(czechMessage);
}

/**
 * Print success
 */
export function printSuccess(message) {
  console.log(chalk.green(`  ✓ ${message}`));
}

/**
 * Print info
 */
export function printInfo(message) {
  console.log(chalk.cyan(`  ℹ ${message}`));
}

/**
 * Print warning
 */
export function printWarning(message) {
  console.log(chalk.yellow(`  ⚠ ${message}`));
}

// Re-export UI components for direct use
export {
  printSuccessBox,
  printErrorBox,
  printInfoBox,
  printWarningBox,
  printHeader,
  createTable,
  printDomainCard,
  printDomainCheck,
};

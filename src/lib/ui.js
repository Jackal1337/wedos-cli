import chalk from 'chalk';
import boxen from 'boxen';
import gradient from 'gradient-string';
import figlet from 'figlet';
import Table from 'cli-table3';

// Custom gradient for WEDOS brand colors (blue/cyan theme)
const wedosGradient = gradient(['#0066cc', '#00ccff', '#00ffcc']);
const successGradient = gradient(['#00cc66', '#00ff99']);
const errorGradient = gradient(['#ff3366', '#ff6699']);
const warningGradient = gradient(['#ffcc00', '#ff9900']);

/**
 * Print WEDOS CLI banner
 */
export function printBanner() {
  const banner = figlet.textSync('WEDOS', {
    font: 'Small',
    horizontalLayout: 'default',
  });

  console.log('');
  console.log(wedosGradient(banner));
  console.log(chalk.gray('  ─────────────────────────────────────'));
  console.log(chalk.gray('  CLI pro správu domén a DNS │ v1.0.0'));
  console.log('');
}

/**
 * Print a styled header
 */
export function printHeader(text, icon = '◆') {
  const line = '─'.repeat(Math.max(40, text.length + 4));
  console.log('');
  console.log(wedosGradient(`${icon} ${text}`));
  console.log(chalk.gray(line));
}

/**
 * Print success box
 */
export function printSuccessBox(title, content = null) {
  const message = content ? `${title}\n\n${chalk.gray(content)}` : title;
  console.log('');
  console.log(boxen(successGradient('✓ ') + chalk.green(message), {
    padding: { top: 0, bottom: 0, left: 1, right: 1 },
    borderStyle: 'round',
    borderColor: 'green',
  }));
}

/**
 * Print error box
 */
export function printErrorBox(title, content = null) {
  const message = content ? `${title}\n\n${chalk.gray(content)}` : title;
  console.log('');
  console.log(boxen(errorGradient('✗ ') + chalk.red(message), {
    padding: { top: 0, bottom: 0, left: 1, right: 1 },
    borderStyle: 'round',
    borderColor: 'red',
  }));
}

/**
 * Print info box
 */
export function printInfoBox(title, content = null) {
  const message = content ? `${title}\n\n${chalk.white(content)}` : title;
  console.log('');
  console.log(boxen(wedosGradient('ℹ ') + chalk.cyan(message), {
    padding: { top: 0, bottom: 0, left: 1, right: 1 },
    borderStyle: 'round',
    borderColor: 'cyan',
  }));
}

/**
 * Print warning box
 */
export function printWarningBox(title, content = null) {
  const message = content ? `${title}\n\n${chalk.gray(content)}` : title;
  console.log('');
  console.log(boxen(warningGradient('⚠ ') + chalk.yellow(message), {
    padding: { top: 0, bottom: 0, left: 1, right: 1 },
    borderStyle: 'round',
    borderColor: 'yellow',
  }));
}

/**
 * Create a styled table
 */
export function createTable(headers, options = {}) {
  const styledHeaders = headers.map(h => chalk.cyan.bold(h));

  return new Table({
    head: styledHeaders,
    chars: {
      'top': '─', 'top-mid': '┬', 'top-left': '╭', 'top-right': '╮',
      'bottom': '─', 'bottom-mid': '┴', 'bottom-left': '╰', 'bottom-right': '╯',
      'left': '│', 'left-mid': '├', 'mid': '─', 'mid-mid': '┼',
      'right': '│', 'right-mid': '┤', 'middle': '│'
    },
    style: {
      head: [],
      border: ['gray'],
      ...options.style
    },
    ...options
  });
}

/**
 * Print domain availability result
 */
export function printDomainCheck(domain, available, reason = null) {
  const icon = available ? chalk.green('●') : chalk.red('●');
  const status = available ? chalk.green.bold('VOLNÁ') : chalk.red.bold('OBSAZENÁ');
  const domainStyled = chalk.white.bold(domain);

  let line = `  ${icon}  ${domainStyled}  →  ${status}`;
  if (reason && !available) {
    line += chalk.gray(` (${reason})`);
  }
  console.log(line);
}

/**
 * Print key-value pair
 */
export function printKeyValue(key, value, indent = 2) {
  const spaces = ' '.repeat(indent);
  console.log(`${spaces}${chalk.cyan(key + ':')} ${chalk.white(value || '-')}`);
}

/**
 * Print section divider
 */
export function printDivider(char = '─', length = 50) {
  console.log(chalk.gray(char.repeat(length)));
}

/**
 * Print domain info card
 */
export function printDomainCard(domain) {
  const statusColors = {
    active: chalk.green,
    expired: chalk.red,
    deleted: chalk.gray,
    pending: chalk.yellow,
  };

  const statusFn = statusColors[domain.status?.toLowerCase()] || chalk.white;
  const statusIcon = domain.status?.toLowerCase() === 'active' ? '●' : '○';

  const content = [
    `${chalk.cyan.bold('Doména:')}     ${chalk.white.bold(domain.name)}`,
    `${chalk.cyan.bold('Stav:')}       ${statusFn(statusIcon + ' ' + (domain.status || 'neznámý'))}`,
    `${chalk.cyan.bold('Expirace:')}   ${chalk.white(domain.expiration || '-')}`,
    domain.owner ? `${chalk.cyan.bold('Vlastník:')}   ${chalk.white(domain.owner)}` : null,
    domain.nsset ? `${chalk.cyan.bold('NSSET:')}      ${chalk.white(domain.nsset)}` : null,
  ].filter(Boolean).join('\n');

  console.log('');
  console.log(boxen(content, {
    padding: 1,
    borderStyle: 'round',
    borderColor: domain.status?.toLowerCase() === 'active' ? 'green' : 'yellow',
    title: '🌐 Detail domény',
    titleAlignment: 'center',
  }));
}

/**
 * Print DNS record row with nice formatting
 */
export function formatDnsType(type) {
  const typeColors = {
    'A': chalk.green,
    'AAAA': chalk.green,
    'CNAME': chalk.blue,
    'MX': chalk.magenta,
    'TXT': chalk.yellow,
    'NS': chalk.cyan,
    'SOA': chalk.gray,
    'SRV': chalk.red,
    'CAA': chalk.white,
  };

  const colorFn = typeColors[type?.toUpperCase()] || chalk.white;
  return colorFn.bold(type || '-');
}

/**
 * Print config card
 */
export function printConfigCard(config) {
  const content = [
    `${chalk.cyan('👤 Uživatel:')}      ${config.username || chalk.gray('nenastaveno')}`,
    `${chalk.cyan('🔑 Heslo:')}         ${config.password ? '••••••••' : chalk.gray('nenastaveno')}`,
    `${chalk.cyan('🧪 Test režim:')}    ${config.testMode ? chalk.yellow('AKTIVNÍ') : chalk.green('vypnutý')}`,
    `${chalk.cyan('🌐 Výchozí NSSET:')} ${config.defaultNsset || 'WEDOS'}`,
    `${chalk.cyan('📇 Výchozí kontakt:')} ${config.defaultContact || chalk.gray('nenastaveno')}`,
  ].join('\n');

  console.log('');
  console.log(boxen(content, {
    padding: 1,
    borderStyle: 'round',
    borderColor: 'cyan',
    title: '⚙️  Konfigurace',
    titleAlignment: 'center',
  }));
}

/**
 * Print API response status
 */
export function printApiStatus(code, message, transactionId = null) {
  const isSuccess = code >= 1000 && code < 2000;
  const icon = isSuccess ? chalk.green('✓') : chalk.red('✗');
  const statusColor = isSuccess ? chalk.green : chalk.red;

  console.log('');
  console.log(`${icon} ${statusColor.bold(message)}`);
  console.log(chalk.gray(`   Kód: ${code}${transactionId ? ` │ TX: ${transactionId}` : ''}`));
}

/**
 * Print welcome message for config init
 */
export function printWelcome() {
  printBanner();

  console.log(boxen(
    chalk.white('Vítej v WEDOS CLI! Pro začátek potřebuji\ntvoje přihlašovací údaje k WAPI.\n\n') +
    chalk.gray('💡 WAPI heslo nastavíš na:\n') +
    chalk.cyan.underline('   https://client.wedos.com/client/wapi.html'),
    {
      padding: 1,
      borderStyle: 'round',
      borderColor: 'cyan',
      title: '🚀 Nastavení',
      titleAlignment: 'center',
    }
  ));
  console.log('');
}

/**
 * Print help footer
 */
export function printHelpFooter() {
  console.log('');
  console.log(chalk.gray('─'.repeat(50)));
  console.log(chalk.gray('  📖 Dokumentace: ') + chalk.cyan('wedos <příkaz> --help'));
  console.log(chalk.gray('  🐛 Problémy:    ') + chalk.cyan('https://github.com/...'));
  console.log('');
}

export { wedosGradient, successGradient, errorGradient, warningGradient };

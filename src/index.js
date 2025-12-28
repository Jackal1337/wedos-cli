#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import boxen from 'boxen';

import { createDomainCommand } from './commands/domain.js';
import { createDnsCommand } from './commands/dns.js';
import { createContactCommand } from './commands/contact.js';
import { createConfigCommand } from './commands/config.js';
import { WapiClient, isSuccess } from './lib/wapi.js';
import { getCredentials, hasCredentials } from './lib/config.js';
import { formatResponse, printError, printSuccess, printInfo, printHeader, printDomainCheck, printSuccessBox, printErrorBox } from './lib/output.js';
import { formatDateTime } from './lib/locale.js';
import { printBanner, wedosGradient } from './lib/ui.js';

const program = new Command();

program
  .name('wedos')
  .description('CLI nástroj pro WEDOS WAPI - registrace domén, správa DNS a další')
  .version('1.0.3')
  .hook('preAction', (thisCommand) => {
    // Show banner for main commands (not subcommands)
    const commandName = thisCommand.args[0];
    if (!commandName || ['--help', '-h', '--version', '-V'].includes(commandName)) {
      return;
    }
  });

// Add subcommands
program.addCommand(createDomainCommand());
program.addCommand(createDnsCommand());
program.addCommand(createContactCommand());
program.addCommand(createConfigCommand());

// Ping command
program
  .command('ping')
  .description('Test připojení k API a ověření autentizace')
  .action(async () => {
    if (!hasCredentials()) {
      printErrorBox('Přihlašovací údaje nejsou nastaveny', 'Spusť: wedos config init');
      process.exit(1);
    }

    printBanner();

    const spinner = ora({
      text: 'Testuji připojení k WAPI...',
      spinner: 'dots12',
      color: 'cyan',
    }).start();

    try {
      const client = new WapiClient(getCredentials());
      const response = await client.ping();
      spinner.stop();

      if (isSuccess(parseInt(response.code))) {
        const time = formatDateTime(new Date(response.timestamp * 1000));

        console.log(boxen(
          chalk.green.bold('✓ Připojení úspěšné!\n\n') +
          chalk.gray('Server:    ') + chalk.white('api.wedos.com\n') +
          chalk.gray('Čas:       ') + chalk.white(time + '\n') +
          chalk.gray('Transakce: ') + chalk.white(response.svTRID || 'N/A'),
          {
            padding: 1,
            borderStyle: 'round',
            borderColor: 'green',
            title: '🌐 WAPI Status',
            titleAlignment: 'center',
          }
        ));
      } else {
        formatResponse(response);
      }
    } catch (error) {
      spinner.stop();
      printError(error);
      process.exit(1);
    }
  });

// Poll command (for async operations)
program
  .command('poll')
  .description('Kontrola čekajících notifikací')
  .option('--ack <msgid>', 'Potvrdit notifikaci podle ID')
  .option('--json', 'Výstup jako JSON')
  .action(async (options) => {
    if (!hasCredentials()) {
      printErrorBox('Přihlašovací údaje nejsou nastaveny', 'Spusť: wedos config init');
      process.exit(1);
    }

    const spinner = ora({
      text: 'Kontroluji notifikace...',
      spinner: 'dots12',
      color: 'cyan',
    }).start();

    try {
      const client = new WapiClient(getCredentials());

      if (options.ack) {
        const response = await client.pollAck(options.ack);
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } else {
        const response = await client.pollReq();
        spinner.stop();

        if (parseInt(response.code) === 1300) {
          printInfo('Žádné čekající notifikace');
        } else {
          formatResponse(response, { format: options.json ? 'json' : undefined });
        }
      }
    } catch (error) {
      spinner.stop();
      printError(error);
      process.exit(1);
    }
  });

// Quick check command (shortcut)
program
  .command('check <domains...>')
  .description('Rychlá kontrola dostupnosti domény')
  .option('--json', 'Výstup jako JSON')
  .action(async (domains, options) => {
    if (!hasCredentials()) {
      printErrorBox('Přihlašovací údaje nejsou nastaveny', 'Spusť: wedos config init');
      process.exit(1);
    }

    try {
      const client = new WapiClient(getCredentials());
      const results = [];

      // Check each domain individually (WAPI returns status per domain via response code)
      for (const domainName of domains) {
        const spinner = ora({
          text: `Kontroluji ${domainName}...`,
          spinner: 'dots12',
          color: 'cyan',
        }).start();

        const response = await client.domainCheck(domainName);
        spinner.stop();

        const code = parseInt(response.code);
        let status, reason;

        // Response codes for domain-check:
        // 1000 = available, 3201 = registered, 3204 = quarantine, 3205 = reserved, 3206 = blocked
        switch (code) {
          case 1000:
            status = 'available';
            reason = 'Volná k registraci';
            break;
          case 3201:
            status = 'registered';
            reason = 'Již registrovaná';
            break;
          case 3204:
            status = 'quarantine';
            reason = 'V karanténě';
            break;
          case 3205:
            status = 'reserved';
            reason = 'Rezervovaná';
            break;
          case 3206:
            status = 'blocked';
            reason = 'Blokovaná';
            break;
          default:
            status = 'error';
            reason = response.result || 'Neznámá chyba';
        }

        results.push({ domain: domainName, code, status, reason });
      }

      if (options.json) {
        console.log(JSON.stringify(results, null, 2));
      } else {
        printHeader('Dostupnost domén', '🔍');
        console.log('');

        for (const result of results) {
          const available = result.status === 'available';
          printDomainCheck(result.domain, available, result.reason);
        }
        console.log('');
      }
    } catch (error) {
      printError(error);
      process.exit(1);
    }
  });

// Quick register command (shortcut)
program
  .command('register <domain>')
  .description('Rychlá registrace domény')
  .option('-p, --period <years>', 'Délka registrace v letech', '1')
  .option('-c, --contact <id>', 'ID kontaktu vlastníka')
  .option('-n, --nsset <nsset>', 'Název NSSET')
  .option('-d, --dns <servers>', 'Vlastní DNS servery (oddělené čárkou)')
  .option('-r, --rules <name>', 'Osoba, která souhlasila s podmínkami')
  .option('-i, --interactive', 'Interaktivní režim')
  .action(async (domain, options) => {
    // Delegate to domain register
    const args = ['domain', 'register', domain];
    if (options.period) args.push('-p', options.period);
    if (options.contact) args.push('-c', options.contact);
    if (options.nsset) args.push('-n', options.nsset);
    if (options.dns) args.push('-d', options.dns);
    if (options.rules) args.push('-r', options.rules);
    if (options.interactive) args.push('-i');

    process.argv = [process.argv[0], process.argv[1], ...args];
    await program.parseAsync(process.argv);
  });

// Custom help
program.configureHelp({
  sortSubcommands: true,
  subcommandTerm: (cmd) => chalk.cyan(cmd.name()) + (cmd.alias() ? chalk.gray(` (${cmd.alias()})`) : ''),
});

// Help with examples
program.on('--help', () => {
  console.log('');
  console.log(chalk.gray('─'.repeat(55)));
  console.log('');
  console.log(chalk.bold.cyan('  Příklady:'));
  console.log('');
  console.log(chalk.gray('  # Počáteční nastavení'));
  console.log('  $ ' + chalk.white('wedos config init'));
  console.log('');
  console.log(chalk.gray('  # Test připojení'));
  console.log('  $ ' + chalk.white('wedos ping'));
  console.log('');
  console.log(chalk.gray('  # Kontrola dostupnosti domény'));
  console.log('  $ ' + chalk.white('wedos check mojedomena.cz'));
  console.log('');
  console.log(chalk.gray('  # Seznam domén'));
  console.log('  $ ' + chalk.white('wedos domain list'));
  console.log('');
  console.log(chalk.gray('  # Přidání DNS záznamu'));
  console.log('  $ ' + chalk.white('wedos dns quick-add domena.cz -a 1.2.3.4'));
  console.log('');
  console.log(chalk.gray('─'.repeat(55)));
  console.log('');
  console.log(chalk.gray('  📖 Nápověda k příkazu: ') + chalk.cyan('wedos <příkaz> --help'));
  console.log('');
});

// Show banner before help
const originalHelp = program.helpInformation.bind(program);
program.helpInformation = function() {
  printBanner();
  return originalHelp();
};

program.parse();

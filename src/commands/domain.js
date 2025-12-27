import { Command } from 'commander';
import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
import { WapiClient, isSuccess } from '../lib/wapi.js';
import { getCredentials, getConfig } from '../lib/config.js';
import { formatResponse, printError, printSuccess, printWarning, printInfo } from '../lib/output.js';

export function createDomainCommand() {
  const domain = new Command('domain')
    .description('Správa domén');

  // List domains
  domain
    .command('list')
    .alias('ls')
    .description('Seznam všech domén v účtu')
    .option('-s, --status <status>', 'Filtrovat podle stavu (active, expired, deleted)')
    .option('--json', 'Výstup jako JSON')
    .action(async (options) => {
      const spinner = ora('Načítám domény...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainsList(options.status);
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Check domain availability
  domain
    .command('check <domains...>')
    .description('Kontrola dostupnosti domény (lze zadat více)')
    .option('--json', 'Výstup jako JSON')
    .action(async (domains, options) => {
      try {
        const client = new WapiClient(getCredentials());
        const results = [];

        // Check each domain individually (WAPI returns status per domain via response code)
        for (const domainName of domains) {
          const spinner = ora(`Kontroluji ${domainName}...`).start();
          const response = await client.domainCheck(domainName);
          spinner.stop();

          const code = parseInt(response.code);
          let status, reason;

          // Response codes for domain-check:
          // 1000 = available
          // 3201 = already registered
          // 3204 = quarantined
          // 3205 = reserved
          // 3206 = blocked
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
          console.log(chalk.bold('\n🔍 Dostupnost domén:\n'));
          for (const result of results) {
            const isAvailable = result.status === 'available';
            const icon = isAvailable ? chalk.green('✓') : chalk.red('✗');
            const text = isAvailable ? chalk.green(result.reason) : chalk.red(result.reason);
            console.log(`  ${icon} ${chalk.bold(result.domain)} - ${text}`);
          }
          console.log('');
        }
      } catch (error) {
        printError(error);
        process.exit(1);
      }
    });

  // Get domain info
  domain
    .command('info <domains...>')
    .description('Detailní informace o doméně')
    .option('--json', 'Výstup jako JSON')
    .action(async (domains, options) => {
      const spinner = ora('Načítám informace o doméně...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainInfo(domains);
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Register new domain
  domain
    .command('register <domain>')
    .alias('create')
    .description('Registrace nové domény')
    .option('-p, --period <years>', 'Délka registrace v letech', '1')
    .option('-c, --contact <id>', 'ID kontaktu vlastníka')
    .option('-n, --nsset <nsset>', 'Název NSSET (např. WEDOS)')
    .option('-d, --dns <servers>', 'Vlastní DNS servery (oddělené čárkou, např. "ns1.example.com,ns2.example.com")')
    .option('-r, --rules <name>', 'Osoba, která souhlasila s podmínkami (povinné)')
    .option('-i, --interactive', 'Interaktivní režim')
    .option('--json', 'Výstup jako JSON')
    .action(async (domainName, options) => {
      try {
        const client = new WapiClient(getCredentials());
        const config = getConfig();

        // First check availability
        const spinner = ora('Kontroluji dostupnost domény...').start();
        const checkResponse = await client.domainCheck(domainName);
        spinner.stop();

        const checkCode = parseInt(checkResponse.code);

        // Response codes for domain-check:
        // 1000 = available, 3201 = registered, 3204 = quarantine, 3205 = reserved, 3206 = blocked
        if (checkCode !== 1000) {
          let reason;
          switch (checkCode) {
            case 3201: reason = 'Doména je již registrovaná'; break;
            case 3204: reason = 'Doména je v karanténě'; break;
            case 3205: reason = 'Doména je rezervovaná'; break;
            case 3206: reason = 'Doména je blokovaná'; break;
            default: reason = checkResponse.result || 'Neznámá chyba';
          }
          printError(`Doména ${domainName} není k dispozici pro registraci`);
          printInfo(`Důvod: ${reason}`);
          process.exit(1);
        }

        printSuccess(`Doména ${domainName} je volná!`);

        // Get contact if not provided
        let ownerContact = options.contact || config.defaultContact;
        let rules = options.rules;

        if (!ownerContact || !rules) {
          if (!options.interactive) {
            printError('ID kontaktu a jméno pro pravidla jsou povinné. Použij --contact a --rules, nebo --interactive');
            console.log('\nPříklad:');
            console.log(`  wedos domain register ${domainName} --contact MYCONTACT-CZ --rules "Jan Novák"`);
            process.exit(1);
          }

          // Interactive mode
          const answers = await inquirer.prompt([
            {
              type: 'input',
              name: 'contact',
              message: 'ID kontaktu vlastníka:',
              when: !ownerContact,
              validate: (input) => input.length > 0 || 'ID kontaktu je povinné',
            },
            {
              type: 'input',
              name: 'rules',
              message: 'Celé jméno osoby souhlasící s podmínkami:',
              when: !rules,
              validate: (input) => input.length > 0 || 'Jméno je povinné',
            },
          ]);

          ownerContact = ownerContact || answers.contact;
          rules = rules || answers.rules;
        }

        // Register domain
        const registerSpinner = ora('Registruji doménu...').start();

        // Build DNS configuration
        const createOptions = {
          name: domainName,
          period: parseInt(options.period),
          ownerContact,
          rules,
        };

        // Use custom DNS servers if provided, otherwise use NSSET
        if (options.dns) {
          // Parse comma-separated DNS servers into proper format
          const servers = options.dns.split(',').map(s => s.trim());
          createOptions.dns = servers.map(server => ({ name: server }));
          printInfo(`Používám vlastní DNS: ${servers.join(', ')}`);
        } else {
          createOptions.nsset = options.nsset || config.defaultNsset || 'WEDOS';
        }

        const response = await client.domainCreate(createOptions);
        registerSpinner.stop();

        formatResponse(response, { format: options.json ? 'json' : undefined });

        if (isSuccess(parseInt(response.code))) {
          printSuccess(`Doména ${domainName} úspěšně zaregistrována!`);
          if (response.data?.expiration) {
            printInfo(`Expirace: ${response.data.expiration}`);
          }
        }
      } catch (error) {
        printError(error);
        process.exit(1);
      }
    });

  // Renew domain
  domain
    .command('renew <domain>')
    .description('Prodloužení registrace domény')
    .option('-p, --period <years>', 'Délka prodloužení v letech', '1')
    .option('--json', 'Výstup jako JSON')
    .action(async (domainName, options) => {
      const spinner = ora('Prodlužuji doménu...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainRenew(domainName, parseInt(options.period));
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Update DNS/NSSET
  domain
    .command('update-ns <domain>')
    .description('Aktualizace DNS serverů domény')
    .option('-n, --nsset <nsset>', 'Název NSSET')
    .option('--json', 'Výstup jako JSON')
    .action(async (domainName, options) => {
      if (!options.nsset) {
        printError('NSSET je povinný. Použij --nsset <název>');
        process.exit(1);
      }

      const spinner = ora('Aktualizuji DNS...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainUpdateNs(domainName, options.nsset);
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Transfer check
  domain
    .command('transfer-check <domain>')
    .description('Kontrola možnosti transferu domény')
    .option('--json', 'Výstup jako JSON')
    .action(async (domainName, options) => {
      const spinner = ora('Kontroluji možnost transferu...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainTransferCheck(domainName);
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Transfer domain
  domain
    .command('transfer <domain>')
    .description('Transfer domény od jiného registrátora')
    .requiredOption('-a, --auth <authInfo>', 'AUTH-ID domény')
    .option('-c, --contact <id>', 'ID kontaktu vlastníka (pro non-CZ domény)')
    .option('-n, --nsset <nsset>', 'Název NSSET')
    .requiredOption('-r, --rules <name>', 'Osoba, která souhlasila s podmínkami')
    .option('--json', 'Výstup jako JSON')
    .action(async (domainName, options) => {
      const spinner = ora('Zahajuji transfer...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainTransfer({
          name: domainName,
          authInfo: options.auth,
          ownerContact: options.contact,
          nsset: options.nsset,
          rules: options.rules,
        });
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Send AUTH-ID
  domain
    .command('send-auth <domain>')
    .description('Odeslání AUTH-ID na e-mail vlastníka')
    .action(async (domainName) => {
      const spinner = ora('Odesílám AUTH-ID...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainSendAuthInfo(domainName);
        spinner.stop();
        formatResponse(response);
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Check TLD period
  domain
    .command('period-check <tld> <years>')
    .description('Kontrola platnosti délky registrace pro TLD')
    .action(async (tld, years) => {
      const spinner = ora('Kontroluji...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.domainTldPeriodCheck(tld, parseInt(years));
        spinner.stop();
        formatResponse(response);
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  return domain;
}

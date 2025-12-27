import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { setConfig, getConfig, clearConfig, hasCredentials } from '../lib/config.js';
import { WapiClient } from '../lib/wapi.js';
import { printSuccess, printInfo, printWarning, printSuccessBox, printErrorBox, printWarningBox } from '../lib/output.js';
import { printWelcome, printConfigCard, printBanner } from '../lib/ui.js';

export function createConfigCommand() {
  const config = new Command('config')
    .description('Nastavení WEDOS CLI přihlašovacích údajů a preferencí');

  // Set credentials
  config
    .command('set')
    .description('Nastavení konfiguračních hodnot')
    .option('-u, --username <email>', 'E-mail WEDOS účtu')
    .option('-p, --password <password>', 'WAPI heslo (NE heslo k účtu!)')
    .option('-t, --test-mode', 'Povolit testovací režim (žádné reálné změny)')
    .option('--no-test-mode', 'Zakázat testovací režim')
    .option('-n, --nsset <nsset>', 'Výchozí NSSET pro domény')
    .option('-c, --contact <contact>', 'Výchozí ID kontaktu')
    .option('-f, --format <format>', 'Formát výstupu (table/json)')
    .action((options) => {
      let changed = false;

      if (options.username) {
        setConfig('username', options.username);
        printSuccess(`Uživatel nastaven: ${options.username}`);
        changed = true;
      }

      if (options.password) {
        setConfig('password', options.password);
        printSuccess('Heslo nastaveno');
        changed = true;
      }

      if (options.testMode !== undefined) {
        setConfig('testMode', options.testMode);
        printSuccess(`Testovací režim: ${options.testMode ? 'povolen' : 'zakázán'}`);
        changed = true;
      }

      if (options.nsset) {
        setConfig('defaultNsset', options.nsset);
        printSuccess(`Výchozí NSSET: ${options.nsset}`);
        changed = true;
      }

      if (options.contact) {
        setConfig('defaultContact', options.contact);
        printSuccess(`Výchozí kontakt: ${options.contact}`);
        changed = true;
      }

      if (options.format) {
        if (!['table', 'json'].includes(options.format)) {
          printErrorBox('Formát musí být "table" nebo "json"');
          process.exit(1);
        }
        setConfig('outputFormat', options.format);
        printSuccess(`Formát výstupu: ${options.format}`);
        changed = true;
      }

      if (!changed) {
        printInfo('Žádná konfigurace nebyla změněna. Použij --help pro možnosti.');
      }
    });

  // Interactive setup
  config
    .command('init')
    .alias('setup')
    .description('Interaktivní nastavení')
    .action(async () => {
      printWelcome();

      const answers = await inquirer.prompt([
        {
          type: 'input',
          name: 'username',
          message: chalk.cyan('📧 E-mail WEDOS účtu:'),
          validate: (v) => v.includes('@') || 'Zadej platný e-mail',
        },
        {
          type: 'password',
          name: 'password',
          message: chalk.cyan('🔑 WAPI heslo:'),
          mask: '●',
          validate: (v) => v.length > 0 || 'Heslo je povinné',
        },
        {
          type: 'confirm',
          name: 'testMode',
          message: chalk.cyan('🧪 Povolit testovací režim?'),
          default: false,
        },
        {
          type: 'input',
          name: 'defaultNsset',
          message: chalk.cyan('🌐 Výchozí NSSET:'),
          default: 'WEDOS',
        },
        {
          type: 'confirm',
          name: 'verify',
          message: chalk.cyan('✓  Ověřit přihlašovací údaje nyní?'),
          default: true,
        },
      ]);

      setConfig('username', answers.username);
      setConfig('password', answers.password);
      setConfig('testMode', answers.testMode);
      setConfig('defaultNsset', answers.defaultNsset);

      if (answers.verify) {
        const spinner = ora({
          text: 'Ověřuji přihlašovací údaje...',
          spinner: 'dots12',
          color: 'cyan',
        }).start();

        try {
          const client = new WapiClient({
            username: answers.username,
            password: answers.password,
          });
          const response = await client.ping();

          if (response.code === 1000 || response.code === '1000') {
            spinner.succeed(chalk.green('Přihlašovací údaje úspěšně ověřeny!'));
            printSuccessBox('Nastavení dokončeno!', 'Zkus: wedos ping');
          } else {
            spinner.fail(chalk.red(`Ověření selhalo: ${response.result}`));
            printWarningBox('Údaje uloženy', 'Ale mohou být nesprávné. Zkontroluj WAPI heslo.');
          }
        } catch (error) {
          spinner.fail(chalk.red(`Ověření selhalo: ${error.message}`));
          printWarningBox('Údaje uloženy', 'Ale ověření selhalo. Zkontroluj připojení.');
        }
      } else {
        printSuccessBox('Konfigurace uložena', 'Zkus: wedos ping');
      }
    });

  // Show current config
  config
    .command('show')
    .description('Zobrazení aktuální konfigurace')
    .option('--show-password', 'Zobrazit heslo (ve výchozím stavu skryté)')
    .action((options) => {
      const cfg = getConfig();

      if (options.showPassword) {
        cfg.passwordVisible = cfg.password;
      }

      printBanner();
      printConfigCard(cfg);

      if (!hasCredentials()) {
        console.log('');
        printWarning('Přihlašovací údaje nejsou nastaveny. Spusť: wedos config init');
      }
    });

  // Clear config
  config
    .command('clear')
    .description('Vymazání veškeré konfigurace')
    .option('-y, --yes', 'Přeskočit potvrzení')
    .action(async (options) => {
      if (!options.yes) {
        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: chalk.yellow('⚠  Opravdu chceš vymazat veškerou konfiguraci?'),
          default: false,
        }]);

        if (!confirm) {
          printInfo('Zrušeno');
          return;
        }
      }

      clearConfig();
      printSuccessBox('Konfigurace vymazána');
    });

  return config;
}

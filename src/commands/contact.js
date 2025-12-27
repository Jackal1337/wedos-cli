import { Command } from 'commander';
import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
import { WapiClient, isSuccess } from '../lib/wapi.js';
import { getCredentials } from '../lib/config.js';
import { formatResponse, printError, printSuccess, printInfo } from '../lib/output.js';

export function createContactCommand() {
  const contact = new Command('contact')
    .description('Správa kontaktů pro domény');

  // Check contact availability
  contact
    .command('check <tld> <name>')
    .description('Kontrola dostupnosti názvu kontaktu')
    .option('--json', 'Výstup jako JSON')
    .action(async (tld, name, options) => {
      const spinner = ora('Kontroluji kontakt...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.contactCheck(tld, name);
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Get contact info
  contact
    .command('info <tld> <name>')
    .description('Informace o kontaktu')
    .option('-a, --auth <authInfo>', 'AUTH-ID pro zobrazení skrytých údajů')
    .option('--json', 'Výstup jako JSON')
    .action(async (tld, name, options) => {
      const spinner = ora('Načítám informace o kontaktu...').start();
      try {
        const client = new WapiClient(getCredentials());
        const response = await client.contactInfo(tld, name, options.auth);
        spinner.stop();
        formatResponse(response, { format: options.json ? 'json' : undefined });
      } catch (error) {
        spinner.stop();
        printError(error);
        process.exit(1);
      }
    });

  // Create new contact
  contact
    .command('create <tld>')
    .description('Vytvoření nového kontaktu pro doménu')
    .option('-n, --name <cname>', 'Název/ID kontaktu (automaticky generováno pokud není zadáno)')
    .option('-f, --first-name <name>', 'Jméno')
    .option('-l, --last-name <name>', 'Příjmení')
    .option('-e, --email <email>', 'E-mailová adresa')
    .option('-p, --phone <phone>', 'Telefon (formát: +420.123456789)')
    .option('--street <street>', 'Ulice a číslo popisné')
    .option('--city <city>', 'Město')
    .option('--zip <zip>', 'PSČ')
    .option('--country <country>', 'Kód země (CZ, SK, atd.)')
    .option('--company <company>', 'Název firmy (volitelné)')
    .option('--ident-type <type>', 'Typ identifikace (ico, op, birthday, passport)')
    .option('--ident <value>', 'Hodnota identifikace')
    .option('-i, --interactive', 'Interaktivní režim')
    .option('--json', 'Výstup jako JSON')
    .action(async (tld, options) => {
      try {
        let contactData = {
          firstName: options.firstName,
          lastName: options.lastName,
          email: options.email,
          phone: options.phone,
          street: options.street,
          city: options.city,
          zip: options.zip,
          country: options.country,
          company: options.company,
          identType: options.identType,
          ident: options.ident,
          cname: options.name,
        };

        // Check if we have all required fields
        const required = ['firstName', 'lastName', 'email', 'phone', 'street', 'city', 'zip', 'country'];
        const missing = required.filter(f => !contactData[f]);

        if (missing.length > 0) {
          if (!options.interactive) {
            printError(`Chybějící povinné údaje: ${missing.join(', ')}`);
            console.log('\nPoužij --interactive režim nebo zadej všechny povinné parametry:');
            console.log('  --first-name, --last-name, --email, --phone');
            console.log('  --street, --city, --zip, --country');
            process.exit(1);
          }

          // Interactive mode
          console.log(chalk.bold('\nVytvoření nového kontaktu:\n'));

          const answers = await inquirer.prompt([
            {
              type: 'input',
              name: 'firstName',
              message: 'Jméno:',
              when: !contactData.firstName,
              validate: v => v.length > 0 || 'Povinné',
            },
            {
              type: 'input',
              name: 'lastName',
              message: 'Příjmení:',
              when: !contactData.lastName,
              validate: v => v.length > 0 || 'Povinné',
            },
            {
              type: 'input',
              name: 'email',
              message: 'E-mail:',
              when: !contactData.email,
              validate: v => v.includes('@') || 'Neplatný e-mail',
            },
            {
              type: 'input',
              name: 'phone',
              message: 'Telefon (např. +420.123456789):',
              when: !contactData.phone,
              validate: v => v.startsWith('+') || 'Použij mezinárodní formát +XXX.XXXXXXXXX',
            },
            {
              type: 'input',
              name: 'street',
              message: 'Ulice a číslo popisné:',
              when: !contactData.street,
              validate: v => v.length > 0 || 'Povinné',
            },
            {
              type: 'input',
              name: 'city',
              message: 'Město:',
              when: !contactData.city,
              validate: v => v.length > 0 || 'Povinné',
            },
            {
              type: 'input',
              name: 'zip',
              message: 'PSČ:',
              when: !contactData.zip,
              validate: v => v.length > 0 || 'Povinné',
            },
            {
              type: 'input',
              name: 'country',
              message: 'Kód země (CZ, SK, DE, atd.):',
              when: !contactData.country,
              validate: v => v.length === 2 || 'Použij 2-písmenný kód země',
            },
            {
              type: 'input',
              name: 'company',
              message: 'Název firmy (volitelné):',
              when: !contactData.company,
            },
            {
              type: 'list',
              name: 'identType',
              message: 'Typ identifikace:',
              when: !contactData.identType && tld.toLowerCase() === 'cz',
              choices: [
                { name: 'IČO', value: 'ico' },
                { name: 'Číslo OP', value: 'op' },
                { name: 'Datum narození', value: 'birthday' },
                { name: 'Číslo pasu', value: 'passport' },
                { name: 'Přeskočit', value: null },
              ],
            },
            {
              type: 'input',
              name: 'ident',
              message: 'Hodnota identifikace:',
              when: (answers) => answers.identType && answers.identType !== null,
            },
          ]);

          contactData = { ...contactData, ...answers };
        }

        const spinner = ora('Vytvářím kontakt...').start();
        const client = new WapiClient(getCredentials());
        const response = await client.contactCreate(tld, contactData);
        spinner.stop();

        formatResponse(response, { format: options.json ? 'json' : undefined });

        if (isSuccess(parseInt(response.code))) {
          const createdName = response.data?.cname || contactData.cname;
          if (createdName) {
            printSuccess(`Kontakt vytvořen: ${createdName}`);
          }
        }
      } catch (error) {
        printError(error);
        process.exit(1);
      }
    });

  return contact;
}

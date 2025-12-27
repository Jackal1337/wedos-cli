import Conf from 'conf';
import { homedir } from 'os';
import { join } from 'path';
import { existsSync, readFileSync } from 'fs';

const config = new Conf({
  projectName: 'wedos-cli',
  schema: {
    username: { type: 'string' },
    password: { type: 'string' },
    testMode: { type: 'boolean', default: false },
    defaultNsset: { type: 'string', default: 'WEDOS' },
    defaultContact: { type: 'string' },
    outputFormat: { type: 'string', enum: ['table', 'json'], default: 'table' },
  }
});

// Also check for .wedosrc in home directory or current directory
function loadRcFile() {
  const paths = [
    join(process.cwd(), '.wedosrc'),
    join(homedir(), '.wedosrc'),
  ];

  for (const path of paths) {
    if (existsSync(path)) {
      try {
        const content = readFileSync(path, 'utf-8');
        return JSON.parse(content);
      } catch {
        // Ignore parse errors
      }
    }
  }
  return null;
}

export function getConfig() {
  const rcConfig = loadRcFile();

  return {
    username: process.env.WEDOS_USERNAME || rcConfig?.username || config.get('username'),
    password: process.env.WEDOS_PASSWORD || rcConfig?.password || config.get('password'),
    testMode: process.env.WEDOS_TEST_MODE === '1' || rcConfig?.testMode || config.get('testMode'),
    defaultNsset: rcConfig?.defaultNsset || config.get('defaultNsset'),
    defaultContact: rcConfig?.defaultContact || config.get('defaultContact'),
    outputFormat: rcConfig?.outputFormat || config.get('outputFormat'),
  };
}

export function setConfig(key, value) {
  config.set(key, value);
}

export function clearConfig() {
  config.clear();
}

export function hasCredentials() {
  const cfg = getConfig();
  return !!(cfg.username && cfg.password);
}

export function getCredentials() {
  const cfg = getConfig();
  if (!cfg.username || !cfg.password) {
    throw new Error('WEDOS credentials not configured. Run: wedos config --username <email> --password <wapi-password>');
  }
  return { username: cfg.username, password: cfg.password, testMode: cfg.testMode };
}

export default config;

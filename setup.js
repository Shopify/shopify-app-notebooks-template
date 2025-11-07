#!/usr/bin/env node

import { writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync, spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const CURRENT_DIR = process.cwd();
const PROJECT_ROOT = join(CURRENT_DIR, 'app');
const isWindows = process.platform === 'win32';

console.log('🚀 Setting up Shopify Notebook Environment\n');

if (!process.env.SHOPIFY_API_KEY || !process.env.SHOPIFY_API_SECRET) {
  console.error('❌ Error: API Key and Secret are required in the environment variables.');
  process.exit(1);
}

console.log('📄 Writing .env file...');
const envContent = `SHOPIFY_API_KEY=${process.env.SHOPIFY_API_KEY}
SHOPIFY_API_SECRET=${process.env.SHOPIFY_API_SECRET}
`;
writeFileSync(join(PROJECT_ROOT, '.env'), envContent, 'utf8');

console.log('Checking python is installed...');
try {
  execSync('python --version', { stdio: 'pipe' });
} catch (error) {
  console.error('❌ Error: Python is not installed.');
  process.exit(1);
}

console.log('🐍 Initializing Python virtual environment with uv...');
try {
  execSync('uv venv', { cwd: PROJECT_ROOT, stdio: 'inherit' });
  execSync('uv sync', { cwd: PROJECT_ROOT, stdio: 'inherit' });
} catch (error) {
  console.error('❌ Error: Failed to initialize virtual environment.');
  process.exit(1);
}

console.log('\n✅ Setup complete! Launching JupyterLab...\n');

const venvPath = isWindows 
  ? join(PROJECT_ROOT, '.venv', 'Scripts')
  : join(PROJECT_ROOT, '.venv', 'bin');

const jupyterPath = join(venvPath, isWindows ? 'jupyter.exe' : 'jupyter');

const jupyterCommand = existsSync(jupyterPath) ? jupyterPath : 'jupyter';

const child = spawn(jupyterCommand, ['lab', 'GettingStarted.ipynb'], {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
  shell: true,
  env: {
    ...process.env,
    PATH: `${venvPath}${isWindows ? ';' : ':'}${process.env.PATH}`,
  }
});

child.on('error', (error) => {
  console.error('❌ Error launching JupyterLab:', error.message);
  process.exit(1);
});

child.on('exit', (code) => {
  process.exit(code || 0);
});


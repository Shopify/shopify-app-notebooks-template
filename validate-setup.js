#!/usr/bin/env node

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🔍 Validating setup.js...\n');

const setupPath = join(__dirname, 'setup.js');
let exitCode = 0;

try {
  console.log('✓ Checking if setup.js exists...');
  const setupContent = readFileSync(setupPath, 'utf8');
  
  console.log('✓ Checking shebang...');
  if (!setupContent.startsWith('#!/usr/bin/env node')) {
    console.error('  ⚠️  Warning: setup.js should start with #!/usr/bin/env node');
  }
  
  console.log('✓ Checking for syntax errors with Node.js parser...');
  try {
    const { execSync } = await import('child_process');
    execSync('node --check setup.js', { 
      cwd: __dirname,
      stdio: 'pipe'
    });
    console.log('  ✓ No syntax errors found');
  } catch (error) {
    console.error(`  ✗ Syntax error: ${error.message}`);
    exitCode = 1;
  }
  
  if (exitCode === 0) {
    console.log('\n✅ All validation checks passed!');
  } else {
    console.log('\n❌ Validation failed with errors');
  }
  
} catch (error) {
  console.error(`\n❌ Validation error: ${error.message}`);
  exitCode = 1;
}

process.exit(exitCode);


#!/usr/bin/env node

import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync, spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const CURRENT_DIR = process.cwd();
const PROJECT_ROOT = join(CURRENT_DIR, 'app');
const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const isLinux = process.platform === 'linux';

const REQUIRED_PYTHON_VERSION = [3, 11];

console.log('🚀 Setting up Shopify Notebook Environment\n');

if (!process.env.SHOPIFY_API_KEY || !process.env.SHOPIFY_API_SECRET) {
  console.error('❌ Error: API Key and Secret are required in the environment variables.');
  process.exit(1);
}

function killProcessOnPort(port) {
  try {
    console.log(`🔍 Checking for processes on port ${port}...`);
    
    if (isWindows) {
      const netstatOutput = execSync(`netstat -ano | findstr :${port}`, { 
        encoding: 'utf8',
        stdio: 'pipe'
      }).trim();
      
      if (netstatOutput) {
        const lines = netstatOutput.split('\n');
        const pids = new Set();
        
        for (const line of lines) {
          const parts = line.trim().split(/\s+/);
          const pid = parts[parts.length - 1];
          if (pid && !isNaN(pid)) {
            pids.add(pid);
          }
        }
        
        for (const pid of pids) {
          try {
            execSync(`taskkill /F /PID ${pid}`, { stdio: 'pipe' });
            console.log(`✅ Killed process ${pid} on port ${port}`);
          } catch (killError) {
            console.log(`⚠️  Could not kill process ${pid}`);
          }
        }
      } else {
        console.log(`✅ No process found on port ${port}`);
      }
    } else {
      const lsofOutput = execSync(`lsof -ti:${port}`, { 
        encoding: 'utf8',
        stdio: 'pipe'
      }).trim();
      
      if (lsofOutput) {
        const pids = lsofOutput.split('\n').filter(pid => pid.trim());
        
        for (const pid of pids) {
          try {
            execSync(`kill -9 ${pid}`, { stdio: 'pipe' });
            console.log(`✅ Killed process ${pid} on port ${port}`);
          } catch (killError) {
            console.log(`⚠️  Could not kill process ${pid}`);
          }
        }
      } else {
        console.log(`✅ No process found on port ${port}`);
      }
    }
  } catch (error) {
    console.log(`✅ No process found on port ${port}`);
  }
}

killProcessOnPort(4545);

console.log('📄 Writing .env file...');
const envContent = `SHOPIFY_API_KEY=${process.env.SHOPIFY_API_KEY}
SHOPIFY_API_SECRET=${process.env.SHOPIFY_API_SECRET}
`;
writeFileSync(join(PROJECT_ROOT, '.env'), envContent, 'utf8');

function extractClientIdFromToml() {
  try {
    const tomlPath = join(CURRENT_DIR, 'shopify.app.toml');
    if (!existsSync(tomlPath)) {
      return null;
    }
    
    const tomlContent = readFileSync(tomlPath, 'utf8');
    const clientIdMatch = tomlContent.match(/^\s*client_id\s*=\s*["']([^"']+)["']/m);
    
    if (clientIdMatch && clientIdMatch[1]) {
      return clientIdMatch[1];
    }
    return null;
  } catch (error) {
    console.error(`⚠️  Warning: Could not read client_id from shopify.app.toml: ${error.message}`);
    return null;
  }
}

function extractShopFromProject(clientId) {
  try {
    const projectJsonPath = join(CURRENT_DIR, '.shopify', 'project.json');
    if (!existsSync(projectJsonPath)) {
      return null;
    }
    
    const projectContent = readFileSync(projectJsonPath, 'utf8');
    const projectData = JSON.parse(projectContent);
    
    if (projectData[clientId] && projectData[clientId].dev_store_url) {
      const devStoreUrl = projectData[clientId].dev_store_url;
      return devStoreUrl.replace('.myshopify.com', '');
    }
    return null;
  } catch (error) {
    console.error(`⚠️  Warning: Could not read shop from .shopify/project.json: ${error.message}`);
    return null;
  }
}

function updateNotebookShop(shopName) {
  try {
    const notebookPath = join(PROJECT_ROOT, 'GettingStarted.ipynb');
    if (!existsSync(notebookPath)) {
      console.error('⚠️  Warning: GettingStarted.ipynb not found');
      return false;
    }
    
    const notebookContent = readFileSync(notebookPath, 'utf8');
    const notebook = JSON.parse(notebookContent);
    
    let updated = false;
    for (const cell of notebook.cells) {
      if (cell.cell_type === 'code' && cell.source) {
        const sourceLines = Array.isArray(cell.source) ? cell.source : [cell.source];
        
        for (let i = 0; i < sourceLines.length; i++) {
          if (sourceLines[i].match(/^\s*SHOP\s*=\s*['"]/)) {
            sourceLines[i] = `SHOP = "${shopName}"  # The shop we are going to query (By default we have pre-selected your development store for you but you can use any shop you have access to)\n`;
            updated = true;
            break;
          }
        }
        
        if (updated) {
          cell.source = sourceLines;
          break;
        }
      }
    }
    
    if (updated) {
      writeFileSync(notebookPath, JSON.stringify(notebook, null, 2), 'utf8');
      console.log(`✅ Updated notebook with shop: ${shopName}`);
      return true;
    }
    
    return false;
  } catch (error) {
    console.error(`⚠️  Warning: Could not update notebook: ${error.message}`);
    return false;
  }
}

function updateShopifyAppToml() {
  try {
    const tomlPath = join(CURRENT_DIR, 'shopify.app.toml');
    if (!existsSync(tomlPath)) {
      console.error('⚠️  Warning: shopify.app.toml not found');
      return false;
    }
    
    let tomlContent = readFileSync(tomlPath, 'utf8');
    let updated = false;
    
    if (!tomlContent.match(/redirect_urls\s*=\s*\[\s*"http:\/\/localhost:4545\/callback"\s*\]/m)) {
      tomlContent = tomlContent.replace(
        /redirect_urls\s*=\s*\[[^\]]*\]/m,
        'redirect_urls = [\n  "http://localhost:4545/callback"\n]'
      );
      updated = true;
    }
    
    if (updated) {
      writeFileSync(tomlPath, tomlContent, 'utf8');
      console.log('✅ Updated shopify.app.toml configuration');
      return true;
    }
    
    return false;
  } catch (error) {
    console.error(`⚠️  Warning: Could not update shopify.app.toml: ${error.message}`);
    return false;
  }
}

console.log('🔧 Updating shopify.app.toml configuration...');
updateShopifyAppToml();

console.log('🔍 Checking for shop configuration...');
const clientId = extractClientIdFromToml();
if (clientId) {
  const shopName = extractShopFromProject(clientId);
  if (shopName) {
    updateNotebookShop(shopName);
  } else {
    console.log('⚠️  Shop configuration not found. You can set it manually in the notebook.');
  }
} else {
  console.log('⚠️  Client ID not found in shopify.app.toml. You can set the shop manually in the notebook.');
}

function compareVersions(version, required) {
  for (let i = 0; i < required.length; i++) {
    if (version[i] > required[i]) return 1;
    if (version[i] < required[i]) return -1;
  }
  return 0;
}

function checkPythonCommand(command) {
  try {
    const versionOutput = execSync(`${command} --version`, { 
      stdio: 'pipe',
      encoding: 'utf8'
    }).trim();
    
    const match = versionOutput.match(/Python (\d+)\.(\d+)\.(\d+)/);
    if (match) {
      const version = [parseInt(match[1]), parseInt(match[2]), parseInt(match[3])];
      return { command, version, versionString: `${version[0]}.${version[1]}.${version[2]}` };
    }
  } catch (error) {
    return null;
  }
  return null;
}

function findBestPython() {
  const candidateCommands = [
    'python3.13',
    'python3.14',
    'python3.12',
    'python3.11',
    'python3',
    'python',
  ];

  const availablePythons = [];
  
  for (const cmd of candidateCommands) {
    const result = checkPythonCommand(cmd);
    if (result) {
      availablePythons.push(result);
    }
  }

  if (availablePythons.length === 0) {
    return null;
  }

  const compatiblePythons = availablePythons.filter(
    p => compareVersions(p.version, REQUIRED_PYTHON_VERSION) >= 0
  );

  if (compatiblePythons.length > 0) {
    return compatiblePythons[0];
  }

  return { needsUpgrade: true, found: availablePythons[0] };
}

function printPythonInstallInstructions() {
  console.error('\n📚 How to install Python 3.11 or later:\n');
  
  if (isMac) {
    console.error('For macOS:');
    console.error('  1. Using Homebrew (recommended):');
    console.error('     brew install python@3.11');
    console.error('');
    console.error('  2. Or download from python.org:');
    console.error('     https://www.python.org/downloads/macos/');
  } else if (isWindows) {
    console.error('For Windows:');
    console.error('  1. Download from python.org:');
    console.error('     https://www.python.org/downloads/windows/');
    console.error('');
    console.error('  2. Or use Microsoft Store:');
    console.error('     Search for "Python 3.11" in Microsoft Store');
    console.error('');
    console.error('  ⚠️  Make sure to check "Add Python to PATH" during installation!');
  } else if (isLinux) {
    console.error('For Linux:');
    console.error('  Ubuntu/Debian:');
    console.error('     sudo apt update && sudo apt install python3.11');
    console.error('');
    console.error('  Fedora:');
    console.error('     sudo dnf install python3.11');
    console.error('');
    console.error('  Or build from source:');
    console.error('     https://www.python.org/downloads/source/');
  }
  
  console.error('\n💡 After installing, restart your terminal and run this setup again.');
}

console.log('🔍 Searching for Python installation...');
const pythonResult = findBestPython();

if (!pythonResult) {
  console.error('❌ Error: Python is not installed on your system.');
  printPythonInstallInstructions();
  process.exit(1);
}

if (pythonResult.needsUpgrade) {
  console.error(`❌ Error: Found Python ${pythonResult.found.versionString}, but version ${REQUIRED_PYTHON_VERSION[0]}.${REQUIRED_PYTHON_VERSION[1]} or later is required.`);
  console.error(`   Current Python: ${pythonResult.found.command} (${pythonResult.found.versionString})`);
  printPythonInstallInstructions();
  process.exit(1);
}

console.log(`✅ Found compatible Python: ${pythonResult.command} (${pythonResult.versionString})`);
const pythonCommand = pythonResult.command;

function checkUvInstalled() {
  try {
    execSync('uv --version', { stdio: 'pipe' });
    return true;
  } catch (error) {
    return false;
  }
}

function installUv() {
  console.log('\n📦 uv package manager not found. Installing uv...');
  
  try {
    if (isWindows) {
      console.log('Installing uv for Windows...');
      execSync('powershell -c "irm https://astral.sh/uv/install.ps1 | iex"', { 
        stdio: 'inherit',
        shell: 'powershell.exe'
      });
    } else {
      console.log('Installing uv for Unix-like system...');
      execSync('curl -LsSf https://astral.sh/uv/install.sh | sh', { 
        stdio: 'inherit',
        shell: true
      });
    }
    
    console.log('✅ uv installed successfully!');
    console.log('⚠️  You may need to restart your terminal for uv to be available in PATH.');
    
    if (!checkUvInstalled()) {
      console.error('\n❌ uv was installed but is not available in PATH yet.');
      console.error('Please restart your terminal and run this setup again.');
      process.exit(1);
    }
    
    return true;
  } catch (error) {
    console.error('\n❌ Failed to install uv automatically.');
    console.error('\nPlease install uv manually:');
    console.error('  Visit: https://docs.astral.sh/uv/getting-started/installation/');
    console.error('\nOr use pip:');
    console.error(`  ${pythonCommand} -m pip install uv`);
    return false;
  }
}

if (!checkUvInstalled()) {
  if (!installUv()) {
    process.exit(1);
  }
}

console.log('🐍 Initializing Python virtual environment with uv...');
try {
  execSync(`uv venv --python ${pythonCommand}`, { 
    cwd: PROJECT_ROOT, 
    stdio: 'inherit',
    env: { ...process.env }
  });
  console.log('📦 Installing dependencies...');
  execSync('uv sync', { 
    cwd: PROJECT_ROOT, 
    stdio: 'inherit',
    env: { ...process.env }
  });
} catch (error) {
  console.error('\n❌ Error: Failed to initialize virtual environment.');
  console.error('\nTroubleshooting steps:');
  console.error('  1. Make sure you have write permissions in this directory');
  console.error('  2. Check that your Python installation is not corrupted:');
  console.error(`     ${pythonCommand} --version`);
  console.error('  3. Try manually creating the virtual environment:');
  console.error(`     cd app && uv venv --python ${pythonCommand}`);
  console.error('\nIf the problem persists, please check the error message above for more details.');
  process.exit(1);
}

console.log('\n✅ Setup complete! Launching JupyterLab...\n');

const venvPath = isWindows 
  ? join(PROJECT_ROOT, '.venv', 'Scripts')
  : join(PROJECT_ROOT, '.venv', 'bin');

const jupyterPath = join(venvPath, isWindows ? 'jupyter.exe' : 'jupyter');

if (!existsSync(jupyterPath)) {
  console.error('\n❌ Error: JupyterLab was not installed correctly.');
  console.error(`Expected to find Jupyter at: ${jupyterPath}`);
  console.error('\nTrying to fix by reinstalling dependencies...');
  
  try {
    execSync('uv sync --reinstall', { 
      cwd: PROJECT_ROOT, 
      stdio: 'inherit' 
    });
    
    if (!existsSync(jupyterPath)) {
      console.error('❌ Still unable to find JupyterLab after reinstall.');
      console.error('\nPlease try:');
      console.error('  1. Delete the .venv folder in the app directory');
      console.error('  2. Run this setup script again');
      process.exit(1);
    }
  } catch (reinstallError) {
    console.error('❌ Failed to reinstall dependencies.');
    process.exit(1);
  }
}

const jupyterCommand = jupyterPath;

console.log(`🚀 Starting JupyterLab with ${pythonCommand}...`);
console.log('💡 To stop JupyterLab, press Ctrl+C in this terminal\n');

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
  console.error('\n❌ Error launching JupyterLab:', error.message);
  console.error('\nPossible solutions:');
  console.error('  1. Check that JupyterLab is installed in the virtual environment');
  console.error('  2. Try running manually:');
  console.error(`     cd app && ${jupyterCommand} lab`);
  process.exit(1);
});

child.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`\n❌ JupyterLab exited with code ${code}`);
  } else {
    console.log('\n👋 JupyterLab has been stopped. Goodbye!');
  }
  process.exit(code || 0);
});

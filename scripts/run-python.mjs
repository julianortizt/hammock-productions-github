#!/usr/bin/env node
import { spawnSync } from 'node:child_process';

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');
const venvPython = process.platform === 'win32'
  ? path.join(ROOT, 'apps/ai/.venv/Scripts/python.exe')
  : path.join(ROOT, 'apps/ai/.venv/bin/python');

const candidates = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'];
const bin = process.env.PYTHON_BIN
  || (fs.existsSync(venvPython) ? venvPython : null)
  || candidates.find((cmd) => {
    try {
      return spawnSync(cmd, ['--version'], { stdio: 'ignore' }).status === 0;
    } catch {
      return false;
    }
  })
  || candidates[0];

const result = spawnSync(bin, process.argv.slice(2), { stdio: 'inherit', env: process.env });
if (result.error) {
  console.error(`[python] No se pudo ejecutar "${bin}": ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);

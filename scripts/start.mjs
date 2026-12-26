#!/usr/bin/env node
/**
 * Arranque unificado del stack de la plataforma:
 * - API en http://localhost:4001 (dist/apps/api)
 * - Web en http://localhost:3001 (Next dev, desde apps/web)
 * - IA en http://localhost:8000 (FastAPI/uvicorn, desde apps/ai)
 *
 * Carga el .env de la raíz y aplica los puertos estándar del stack.
 * No toca 444 CAFE (puerto 3000) ni PostgreSQL.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath } from 'node:url';
const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');

function loadEnv(file) {
  const result = {};
  if (!fs.existsSync(file)) return result;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

// Prioridad: variables del proceso > .env de la raíz > valores por defecto.
// Los puertos estándar del stack siempre se fijan para evitar desalineaciones.
const envFile = path.join(ROOT, '.env');
if (!fs.existsSync(envFile)) {
  console.warn('[start] No se encontró .env. Copia .env.example a .env y ejecuta npm run secrets.');
}
const env = { ...loadEnv(envFile), ...process.env };

env.API_PORT = '4001';
env.API_PUBLIC_URL = 'http://localhost:4001';
env.API_INTERNAL_URL = 'http://localhost:4001';
env.NEXT_PUBLIC_API_URL = 'http://localhost:4001';
env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3001';
env.NEXT_PUBLIC_CORPORATE_URL = 'http://localhost:3001';
env.WEB_ORIGIN = 'http://localhost:3001';

const children = [];

function run(name, command, args, options) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    env,
    cwd: options?.cwd ?? ROOT,
  });
  child.on('error', (err) => {
    console.error(`[${name}] no se pudo iniciar: ${err.message}`);
  });
  child.on('exit', (code, signal) => {
    console.log(`[${name}] salió (código ${code ?? 'n/a'}${signal ? ', señal ' + signal : ''})`);
  });
  children.push(child);
  return child;
}

function startApi() {
  // El API carga .env desde el cwd (ConfigModule envFilePath: ['.env', '../../.env']).
  const entry = path.join(ROOT, 'apps/api/dist/main.js');
  if (!fs.existsSync(entry)) {
    console.error('[api] falta apps/api/dist/main.js; ejecute: npm run build -w @hammock/api');
  }
  return run('api', process.execPath, [entry], { cwd: ROOT });
}

function startWeb() {
  const nextBin = path.join(ROOT, 'node_modules/next/dist/bin/next');
  // --webpack evita el crash conocido de Turbopack en este monorepo (Next 16).
  return run('web', process.execPath, [nextBin, 'dev', '--webpack', '-p', '3001'], {
    cwd: path.join(ROOT, 'apps/web'),
  });
}

function resolvePython() {
  const venvPython = process.platform === 'win32'
    ? path.join(ROOT, 'apps/ai/.venv/Scripts/python.exe')
    : path.join(ROOT, 'apps/ai/.venv/bin/python');
  if (!process.env.PYTHON_BIN && fs.existsSync(venvPython)) return venvPython;

  const candidates = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'];
  for (const cmd of candidates) {
    try {
      const probe = spawnSync(cmd, ['--version'], { stdio: 'ignore' });
      if (probe.status === 0) return cmd;
    } catch {
      // continue
    }
  }
  return candidates[0];
}

function startAi() {
  const python = process.env.PYTHON_BIN || resolvePython();
  return run(
    'ai',
    python,
    [
      '-m',
      'uvicorn',
      'app.main:app',
      '--host',
      '127.0.0.1',
      '--port',
      '8000',
      '--app-dir',
      path.join(ROOT, 'apps/ai'),
    ],
    { cwd: ROOT },
  );
}

function shutdown() {
  for (const child of children) {
    try {
      child.kill('SIGINT');
    } catch {
      /* noop */
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('Arrancando API en http://localhost:4001');
console.log('Arrancando web en http://localhost:3001');
console.log('Arrancando IA en http://localhost:8000');
startApi();
startWeb();
startAi();
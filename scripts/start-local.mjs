#!/usr/bin/env node
/**
 * Arranque local simple (Windows/Linux/Mac) sin depender de Docker.
 * - API: http://127.0.0.1:4001
 * - WEB: http://127.0.0.1:3002 (standalone build)
 *
 * Requisitos: npm install + npm run build (ya genera dist/.next).
 * Nota: sin PostgreSQL/Redis configurados, algunas funciones de datos no estarán disponibles.
 */
import { spawn } from 'node:child_process';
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
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

const envFile = path.join(ROOT, '.env');
if (!fs.existsSync(envFile)) {
  console.warn('[start-local] No se encontró .env. Copia .env.example a .env y ejecuta npm run secrets.');
}
const env = { ...loadEnv(envFile), ...process.env };
const API_PORT = env.API_PORT || '4001';
const WEB_PORT = env.LOCAL_WEB_PORT || '3002';
const API_URL = `http://127.0.0.1:${API_PORT}`;

env.NODE_ENV = env.NODE_ENV || 'development';
env.API_PORT = API_PORT;
env.PORT = API_PORT;
env.API_PUBLIC_URL = env.API_PUBLIC_URL || API_URL;
env.API_INTERNAL_URL = API_URL;
env.NEXT_PUBLIC_API_URL = API_URL;
env.NEXT_PUBLIC_SITE_URL = env.NEXT_PUBLIC_SITE_URL || `http://127.0.0.1:${WEB_PORT}`;
env.WEB_ORIGIN = env.WEB_ORIGIN || `http://127.0.0.1:${WEB_PORT}`;

const apiEntry = path.join(ROOT, 'apps/api/dist/main.js');
const webEntry = path.join(ROOT, 'apps/web/.next/standalone/apps/web/server.js');
const webStaticSrc = path.join(ROOT, 'apps/web/.next/static');
const webStaticDst = path.join(ROOT, 'apps/web/.next/standalone/apps/web/.next/static');
const webPublicSrc = path.join(ROOT, 'apps/web/public');
const webPublicDst = path.join(ROOT, 'apps/web/.next/standalone/apps/web/public');

function ensureBuildArtifacts() {
  const missing = [];
  if (!fs.existsSync(apiEntry)) missing.push('apps/api/dist/main.js (ejecuta: npm run build -w @hammock/api)');
  if (!fs.existsSync(webEntry)) missing.push('apps/web/.next/standalone/apps/web/server.js (ejecuta: npm run build -w @hammock/web)');
  if (missing.length) {
    console.error('Faltan artefactos de build:\n- ' + missing.join('\n- '));
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(webStaticDst), { recursive: true });
  if (!fs.existsSync(webStaticDst) && fs.existsSync(webStaticSrc)) fs.cpSync(webStaticSrc, webStaticDst, { recursive: true });
  if (!fs.existsSync(webPublicDst) && fs.existsSync(webPublicSrc)) fs.cpSync(webPublicSrc, webPublicDst, { recursive: true });
}

const children = [];
function run(name, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: options.cwd ?? ROOT,
    env: { ...env, ...(options.env ?? {}) },
    stdio: 'inherit',
    shell: false,
  });
  children.push(child);
  child.on('exit', (code, signal) => {
    console.log(`[${name}] salió (code=${code ?? 'n/a'}${signal ? ` signal=${signal}` : ''})`);
    if (name === 'api' || name === 'web') shutdown(code ?? 0);
  });
  return child;
}

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) {
      try { child.kill('SIGTERM'); } catch {}
    }
  }
  setTimeout(() => process.exit(code), 300);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

ensureBuildArtifacts();
console.log(`Arrancando API en ${API_URL}`);
console.log(`Arrancando WEB en http://127.0.0.1:${WEB_PORT}`);
console.log('Nota: sin PostgreSQL/Redis activos, algunas funciones pueden fallar.');

run('api', process.execPath, [apiEntry], { env: { PORT: API_PORT, API_PORT } });
run('web', process.execPath, [webEntry], {
  cwd: path.join(ROOT, 'apps/web/.next/standalone/apps/web'),
  env: {
    PORT: WEB_PORT,
    HOSTNAME: '127.0.0.1',
    API_INTERNAL_URL: API_URL,
    NEXT_PUBLIC_API_URL: API_URL,
    NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${WEB_PORT}`,
  },
});

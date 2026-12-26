#!/usr/bin/env node
import { randomBytes } from 'node:crypto';

const lines = [
  `JWT_ACCESS_SECRET=${randomBytes(48).toString('base64url')}`,
  `JWT_REFRESH_SECRET=${randomBytes(48).toString('base64url')}`,
  `APP_ENCRYPTION_KEY=${randomBytes(32).toString('base64')}`,
  `AI_SERVICE_TOKEN=${randomBytes(32).toString('base64url')}`,
];
console.log('# Secretos generados. Copie estas líneas en su .env (no las comparta):');
console.log(lines.join('\n'));

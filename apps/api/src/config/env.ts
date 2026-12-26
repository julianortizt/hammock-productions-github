export interface EnvCheckResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

/** Valida variables críticas al arrancar. Evita arrancar con secretos inseguros. */
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isProd = config.NODE_ENV === 'production';

  const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'APP_ENCRYPTION_KEY'];
  for (const key of required) {
    if (!config[key]) errors.push(`Falta ${key}`);
  }

  if (typeof config.JWT_ACCESS_SECRET === 'string' && config.JWT_ACCESS_SECRET.length < 32) {
    errors.push('JWT_ACCESS_SECRET debe tener al menos 32 caracteres');
  }
  if (typeof config.JWT_REFRESH_SECRET === 'string' && config.JWT_REFRESH_SECRET.length < 32) {
    errors.push('JWT_REFRESH_SECRET debe tener al menos 32 caracteres');
  }
  if (typeof config.APP_ENCRYPTION_KEY === 'string') {
    try {
      const raw = Buffer.from(config.APP_ENCRYPTION_KEY, 'base64');
      if (raw.length !== 32) errors.push('APP_ENCRYPTION_KEY debe ser una clave de 32 bytes en base64');
    } catch {
      errors.push('APP_ENCRYPTION_KEY no es base64 válido');
    }
  }

  if (isProd && String(config.WEB_ORIGIN ?? '').includes('localhost')) {
    warnings.push('WEB_ORIGIN apunta a localhost en producción');
  }
  if (isProd && !config.SMTP_HOST) warnings.push('SMTP no configurado: no se enviarán correos');
  if (!config.REDIS_URL) warnings.push('REDIS_URL no configurada: la cola de publicación estará deshabilitada');

  if (errors.length > 0) {
    throw new Error(`Configuración inválida:\n- ${errors.join('\n- ')}`);
  }
  if (warnings.length > 0) {
    // Se imprime mediante consola para no depender del logger de Nest en esta fase.
    console.warn(`Advertencias de configuración:\n- ${warnings.join('\n- ')}`);
  }
  return config;
}

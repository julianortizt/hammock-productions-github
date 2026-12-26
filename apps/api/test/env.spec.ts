import { validateEnv } from '../src/config/env';

function baseConfig(): Record<string, unknown> {
  return {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://user:pass@localhost:5432/test',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    APP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    REDIS_URL: 'redis://localhost:6379',
  };
}

describe('validateEnv', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('acepta una configuración válida y la devuelve', () => {
    const config = baseConfig();
    const result = validateEnv(config);
    expect(result).toBe(config);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('falla si falta una variable obligatoria', () => {
    const config = baseConfig();
    delete config.DATABASE_URL;
    expect(() => validateEnv(config)).toThrow(/DATABASE_URL/);
  });

  it('rechaza secretos JWT demasiado cortos', () => {
    const config = baseConfig();
    config.JWT_ACCESS_SECRET = 'corto';
    config.JWT_REFRESH_SECRET = 'tambien-corto';
    expect(() => validateEnv(config)).toThrow(/JWT_ACCESS_SECRET/);
    expect(() => validateEnv(config)).toThrow(/JWT_REFRESH_SECRET/);
  });

  it('rechaza APP_ENCRYPTION_KEY que no sea de 32 bytes en base64', () => {
    const shortKey = baseConfig();
    shortKey.APP_ENCRYPTION_KEY = Buffer.alloc(16, 1).toString('base64');
    expect(() => validateEnv(shortKey)).toThrow(/APP_ENCRYPTION_KEY/);

    const badKey = baseConfig();
    badKey.APP_ENCRYPTION_KEY = 'no-es-base64-valido-@@@';
    expect(() => validateEnv(badKey)).toThrow(/APP_ENCRYPTION_KEY/);
  });

  it('advierte si falta REDIS_URL pero no falla', () => {
    const config = baseConfig();
    delete config.REDIS_URL;
    expect(() => validateEnv(config)).not.toThrow();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('REDIS_URL'));
  });

  it('advierte por SMTP o localhost en producción sin romper el arranque', () => {
    const config = baseConfig();
    config.NODE_ENV = 'production';
    config.WEB_ORIGIN = 'http://localhost:3000';
    expect(() => validateEnv(config)).not.toThrow();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('localhost'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('SMTP'));
  });
});

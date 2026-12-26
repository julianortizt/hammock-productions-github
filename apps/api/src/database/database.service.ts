import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { createDatabase, type Database } from '@hammock/db';

export const DB = Symbol('DB');

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);
  readonly db: Database;

  constructor() {
    this.db = createDatabase();
  }

  async onApplicationShutdown() {
    try {
      const client = (this.db as unknown as { $client?: { end?: (opts?: { timeout?: number }) => Promise<void> } }).$client;
      if (client?.end) await client.end({ timeout: 5 });
      this.logger.log('Conexión de base de datos cerrada');
    } catch (err) {
      this.logger.warn(`No se pudo cerrar la base de datos limpiamente: ${(err as Error).message}`);
    }
  }
}

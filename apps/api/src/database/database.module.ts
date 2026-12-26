import { Global, Module } from '@nestjs/common';
import { DB, DatabaseService } from './database.service';

@Global()
@Module({
  providers: [
    DatabaseService,
    { provide: DB, useFactory: (svc: DatabaseService) => svc.db, inject: [DatabaseService] },
  ],
  exports: [DB, DatabaseService],
})
export class DatabaseModule {}

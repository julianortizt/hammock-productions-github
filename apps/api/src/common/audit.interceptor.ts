import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { auditLogs, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import type { AuthenticatedUser } from './auth.types';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(@Inject(DB) private readonly db: Database) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{
      method: string;
      originalUrl: string;
      params?: Record<string, string>;
      user?: AuthenticatedUser;
      ip?: string;
      headers: Record<string, string | undefined>;
    }>();
    if (!MUTATING.has(request.method)) return next.handle();

    return next.handle().pipe(
      tap((response) => {
        const user = request.user;
        if (!user) return;
        const path = request.originalUrl.split('?')[0] ?? '';
        const segments = path.split('/').filter(Boolean);
        const entityType = segments[1] ?? 'unknown';
        const body = response as { id?: string } | undefined;
        const entityId = body?.id ?? request.params?.id ?? null;
        const metadata = {
          method: request.method,
          path,
          status: 'success',
          query: request.originalUrl.includes('?') ? request.originalUrl.split('?')[1] : undefined,
        };
        void this.db
          .insert(auditLogs)
          .values({
            orgId: user.orgId,
            actorId: user.userId,
            action: `${request.method} ${path}`,
            entityType,
            entityId,
            metadata,
            ip: request.ip,
            userAgent: request.headers['user-agent']?.slice(0, 500),
          })
          .catch((error) => this.logger.error(`No se pudo registrar auditoría: ${(error as Error).message}`));
      }),
    );
  }
}

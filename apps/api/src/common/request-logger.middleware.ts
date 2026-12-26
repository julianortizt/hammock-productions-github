import { Injectable, type NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Logs estructurados (una línea JSON) por petición HTTP:
 * método, ruta sin query, estado, duración, request-id y usuario autenticado.
 * Nunca registra cuerpos, cabeceras de autorización ni tokens.
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  use(req: Request & { user?: { userId?: string; orgId?: string } }, res: Response, next: NextFunction) {
    const started = process.hrtime.bigint();
    const requestId = (req.headers['x-request-id'] as string | undefined)?.slice(0, 80) || randomUUID();
    res.setHeader('x-request-id', requestId);
    const path = (req.originalUrl || req.url || '').split('?')[0];

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - started) / 1_000_000;
      const entry = {
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        ts: new Date().toISOString(),
        service: 'api',
        requestId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: Math.round(durationMs * 10) / 10,
        userId: req.user?.userId,
        orgId: req.user?.orgId,
      };
      // Log estructurado en stdout para que el orquestador/recolector lo consuma.
      console.log(JSON.stringify(entry));
    });

    next();
  }
}

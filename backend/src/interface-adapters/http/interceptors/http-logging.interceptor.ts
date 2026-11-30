import { hostname } from 'node:os';
import {
  type CallHandler,
  type ExecutionContext,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';

/**
 * Registra método, ruta, código HTTP, duración y el hostname de la réplica.
 * Se engancha al evento `finish` de la respuesta para capturar también los errores
 * formateados por DomainExceptionFilter sin exponer cuerpos ni cabeceras.
 */
export class HttpLoggingInterceptor implements NestInterceptor {
  constructor(
    private readonly replicaHost: string = hostname(),
    private readonly logger: Logger = new Logger('HTTP'),
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const startedAt = Date.now();

    res.once('finish', () => {
      const durationMs = Date.now() - startedAt;
      const line = `[${this.replicaHost}] ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`;
      if (res.statusCode >= 500) {
        this.logger.error(line);
      } else if (res.statusCode >= 400) {
        this.logger.warn(line);
      } else {
        this.logger.log(line);
      }
    });

    return next.handle();
  }
}

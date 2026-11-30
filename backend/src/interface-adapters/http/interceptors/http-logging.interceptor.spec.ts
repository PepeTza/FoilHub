import { EventEmitter } from 'node:events';
import type { CallHandler, ExecutionContext, Logger } from '@nestjs/common';
import { of } from 'rxjs';
import { HttpLoggingInterceptor } from './http-logging.interceptor.js';

function createHttpContext(
  method: string,
  originalUrl: string,
  statusCode: number,
): { context: ExecutionContext; res: EventEmitter & { statusCode: number } } {
  const res = Object.assign(new EventEmitter(), { statusCode });
  const req = { method, originalUrl };
  const context = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
  return { context, res };
}

function createFakeLogger() {
  const log = vi.fn();
  const warn = vi.fn();
  const error = vi.fn();
  return {
    logger: { log, warn, error } as unknown as Logger,
    log,
    warn,
    error,
  };
}

describe('HttpLoggingInterceptor', () => {
  const next: CallHandler = { handle: () => of('ok') };

  it('loguea 2xx con logger.log incluyendo hostname, método, ruta, status y duración', () => {
    const { logger, log, warn, error } = createFakeLogger();
    const interceptor = new HttpLoggingInterceptor('api-replica-1', logger);
    const { context, res } = createHttpContext('GET', '/api/health', 200);

    interceptor.intercept(context, next);
    res.emit('finish');

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\[api-replica-1\] GET \/api\/health 200 \d+ms$/,
      ),
    );
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('loguea 4xx con logger.warn', () => {
    const { logger, log, warn, error } = createFakeLogger();
    const interceptor = new HttpLoggingInterceptor('api-replica-2', logger);
    const { context, res } = createHttpContext(
      'GET',
      '/api/cards/NOPE-999',
      404,
    );

    interceptor.intercept(context, next);
    res.emit('finish');

    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\[api-replica-2\] GET \/api\/cards\/NOPE-999 404 \d+ms$/,
      ),
    );
    expect(log).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('loguea 5xx con logger.error', () => {
    const { logger, log, warn, error } = createFakeLogger();
    const interceptor = new HttpLoggingInterceptor('api-replica-3', logger);
    const { context, res } = createHttpContext('POST', '/api/offers', 500);

    interceptor.intercept(context, next);
    res.emit('finish');

    expect(error).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\[api-replica-3\] POST \/api\/offers 500 \d+ms$/,
      ),
    );
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('omite contextos que no son HTTP', () => {
    const { logger, log } = createFakeLogger();
    const interceptor = new HttpLoggingInterceptor('api-replica-1', logger);
    const context = {
      getType: () => 'rpc',
    } as unknown as ExecutionContext;

    const result = interceptor.intercept(context, next);

    expect(result).toBeDefined();
    expect(log).not.toHaveBeenCalled();
  });
});

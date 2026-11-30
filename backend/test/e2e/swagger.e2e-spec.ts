import { hostname } from 'node:os';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, type TestApp } from './test-app.js';

describe('Swagger y logging HTTP (e2e)', () => {
  let t: TestApp;
  let http: App;

  beforeAll(async () => {
    t = await createTestApp();
    http = t.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('GET /api/docs → 200 con Swagger UI', async () => {
    const res = await request(http)
      .get('/api/docs')
      .redirects(1)
      .expect(200);

    expect(res.text.toLowerCase()).toContain('swagger-ui');
  });

  it('GET /api/docs-json → 200 y lista todos los endpoints de §6', async () => {
    const res = await request(http).get('/api/docs-json').expect(200);
    const paths = res.body.paths as Record<string, Record<string, unknown>>;

    const expectedEndpoints: Array<[string, string]> = [
      ['/api/auth/register', 'post'],
      ['/api/auth/login', 'post'],
      ['/api/auth/me', 'get'],
      ['/api/cards', 'get'],
      ['/api/cards/{code}', 'get'],
      ['/api/offers', 'get'],
      ['/api/offers', 'post'],
      ['/api/offers/mine', 'get'],
      ['/api/offers/{id}', 'get'],
      ['/api/offers/{id}/cancel', 'post'],
      ['/api/offers/{id}/matches', 'get'],
      ['/api/offers/{id}/proposals', 'post'],
      ['/api/proposals', 'get'],
      ['/api/proposals/{id}/accept', 'post'],
      ['/api/proposals/{id}/reject', 'post'],
      ['/api/proposals/{id}/cancel', 'post'],
      ['/api/health', 'get'],
      ['/api/health/live', 'get'],
    ];

    for (const [path, method] of expectedEndpoints) {
      expect(paths[path], `Falta la ruta ${path}`).toBeDefined();
      expect(
        paths[path][method],
        `Falta el método ${method.toUpperCase()} ${path}`,
      ).toBeDefined();
    }
  });

  it('el interceptor registra método, ruta, status, duración y hostname de la réplica', async () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);

    try {
      await request(http).get('/api/health').expect(200);

      const expectedHost = hostname();
      const matched = logSpy.mock.calls.some(([msg]) => {
        if (typeof msg !== 'string') return false;
        return (
          msg.includes(`[${expectedHost}]`) &&
          msg.includes('GET /api/health 200') &&
          msg.endsWith('ms')
        );
      });
      expect(matched).toBe(true);
    } finally {
      logSpy.mockRestore();
    }
  });
});

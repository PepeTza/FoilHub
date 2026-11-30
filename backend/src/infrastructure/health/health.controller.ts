import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  HealthCheck,
  HealthCheckService,
  PrismaHealthIndicator,
} from '@nestjs/terminus';
import { PrismaService } from '../prisma/prisma.service.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
    private readonly prisma: PrismaService,
  ) {}

  /** Readiness: consulta la BD. 503 si no responde. Para monitoreo y la demo. */
  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Readiness: verifica conexión con PostgreSQL' })
  @ApiResponse({ status: 200, description: 'API y base de datos operativas' })
  @ApiResponse({ status: 503, description: 'Base de datos no disponible' })
  check() {
    return this.health.check([
      () =>
        this.prismaHealth.pingCheck('database', this.prisma, { timeout: 1500 }),
    ]);
  }

  /** Liveness: nunca consulta la BD. Lo usa el healthcheck de Docker (ver CLAUDE.md). */
  @Get('live')
  @HealthCheck()
  @ApiOperation({ summary: 'Liveness: verifica que el proceso responde' })
  @ApiResponse({ status: 200, description: 'Proceso vivo' })
  live() {
    return this.health.check([]);
  }
}

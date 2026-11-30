import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Configura la documentación OpenAPI y Swagger UI en `/api/docs`. */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('FoilHub API')
    .setDescription(
      'API REST para el intercambio de cartas del Digimon Card Game.',
    )
    .setVersion(process.env.APP_VERSION ?? '1.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'bearer',
    )
    .addTag('auth', 'Registro, inicio de sesión y perfil')
    .addTag('cards', 'Catálogo de cartas')
    .addTag('offers', 'Ofertas de intercambio y matches')
    .addTag('proposals', 'Propuestas de intercambio')
    .addTag('health', 'Estado del servicio')
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, documentFactory, {
    swaggerOptions: { persistAuthorization: true },
  });
}

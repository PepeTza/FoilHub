import '../config/load-env.js';
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { CardRepository } from '../../application/ports/card-repository.port.js';
import type { Clock } from '../../application/ports/clock.port.js';
import type { IdGenerator } from '../../application/ports/id-generator.port.js';
import type { PasswordHasher } from '../../application/ports/password-hasher.port.js';
import type { TradeOfferRepository } from '../../application/ports/trade-offer-repository.port.js';
import type { UserRepository } from '../../application/ports/user-repository.port.js';
import { RegisterUserUseCase } from '../../application/use-cases/auth/register-user.use-case.js';
import { ImportCardCatalogUseCase } from '../../application/use-cases/cards/import-card-catalog.use-case.js';
import { CreateTradeOfferUseCase } from '../../application/use-cases/offers/create-trade-offer.use-case.js';
import { OfferViewAssembler } from '../../application/use-cases/offers/offer-view.js';
import {
  CARD_REPOSITORY,
  CLOCK,
  ID_GENERATOR,
  PASSWORD_HASHER,
  TRADE_OFFER_REPOSITORY,
  USER_REPOSITORY,
} from '../../interface-adapters/di-tokens.js';
import { JsonFileCatalogProvider } from '../external/json-file-catalog.provider.js';
import { CardsModule } from '../modules/cards.module.js';
import { CoreModule } from '../modules/core.module.js';
import { BcryptPasswordHasher } from '../security/bcrypt-password-hasher.js';
import { runSeedDemo } from './seed-demo.runner.js';

const SAMPLE_CATALOG_IMPORTER = Symbol('SAMPLE_CATALOG_IMPORTER');

@Module({
  imports: [CoreModule, CardsModule],
  providers: [
    { provide: PASSWORD_HASHER, useValue: new BcryptPasswordHasher(12) },
    {
      provide: SAMPLE_CATALOG_IMPORTER,
      useFactory: (cards: CardRepository, ids: IdGenerator) =>
        new ImportCardCatalogUseCase(new JsonFileCatalogProvider(), cards, ids),
      inject: [CARD_REPOSITORY, ID_GENERATOR],
    },
    {
      provide: RegisterUserUseCase,
      useFactory: (
        users: UserRepository,
        hasher: PasswordHasher,
        ids: IdGenerator,
        clock: Clock,
      ) => new RegisterUserUseCase(users, hasher, ids, clock),
      inject: [USER_REPOSITORY, PASSWORD_HASHER, ID_GENERATOR, CLOCK],
    },
    {
      provide: OfferViewAssembler,
      useFactory: (cards: CardRepository, users: UserRepository) =>
        new OfferViewAssembler(cards, users),
      inject: [CARD_REPOSITORY, USER_REPOSITORY],
    },
    {
      provide: CreateTradeOfferUseCase,
      useFactory: (
        offers: TradeOfferRepository,
        cards: CardRepository,
        ids: IdGenerator,
        clock: Clock,
        views: OfferViewAssembler,
      ) => new CreateTradeOfferUseCase(offers, cards, ids, clock, views),
      inject: [
        TRADE_OFFER_REPOSITORY,
        CARD_REPOSITORY,
        ID_GENERATOR,
        CLOCK,
        OfferViewAssembler,
      ],
    },
  ],
})
class SeedDemoCliModule {}

const logger = new Logger('SeedDemo');

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(SeedDemoCliModule);
  try {
    const result = await runSeedDemo({
      cards: app.get<CardRepository>(CARD_REPOSITORY),
      users: app.get<UserRepository>(USER_REPOSITORY),
      offers: app.get<TradeOfferRepository>(TRADE_OFFER_REPOSITORY),
      importSampleCatalog: app.get<ImportCardCatalogUseCase>(
        SAMPLE_CATALOG_IMPORTER,
      ),
      registerUser: app.get(RegisterUserUseCase),
      createOffer: app.get(CreateTradeOfferUseCase),
    });
    logger.log(`Seed de demo completado: ${JSON.stringify(result)}`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  logger.error(
    'Error al ejecutar el seed de demo',
    error instanceof Error ? error.stack : String(error),
  );
  process.exitCode = 1;
});

import request from 'supertest';
import type { App } from 'supertest/types.js';
import { RegisterUserUseCase } from '../../src/application/use-cases/auth/register-user.use-case.js';
import { ImportCardCatalogUseCase } from '../../src/application/use-cases/cards/import-card-catalog.use-case.js';
import { CreateTradeOfferUseCase } from '../../src/application/use-cases/offers/create-trade-offer.use-case.js';
import { OfferViewAssembler } from '../../src/application/use-cases/offers/offer-view.js';
import {
  DEMO_PASSWORD,
  runSeedDemo,
} from '../../src/infrastructure/cli/seed-demo.runner.js';
import { JsonFileCatalogProvider } from '../../src/infrastructure/external/json-file-catalog.provider.js';
import { BcryptPasswordHasher } from '../../src/infrastructure/security/bcrypt-password-hasher.js';
import { CryptoIdGenerator } from '../../src/infrastructure/system/crypto-id-generator.js';
import { SystemClock } from '../../src/infrastructure/system/system-clock.js';
import { PrismaCardRepository } from '../../src/interface-adapters/persistence/repositories/prisma-card.repository.js';
import { PrismaTradeOfferRepository } from '../../src/interface-adapters/persistence/repositories/prisma-trade-offer.repository.js';
import { PrismaUserRepository } from '../../src/interface-adapters/persistence/repositories/prisma-user.repository.js';
import { createTestApp, type TestApp } from './test-app.js';
import { resetDb } from './test-db.js';

describe('Seed de demo (e2e)', () => {
  let t: TestApp;
  let http: App;

  beforeAll(async () => {
    t = await createTestApp();
    http = t.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await t.app.close();
  });

  beforeEach(async () => {
    await resetDb(t.prisma);
  });

  function buildSeedDeps() {
    const cards = new PrismaCardRepository(t.prisma);
    const users = new PrismaUserRepository(t.prisma);
    const offers = new PrismaTradeOfferRepository(t.prisma);
    const ids = new CryptoIdGenerator();
    const clock = new SystemClock();
    const hasher = new BcryptPasswordHasher(4);
    const offerViews = new OfferViewAssembler(cards, users);

    return {
      cards,
      users,
      offers,
      importSampleCatalog: new ImportCardCatalogUseCase(
        new JsonFileCatalogProvider(),
        cards,
        ids,
      ),
      registerUser: new RegisterUserUseCase(users, hasher, ids, clock),
      createOffer: new CreateTradeOfferUseCase(
        offers,
        cards,
        ids,
        clock,
        offerViews,
      ),
    };
  }

  it('crea 3 usuarios y 6 ofertas de forma idempotente y ana ve matches en sus ofertas', async () => {
    const deps = buildSeedDeps();

    const first = await runSeedDemo(deps);
    expect(first.cardsImported).toBeGreaterThan(0);
    expect(first.usersCreated).toBe(3);
    expect(first.usersExisting).toBe(0);
    expect(first.offersCreated).toBe(6);
    expect(first.offersExisting).toBe(0);

    const second = await runSeedDemo(deps);
    expect(second).toEqual({
      cardsImported: 0,
      usersCreated: 0,
      usersExisting: 3,
      offersCreated: 0,
      offersExisting: 6,
    });

    expect(await t.prisma.user.count()).toBe(3);
    expect(await t.prisma.tradeOffer.count()).toBe(6);

    const loginRes = await request(http)
      .post('/api/auth/login')
      .send({ username: 'ana', password: DEMO_PASSWORD })
      .expect(200);
    const token = loginRes.body.accessToken as string;

    const myOffersRes = await request(http)
      .get('/api/offers/mine')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(myOffersRes.body).toHaveLength(2);

    const matchedOwners: string[] = [];
    for (const offer of myOffersRes.body as Array<{ id: string }>) {
      const matchesRes = await request(http)
        .get(`/api/offers/${offer.id}/matches`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      for (const match of matchesRes.body as Array<{
        owner: { username: string };
      }>) {
        matchedOwners.push(match.owner.username);
      }
    }

    expect(matchedOwners.sort()).toEqual(['beto', 'carla']);
  });
});

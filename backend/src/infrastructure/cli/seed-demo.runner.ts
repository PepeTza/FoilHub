import type { CardRepository } from '../../application/ports/card-repository.port.js';
import type { TradeOfferRepository } from '../../application/ports/trade-offer-repository.port.js';
import type { UserRepository } from '../../application/ports/user-repository.port.js';
import { RegisterUserUseCase } from '../../application/use-cases/auth/register-user.use-case.js';
import { ImportCardCatalogUseCase } from '../../application/use-cases/cards/import-card-catalog.use-case.js';
import { CreateTradeOfferUseCase } from '../../application/use-cases/offers/create-trade-offer.use-case.js';
import { CardCode } from '../../domain/value-objects/card-code.vo.js';
import { Username } from '../../domain/value-objects/username.vo.js';

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'foilhub123';

export interface DemoUserSeed {
  username: string;
  contactInfo: string;
}

export interface DemoOfferSeed {
  ownerUsername: string;
  offeredCardCode: string;
  offeredQuantity: number;
  wantedCardCode: string;
  wantedQuantity: number;
}

export const DEMO_USERS: readonly DemoUserSeed[] = [
  { username: 'ana', contactInfo: 'Discord: ana#1234' },
  { username: 'beto', contactInfo: 'beto@foilhub.test' },
  { username: 'carla', contactInfo: 'Telegram: @carla_tcg' },
];

export const DEMO_OFFERS: readonly DemoOfferSeed[] = [
  // Par match 1 (ana <-> beto)
  {
    ownerUsername: 'ana',
    offeredCardCode: 'BT1-025',
    offeredQuantity: 2,
    wantedCardCode: 'BT1-084',
    wantedQuantity: 1,
  },
  {
    ownerUsername: 'beto',
    offeredCardCode: 'BT1-084',
    offeredQuantity: 1,
    wantedCardCode: 'BT1-025',
    wantedQuantity: 2,
  },
  // Par match 2 (ana <-> carla)
  {
    ownerUsername: 'ana',
    offeredCardCode: 'ST1-03',
    offeredQuantity: 2,
    wantedCardCode: 'ST2-03',
    wantedQuantity: 2,
  },
  {
    ownerUsername: 'carla',
    offeredCardCode: 'ST2-03',
    offeredQuantity: 2,
    wantedCardCode: 'ST1-03',
    wantedQuantity: 2,
  },
  // Ofertas adicionales para explorar
  {
    ownerUsername: 'beto',
    offeredCardCode: 'BT1-044',
    offeredQuantity: 1,
    wantedCardCode: 'BT2-111',
    wantedQuantity: 1,
  },
  {
    ownerUsername: 'carla',
    offeredCardCode: 'BT1-060',
    offeredQuantity: 1,
    wantedCardCode: 'BT1-048',
    wantedQuantity: 2,
  },
];

export interface SeedDemoDeps {
  cards: CardRepository;
  users: UserRepository;
  offers: TradeOfferRepository;
  importSampleCatalog: ImportCardCatalogUseCase;
  registerUser: RegisterUserUseCase;
  createOffer: CreateTradeOfferUseCase;
}

export interface SeedDemoResult {
  cardsImported: number;
  usersCreated: number;
  usersExisting: number;
  offersCreated: number;
  offersExisting: number;
}

/**
 * Crea de forma idempotente el catálogo base (si faltan cartas), los usuarios
 * de demo (`ana`, `beto`, `carla`) y ofertas con al menos 2 pares de matches.
 */
export async function runSeedDemo(deps: SeedDemoDeps): Promise<SeedDemoResult> {
  const requiredCodes = Array.from(
    new Set(
      DEMO_OFFERS.flatMap((o) => [o.offeredCardCode, o.wantedCardCode]),
    ),
  );

  let cardIdsByCode = await resolveCardIds(deps.cards, requiredCodes);
  let cardsImported = 0;

  if (cardIdsByCode.size < requiredCodes.length) {
    const imported = await deps.importSampleCatalog.execute();
    cardsImported = imported.imported;
    cardIdsByCode = await resolveCardIds(deps.cards, requiredCodes);

    const missing = requiredCodes.filter((code) => !cardIdsByCode.has(code));
    if (missing.length > 0) {
      throw new Error(
        `Faltan cartas requeridas para el seed de demo: ${missing.join(', ')}`,
      );
    }
  }

  const userIdsByName = new Map<string, string>();
  let usersCreated = 0;
  let usersExisting = 0;

  for (const demoUser of DEMO_USERS) {
    const existing = await deps.users.findByUsername(
      Username.create(demoUser.username),
    );
    if (existing) {
      userIdsByName.set(demoUser.username, existing.id);
      usersExisting += 1;
      continue;
    }

    const created = await deps.registerUser.execute({
      username: demoUser.username,
      password: DEMO_PASSWORD,
      contactInfo: demoUser.contactInfo,
    });
    userIdsByName.set(demoUser.username, created.id);
    usersCreated += 1;
  }

  const openOfferSignaturesByUser = new Map<string, Set<string>>();
  for (const [username, userId] of userIdsByName.entries()) {
    const existingOffers = await deps.offers.listByOwner(userId, 'OPEN');
    openOfferSignaturesByUser.set(
      username,
      new Set(
        existingOffers.map((o) =>
          offerSignature(
            o.offeredCardId,
            o.offeredQuantity.value,
            o.wantedCardId,
            o.wantedQuantity.value,
          ),
        ),
      ),
    );
  }

  let offersCreated = 0;
  let offersExisting = 0;

  for (const demoOffer of DEMO_OFFERS) {
    const ownerId = userIdsByName.get(demoOffer.ownerUsername);
    const offeredCardId = cardIdsByCode.get(demoOffer.offeredCardCode);
    const wantedCardId = cardIdsByCode.get(demoOffer.wantedCardCode);
    if (!ownerId || !offeredCardId || !wantedCardId) {
      throw new Error(
        `No se pudieron resolver usuario o cartas para la oferta de ${demoOffer.ownerUsername}`,
      );
    }

    const sig = offerSignature(
      offeredCardId,
      demoOffer.offeredQuantity,
      wantedCardId,
      demoOffer.wantedQuantity,
    );
    const signatures = openOfferSignaturesByUser.get(demoOffer.ownerUsername)!;
    if (signatures.has(sig)) {
      offersExisting += 1;
      continue;
    }

    await deps.createOffer.execute({
      ownerId,
      offeredCardCode: demoOffer.offeredCardCode,
      offeredQuantity: demoOffer.offeredQuantity,
      wantedCardCode: demoOffer.wantedCardCode,
      wantedQuantity: demoOffer.wantedQuantity,
    });
    signatures.add(sig);
    offersCreated += 1;
  }

  return {
    cardsImported,
    usersCreated,
    usersExisting,
    offersCreated,
    offersExisting,
  };
}

async function resolveCardIds(
  cards: CardRepository,
  codes: readonly string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  for (const rawCode of codes) {
    const card = await cards.findByCode(CardCode.create(rawCode));
    if (card) {
      result.set(rawCode, card.id);
    }
  }
  return result;
}

function offerSignature(
  offeredCardId: string,
  offeredQuantity: number,
  wantedCardId: string,
  wantedQuantity: number,
): string {
  return `${offeredCardId}:${offeredQuantity}->${wantedCardId}:${wantedQuantity}`;
}

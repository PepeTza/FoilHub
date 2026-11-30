import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, type TestApp } from './test-app.js';
import { resetDb } from './test-db.js';

interface UserSession {
  id: string;
  token: string;
}

describe('Flujo completo de intercambio (e2e)', () => {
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
    await t.prisma.card.createMany({
      data: [
        {
          id: randomUUID(),
          code: 'BT1-010',
          name: 'Agumon',
          setName: 'Release Special Booster Ver.1.0 [BT01-03]',
          rarity: 'R',
          color: 'Red',
          cardType: 'Digimon',
        },
        {
          id: randomUUID(),
          code: 'BT1-029',
          name: 'Gabumon',
          setName: 'Release Special Booster Ver.1.0 [BT01-03]',
          rarity: 'R',
          color: 'Blue',
          cardType: 'Digimon',
        },
      ],
    });
  });

  async function registerAndLogin(
    username: string,
    contactInfo: string,
  ): Promise<UserSession> {
    const reg = await request(http)
      .post('/api/auth/register')
      .send({ username, password: 'secreta123', contactInfo })
      .expect(201);

    const login = await request(http)
      .post('/api/auth/login')
      .send({ username, password: 'secreta123' })
      .expect(200);

    return {
      id: reg.body.id as string,
      token: login.body.accessToken as string,
    };
  }

  const auth = (session: UserSession) => ({
    Authorization: `Bearer ${session.token}`,
  });

  it('2 usuarios, ofertas inversas, matches, propuesta con contraoferta, aceptar y verificar estados y contactos', async () => {
    const ana = await registerAndLogin('ana', 'Discord: ana#1234');
    const beto = await registerAndLogin('beto', 'beto@mail.com');

    // 1. Verificar perfil autenticado
    const anaMe = await request(http)
      .get('/api/auth/me')
      .set(auth(ana))
      .expect(200);
    expect(anaMe.body).toEqual({
      id: ana.id,
      username: 'ana',
      contactInfo: 'Discord: ana#1234',
    });

    // 2. Buscar cartas del catálogo
    const searchRes = await request(http)
      .get('/api/cards')
      .query({ search: 'agu' })
      .expect(200);
    expect(searchRes.body.items[0]).toMatchObject({
      code: 'BT1-010',
      name: 'Agumon',
    });

    const cardRes = await request(http).get('/api/cards/BT1-029').expect(200);
    expect(cardRes.body.name).toBe('Gabumon');

    // 3. Crear ofertas inversas: ana da 2 BT1-010 por 1 BT1-029; beto la inversa exacta
    const offerARes = await request(http)
      .post('/api/offers')
      .set(auth(ana))
      .send({
        offeredCardCode: 'BT1-010',
        offeredQuantity: 2,
        wantedCardCode: 'BT1-029',
        wantedQuantity: 1,
      })
      .expect(201);
    const offerAId = offerARes.body.id as string;

    const offerBRes = await request(http)
      .post('/api/offers')
      .set(auth(beto))
      .send({
        offeredCardCode: 'BT1-029',
        offeredQuantity: 1,
        wantedCardCode: 'BT1-010',
        wantedQuantity: 2,
      })
      .expect(201);
    const offerBId = offerBRes.body.id as string;

    // 4. beto explora ofertas abiertas (ve la de ana y no la suya)
    const exploreRes = await request(http)
      .get('/api/offers')
      .set(auth(beto))
      .expect(200);
    expect(exploreRes.body.items.map((o: { id: string }) => o.id)).toEqual([
      offerAId,
    ]);

    // 5. Ambos consultan sus matches
    const anaMatches = await request(http)
      .get(`/api/offers/${offerAId}/matches`)
      .set(auth(ana))
      .expect(200);
    expect(anaMatches.body.map((o: { id: string }) => o.id)).toEqual([
      offerBId,
    ]);

    const betoMatches = await request(http)
      .get(`/api/offers/${offerBId}/matches`)
      .set(auth(beto))
      .expect(200);
    expect(betoMatches.body.map((o: { id: string }) => o.id)).toEqual([
      offerAId,
    ]);

    // 6. beto propone sobre la oferta de ana vinculando su contraoferta
    const proposeRes = await request(http)
      .post(`/api/offers/${offerAId}/proposals`)
      .set(auth(beto))
      .send({ counterOfferId: offerBId, message: '¿Cerramos el cambio?' })
      .expect(201);
    const proposalId = proposeRes.body.id as string;

    expect(proposeRes.body).toMatchObject({
      id: proposalId,
      status: 'PENDING',
      contacts: null,
      counterOffer: { id: offerBId, status: 'OPEN' },
    });

    // 7. ana revisa propuestas recibidas y acepta
    const receivedRes = await request(http)
      .get('/api/proposals')
      .query({ box: 'received', status: 'PENDING' })
      .set(auth(ana))
      .expect(200);
    expect(receivedRes.body).toHaveLength(1);
    expect(receivedRes.body[0].id).toBe(proposalId);

    const acceptRes = await request(http)
      .post(`/api/proposals/${proposalId}/accept`)
      .set(auth(ana))
      .expect(200);
    expect(acceptRes.body).toMatchObject({
      id: proposalId,
      status: 'ACCEPTED',
      offer: { id: offerAId, status: 'COMPLETED' },
      counterOffer: { id: offerBId, status: 'COMPLETED' },
      contacts: {
        offerOwner: 'Discord: ana#1234',
        proposer: 'beto@mail.com',
      },
    });

    // 8. Persistido: ambas ofertas quedan COMPLETED, sin abiertas, y ambos ven los contactos
    const offerADetail = await request(http)
      .get(`/api/offers/${offerAId}`)
      .expect(200);
    expect(offerADetail.body.status).toBe('COMPLETED');

    const offerBDetail = await request(http)
      .get(`/api/offers/${offerBId}`)
      .expect(200);
    expect(offerBDetail.body.status).toBe('COMPLETED');

    const openAfter = await request(http).get('/api/offers').expect(200);
    expect(openAfter.body.items).toEqual([]);

    const betoSent = await request(http)
      .get('/api/proposals')
      .query({ box: 'sent', status: 'ACCEPTED' })
      .set(auth(beto))
      .expect(200);
    expect(betoSent.body[0].contacts).toEqual({
      offerOwner: 'Discord: ana#1234',
      proposer: 'beto@mail.com',
    });
  });
});

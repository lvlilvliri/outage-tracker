import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CryptoKey, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

const ISSUER = 'https://oauth.telegram.org';

describe('Telegram login', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let privateKey: CryptoKey;
  let idToken: string;

  const signIdToken = (audience = process.env.TELEGRAM_CLIENT_ID!) =>
    new SignJWT({ id: 111 })
      .setProtectedHeader({ alg: 'RS256', kid: 'test' })
      .setIssuer(ISSUER)
      .setAudience(audience)
      .setExpirationTime('5m')
      .sign(privateKey);

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.endsWith('_test')) {
      throw new Error('DATABASE_URL must point to a *_test database');
    }

    const keys = await generateKeyPair('RS256');
    privateKey = keys.privateKey;
    const jwk = {
      ...(await exportJWK(keys.publicKey)),
      kid: 'test',
      alg: 'RS256',
    };

    jest.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const isKeys = String(url).endsWith('/jwks.json');
      return Promise.resolve(
        Response.json(isKeys ? { keys: [jwk] } : { id_token: idToken }),
      );
    });

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService, { strict: false });
  });

  beforeEach(async () => {
    await prisma.client.user.deleteMany();
    idToken = await signIdToken();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app?.close();
  });

  const startLogin = async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/telegram')
      .expect(302);
    const cookies = (res.headers['set-cookie'] as unknown as string[]).map(
      (c) => c.split(';')[0],
    );
    const url = new URL(res.headers.location);
    return { cookies, url, state: url.searchParams.get('state')! };
  };

  const finishLogin = (cookies: string[], state: string) =>
    request(app.getHttpServer())
      .get('/auth/telegram/callback')
      .query({ code: 'code', state })
      .set('Cookie', cookies);

  it('redirects to Telegram without leaking the verifier', async () => {
    const { url, cookies } = await startLogin();
    const verifier = cookies
      .find((c) => c.startsWith('tg_verifier='))!
      .split('=')[1];

    expect(url.origin).toBe(ISSUER);
    expect(url.href).not.toContain(verifier);
  });

  it('logs an admin in', async () => {
    await prisma.client.user.create({
      data: { telegramId: 111n, role: 'ADMIN' },
    });
    const { cookies, state } = await startLogin();

    const res = await finishLogin(cookies, state).expect(302);

    const token = (res.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('access_token='),
    )!;
    expect(token).toContain('HttpOnly');
    await request(app.getHttpServer())
      .get('/admin/stats')
      .set('Cookie', token.split(';')[0])
      .expect(200);
  });

  it('creates a new user without admin rights', async () => {
    const { cookies, state } = await startLogin();

    await finishLogin(cookies, state).expect(302);

    const user = await prisma.client.user.findUnique({
      where: { telegramId: 111n },
    });
    expect(user?.role).toBe('USER');
  });

  it('rejects a wrong state', async () => {
    const { cookies } = await startLogin();

    await finishLogin(cookies, 'other').expect(401);
  });

  it('rejects a login that was not started in this browser', async () => {
    const { state } = await startLogin();

    await finishLogin([], state).expect(401);
  });

  it('rejects a token issued for another site', async () => {
    idToken = await signIdToken('someone-else');
    const { cookies, state } = await startLogin();

    await finishLogin(cookies, state).expect(401);
  });
});

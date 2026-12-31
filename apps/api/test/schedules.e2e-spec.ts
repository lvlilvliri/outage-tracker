import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { setupApp } from '../src/setup-app';

describe('API', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.endsWith('_test')) {
      throw new Error('DATABASE_URL must point to a *_test database');
    }

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService, { strict: false });
  });

  beforeEach(async () => {
    await prisma.client.scheduleVersion.deleteMany();
    await prisma.client.user.deleteMany();
    await prisma.client.subQueue.deleteMany();
    await prisma.client.subQueue.create({
      data: { code: 'GPV3.1', name: 'Черга 3.1' },
    });
    await prisma.client.sourceNotice.deleteMany();
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('GET /schedules/:code', () => {
    it('returns the latest version', async () => {
      const addVersion = (updatedAt: string, slot: string) =>
        prisma.client.scheduleVersion.create({
          data: {
            sourceUpdatedAt: new Date(updatedAt),
            raw: {},
            daySchedules: {
              create: {
                subQueueCode: 'GPV3.1',
                day: new Date('2026-12-29T00:00:00Z'),
                slots: Array(24).fill(slot),
              },
            },
          },
        });
      await addVersion('2026-12-29T12:00:00Z', 'no');
      await addVersion('2026-12-29T10:00:00Z', 'yes');

      const res = await request(app.getHttpServer())
        .get('/schedules/GPV3.1')
        .expect(200);

      expect(res.body.updatedAt).toBe('2026-12-29T12:00:00.000Z');
      expect(res.body.days).toEqual([
        { day: '2026-12-29', slots: Array(24).fill('no') },
      ]);
    });

    it('returns 404 for an unknown queue', async () => {
      await request(app.getHttpServer()).get('/schedules/GPV9.9').expect(404);
    });
  });

  describe('GET /subqueues', () => {
    it('returns queues ordered by code', async () => {
      await prisma.client.subQueue.create({
        data: { code: 'GPV1.1', name: 'Черга 1.1' },
      });

      const res = await request(app.getHttpServer())
        .get('/subqueues')
        .expect(200);

      expect(res.body).toEqual([
        { code: 'GPV1.1', name: 'Черга 1.1' },
        { code: 'GPV3.1', name: 'Черга 3.1' },
      ]);
    });
  });

  describe('GET /notice', () => {
    it('returns null if there is no notice', async () => {
      const res = await request(app.getHttpServer()).get('/notice').expect(200);

      expect(res.body).toEqual({ notice: null });
    });
    it('returns the notice', async () => {
      await prisma.client.sourceNotice.create({
        data: { id: 1, text: 'Екстрені відключення', isEmergency: true },
      });

      const res = await request(app.getHttpServer()).get('/notice').expect(200);

      expect(res.body).toEqual({
        notice: { text: 'Екстрені відключення', isEmergency: true },
      });
    });
  });

  describe('GET /admin/stats', () => {
    const tokenFor = (role: 'USER' | 'ADMIN') =>
      app.get(JwtService, { strict: false }).signAsync({ sub: 'user-1', role });

    it('returns unauthorized if token is missing', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/stats')
        .expect(401);
    });

    it('returns stats for an admin', async () => {
      await prisma.client.user.create({
        data: {
          telegramId: 111n,
          subscriptions: { create: { label: 'Дім', subQueueCode: 'GPV3.1' } },
        },
      });

      const res = await request(app.getHttpServer())
        .get('/admin/stats')
        .set('Cookie', `access_token=${await tokenFor('ADMIN')}`)
        .expect(200);

      expect(res.body).toEqual({
        users: 1,
        subscriptions: 1,
        byQueue: [{ code: 'GPV3.1', count: 1 }],
      });
    });

    it('returns unauthorized if token is fake', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/stats')
        .set('Cookie', `access_token=${await tokenFor('ADMIN')}test`)
        .expect(401);
    });

    it('returns forbidden if role is USER', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/stats')
        .set('Cookie', `access_token=${await tokenFor('USER')}`)
        .expect(403);
    });
  });
});

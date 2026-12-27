import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import { SEND_QUEUE } from '@outage/shared';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsProcessor } from './notifications.proccesor';

const outage = {
  id: 'outage-1',
  versionId: 'v1',
  subQueueCode: 'GPV3.1',
  startsAt: new Date('2026-12-27T20:00:00+02:00'),
  endsAt: new Date('2026-12-27T23:00:00+02:00'),
};
const job = { data: { outageId: outage.id } } as Job<{ outageId: string }>;

describe('NotificationsProcessor', () => {
  const sendQueue = { addBulk: jest.fn() };
  const client = {
    outage: { findUnique: jest.fn() },
    scheduleVersion: { findFirst: jest.fn() },
    subscription: { findMany: jest.fn() },
    sourceNotice: { findUnique: jest.fn() },
  };
  let processor: NotificationsProcessor;

  beforeEach(async () => {
    jest.resetAllMocks();

    client.outage.findUnique.mockResolvedValue(outage);
    client.scheduleVersion.findFirst.mockResolvedValue({ id: 'v1' });
    client.subscription.findMany.mockResolvedValue([
      { userId: 'user-1', user: { telegramId: 111n } },
    ]);
    client.sourceNotice.findUnique.mockResolvedValue(null);

    const module = await Test.createTestingModule({
      providers: [
        NotificationsProcessor,
        { provide: PrismaService, useValue: { client } },
        { provide: getQueueToken(SEND_QUEUE), useValue: sendQueue },
      ],
    }).compile();

    processor = module.get(NotificationsProcessor);
  });

  it('sends nothing if the outage belongs to an old version', async () => {
    client.scheduleVersion.findFirst.mockResolvedValue({ id: 'v2' });

    await processor.process(job);

    expect(sendQueue.addBulk).not.toHaveBeenCalled();
  });

  it('queues a message for a subscriber', async () => {
    await processor.process(job);

    expect(sendQueue.addBulk).toHaveBeenCalledWith([
      expect.objectContaining({
        data: { chatId: '111', text: expect.stringContaining('Черга 3.1') },
        opts: expect.objectContaining({ jobId: 'send-outage-1-user-1' }),
      }),
    ]);
  });

  it('sends nothing if outage not found', async () => {
    client.outage.findUnique.mockResolvedValue(null);

    await processor.process(job);

    expect(sendQueue.addBulk).not.toHaveBeenCalled();
  });

  it('adds a warning in emergency mode', async () => {
    client.sourceNotice.findUnique.mockResolvedValue({ isEmergency: true });

    await processor.process(job);

    expect(sendQueue.addBulk).toHaveBeenCalledWith([
      expect.objectContaining({
        data: { chatId: '111', text: expect.stringContaining('Екстрені') },
        opts: expect.objectContaining({ jobId: 'send-outage-1-user-1' }),
      }),
    ]);
  });

  it('queues a separate message for each subscriber', async () => {
    client.subscription.findMany.mockResolvedValue([
      { userId: 'user-1', user: { telegramId: 111n } },
      { userId: 'user-2', user: { telegramId: 222n } },
    ]);

    await processor.process(job);

    expect(sendQueue.addBulk).toHaveBeenCalledWith([
      expect.objectContaining({
        data: { chatId: '111', text: expect.stringContaining('Черга 3.1') },
        opts: expect.objectContaining({ jobId: 'send-outage-1-user-1' }),
      }),
      expect.objectContaining({
        data: { chatId: '222', text: expect.stringContaining('Черга 3.1') },
        opts: expect.objectContaining({ jobId: 'send-outage-1-user-2' }),
      }),
    ]);
  });
});

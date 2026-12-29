import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import { SEND_QUEUE, SlotStatus } from '@outage/shared';
import { PrismaService } from '../prisma/prisma.service';
import { DayRow } from '../schedule/diff-schedules';
import { ScheduleChangesService } from './schedule-changes.service';

const HOUR_MS = 60 * 60 * 1000;

const row = (code: string, slots: SlotStatus[]): DayRow => ({
  subQueueCode: code,
  day: new Date('2026-12-29T00:00:00Z'),
  slots,
});

describe('ScheduleChangesService', () => {
  const sendQueue = { addBulk: jest.fn() };
  const client = {
    scheduleVersion: { findUnique: jest.fn(), findFirst: jest.fn() },
    daySchedule: { findMany: jest.fn() },
    subscription: { findMany: jest.fn() },
  };
  let service: ScheduleChangesService;

  const mockDays = (days: Record<string, DayRow[]>) =>
    client.daySchedule.findMany.mockImplementation(({ where }) =>
      Promise.resolve(days[where.versionId]),
    );

  beforeEach(async () => {
    jest.resetAllMocks();

    // обычная ситуация: v2 свежая, у 3.1 график поменялся, у 3.2 нет
    client.scheduleVersion.findUnique.mockResolvedValue({
      sourceUpdatedAt: new Date(),
      fetchedAt: new Date(),
    });
    client.scheduleVersion.findFirst.mockResolvedValue({ id: 'v1' });
    mockDays({
      v1: [row('GPV3.1', ['yes', 'no']), row('GPV3.2', ['yes', 'no'])],
      v2: [row('GPV3.1', ['no', 'no']), row('GPV3.2', ['yes', 'no'])],
    });
    client.subscription.findMany.mockResolvedValue([
      { subQueueCode: 'GPV3.1', user: { id: 'user-1', telegramId: 111n } },
    ]);

    const module = await Test.createTestingModule({
      providers: [
        ScheduleChangesService,
        { provide: PrismaService, useValue: { client } },
        { provide: getQueueToken(SEND_QUEUE), useValue: sendQueue },
      ],
    }).compile();

    service = module.get(ScheduleChangesService);
  });

  it('notifies subscribers of the changed queue', async () => {
    await service.notifyChanges('v2');

    expect(client.subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { subQueueCode: { in: ['GPV3.1'] } } }),
    );
    expect(sendQueue.addBulk).toHaveBeenCalledWith([
      expect.objectContaining({
        data: { chatId: '111', text: expect.stringContaining('Черга 3.1') },
        opts: expect.objectContaining({ jobId: 'changed-v2-user-1-GPV3.1' }),
      }),
    ]);
  });

  it('sends nothing if the schedule is the same', async () => {
    const same = [row('GPV3.1', ['yes', 'no'])];
    mockDays({ v1: same, v2: same });

    await service.notifyChanges('v2');

    expect(sendQueue.addBulk).not.toHaveBeenCalled();
  });

  it('sends nothing if the version is older than an hour', async () => {
    client.scheduleVersion.findUnique.mockResolvedValue({
      sourceUpdatedAt: new Date(),
      fetchedAt: new Date(Date.now() - HOUR_MS - 60_000),
    });

    await service.notifyChanges('v2');

    expect(sendQueue.addBulk).not.toHaveBeenCalled();
  });

  it('sends nothing if the version is not found', async () => {
    client.scheduleVersion.findUnique.mockResolvedValue(null);

    await service.notifyChanges('v2');

    expect(sendQueue.addBulk).not.toHaveBeenCalled();
  });

  it('sends nothing if there is no previous version', async () => {
    client.scheduleVersion.findFirst.mockResolvedValue(null);

    await service.notifyChanges('v2');

    expect(sendQueue.addBulk).not.toHaveBeenCalled();
  });
});

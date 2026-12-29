import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Queue } from 'bullmq';
import { SEND_QUEUE, SlotStatus } from '@outage/shared';
import { formatInTimeZone } from 'date-fns-tz';
import { diffSchedules } from '../schedule/diff-schedules';

@Injectable()
export class ScheduleChangesService {
  private readonly logger = new Logger(ScheduleChangesService.name);

  constructor(
    @InjectQueue(SEND_QUEUE) private readonly sendQueue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  async notifyChanges(versionId: string): Promise<void> {
    const HOUR_MS = 60 * 60 * 1000;
    const version = await this.prisma.client.scheduleVersion.findUnique({
      where: { id: versionId },
      select: { sourceUpdatedAt: true, fetchedAt: true },
    });
    if (!version) return;
    if (Date.now() - version.fetchedAt.getTime() > HOUR_MS) return;

    const previous = await this.prisma.client.scheduleVersion.findFirst({
      where: { sourceUpdatedAt: { lt: version.sourceUpdatedAt } },
      orderBy: { sourceUpdatedAt: 'desc' },
      select: { id: true },
    });
    if (!previous) return;

    const today = new Date(
      `${formatInTimeZone(new Date(), 'Europe/Kyiv', 'yyyy-MM-dd')}T00:00:00Z`,
    );

    const getDays = async (versionId: string) => {
      const rows = await this.prisma.client.daySchedule.findMany({
        where: { versionId, day: { gte: today } },
        select: { subQueueCode: true, day: true, slots: true },
      });
      return rows.map((r) => ({ ...r, slots: r.slots as SlotStatus[] }));
    };

    const [prevDays, nextDays] = await Promise.all([
      getDays(previous.id),
      getDays(versionId),
    ]);

    const codes = diffSchedules(prevDays, nextDays);
    if (codes.length === 0) return;

    const subscriptions = await this.prisma.client.subscription.findMany({
      where: { subQueueCode: { in: codes } },
      select: {
        subQueueCode: true,
        user: { select: { telegramId: true, id: true } },
      },
    });

    await this.sendQueue.addBulk(
      subscriptions.map((s) => ({
        name: 'send',
        data: {
          chatId: String(s.user.telegramId),
          text: `🔄 Черга ${s.subQueueCode.replace('GPV', '')}: графік змінився\nПереглянути: /now`,
        },
        opts: {
          jobId: `changed-${versionId}-${s.user.id}-${s.subQueueCode}`,
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { age: 86_400 },
          removeOnFail: { age: 86_400 },
        },
      })),
    );
  }
}

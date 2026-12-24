import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { NOTIFY_QUEUE } from '@outage/shared';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

const NOTIFY_BEFORE_MS = 30 * 60 * 1000;
@Injectable()
export class NotificationsScheduler {
  private readonly logger = new Logger(NotificationsScheduler.name);
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(NOTIFY_QUEUE) private readonly queue: Queue,
  ) {}

  async scheduleForVersion(versionId: string): Promise<void> {
    const now = Date.now();

    const outages = await this.prisma.client.outage.findMany({
      where: {
        versionId,
        kind: 'DEFINITE',
        startsAt: { gt: new Date(now + NOTIFY_BEFORE_MS) },
      },
      select: { id: true, startsAt: true },
    });

    for (const outage of outages) {
      const delay = outage.startsAt.getTime() - NOTIFY_BEFORE_MS - now;

      await this.queue.add(
        'outage-soon',
        { outageId: outage.id },
        {
          delay,
          jobId: `soon:${outage.id}`,
          removeOnComplete: { age: 86_400 },
          removeOnFail: { age: 86_400 },
        },
      );
    }
  }
}

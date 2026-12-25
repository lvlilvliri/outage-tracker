import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { NOTIFY_QUEUE, SEND_QUEUE } from '@outage/shared';
import { Job, Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { formatOutageSoon } from '../telegram/format';

@Processor(NOTIFY_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    @InjectQueue(SEND_QUEUE) private readonly sendQueue: Queue,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  async process(job: Job<{ outageId: string }>): Promise<void> {
    const outage = await this.prisma.client.outage.findUnique({
      where: { id: job.data.outageId },
    });
    if (!outage) return; // версию удалили — слать нечего

    const latest = await this.prisma.client.scheduleVersion.findFirst({
      orderBy: { sourceUpdatedAt: 'desc' },
      select: { id: true },
    });
    if (latest?.id !== outage.versionId) {
      this.logger.log(`Outage ${outage.id} is stale, skipping`);
      return; // график обновился — у новой версии свои будильники
    }

    const subscriptions = await this.prisma.client.subscription.findMany({
      where: { subQueueCode: outage.subQueueCode },
      select: { userId: true, user: { select: { telegramId: true } } },
    });

    const text = formatOutageSoon(outage); // «⚡ Черга 3.1: відключення о 20:00 (через 30 хв), до 23:00»

    const notice = await this.prisma.client.sourceNotice.findUnique({
      where: { id: 1 },
    });

    const warning = notice?.isEmergency
      ? '🚨 Екстрені відключення: графіки зараз можуть не діяти\n\n'
      : '';

    const finalText = warning + text;

    await this.sendQueue.addBulk(
      subscriptions.map((s) => ({
        name: 'send',
        data: { chatId: String(s.user.telegramId), text: finalText },
        opts: {
          jobId: `send-${outage.id}-${s.userId}`,
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { age: 86_400 },
          removeOnFail: { age: 86_400 },
        },
      })),
    );

    this.logger.log(
      `Outage ${outage.id}: queued ${subscriptions.length} messages`,
    );
  }
}

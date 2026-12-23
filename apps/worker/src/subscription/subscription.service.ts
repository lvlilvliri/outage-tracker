import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SubQueue, Subscription } from '@outage/db';
import { PrismaService } from '../prisma/prisma.service';
import {
  NoScheduleError,
  UnknownSubQueueError,
  UserNotFoundError,
} from './subscription.errors';
import { QueueStatus } from '@outage/shared';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger();
  constructor(private readonly prisma: PrismaService) {}

  async updateOrCreateSubscriptionByTelegramId(
    telegramId: bigint,
    subQueueCode: SubQueue['code'],
  ): Promise<Subscription> {
    const user = await this.prisma.client.user.findUnique({
      where: { telegramId },
      select: { id: true },
    });

    if (!user) throw new UserNotFoundError(telegramId);
    const subqueue = await this.prisma.client.subQueue.findUnique({
      where: { code: subQueueCode },
    });

    if (!subqueue) throw new UnknownSubQueueError(subQueueCode);

    return this.prisma.client.subscription.upsert({
      where: { userId_subQueueCode: { userId: user.id, subQueueCode } },
      create: {
        userId: user.id,
        subQueueCode,
        label: `Черга ${subQueueCode.replace('GPV', '')}`,
      },
      update: {},
    });
  }
  async getListOfSubqueuesByTelegramId(telegramId: bigint) {
    const user = await this.prisma.client.user.findUnique({
      where: { telegramId },
      include: {
        subscriptions: {
          select: {
            subQueueCode: true,
          },
        },
      },
    });

    if (!user) throw new UserNotFoundError(telegramId);

    return user.subscriptions;
  }

  async removeSubscriptionByTelegramIdAndCode(
    telegramId: bigint,
    subQueueCode: SubQueue['code'],
  ) {
    const { count } = await this.prisma.client.subscription.deleteMany({
      where: { subQueueCode, user: { telegramId } },
    });

    return count;
  }

  async getNearestOutages(telegramId: bigint): Promise<QueueStatus[]> {
    const subscriptions = await this.prisma.client.subscription.findMany({
      where: { user: { telegramId } },
      select: { subQueueCode: true },
      orderBy: { subQueueCode: 'asc' },
    });
    if (subscriptions.length === 0) return [];

    const latest = await this.prisma.client.scheduleVersion.findFirst({
      orderBy: { sourceUpdatedAt: 'desc' },
      select: { id: true },
    });
    if (!latest) throw new NoScheduleError();

    const codes = subscriptions.map((s) => s.subQueueCode);

    const outages = await this.prisma.client.outage.findMany({
      where: {
        versionId: latest.id,
        subQueueCode: { in: codes },
        endsAt: { gt: new Date() },
      },
      orderBy: [{ subQueueCode: 'asc' }, { kind: 'asc' }, { startsAt: 'asc' }],
      distinct: ['subQueueCode', 'kind'],
      select: { subQueueCode: true, kind: true, startsAt: true, endsAt: true },
    });

    const byCode = new Map(outages.map((o) => [o.subQueueCode, o]));

    return codes.map((code) => {
      const o = byCode.get(code);
      return {
        subQueueCode: code,
        definite:
          o && o.kind === 'DEFINITE'
            ? { startsAt: o.startsAt, endsAt: o.endsAt }
            : null,
        possible:
          o && o.kind === 'POSSIBLE'
            ? { startsAt: o.startsAt, endsAt: o.endsAt }
            : null,
      };
    });
  }
}

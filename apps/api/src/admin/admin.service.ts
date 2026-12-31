import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const [users, subscriptions, groups] = await Promise.all([
      this.prisma.client.user.count(),
      this.prisma.client.subscription.count(),
      this.prisma.client.subscription.groupBy({
        by: ['subQueueCode'],
        _count: true,
        orderBy: { subQueueCode: 'asc' },
      }),
    ]);

    return {
      users,
      subscriptions,
      byQueue: groups.map((g) => ({ code: g.subQueueCode, count: g._count })),
    };
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubQueue, Subscription, User } from '@outage/db';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findOrCreateByTelegramId(telegramId: bigint): Promise<User> {
    return await this.prisma.client.user.upsert({
      where: { telegramId },
      create: { telegramId },
      update: {},
    });
  }
}

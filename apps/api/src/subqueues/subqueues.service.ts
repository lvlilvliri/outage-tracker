import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ScheduleDay, ScheduleResponse, SlotStatus } from '@outage/shared';

@Injectable()
export class SubqueuesService {
  constructor(private readonly prisma: PrismaService) {}

  async getSubqueues() {
    return await this.prisma.client.subQueue.findMany({
      orderBy: { code: 'asc' },
    });
  }
}

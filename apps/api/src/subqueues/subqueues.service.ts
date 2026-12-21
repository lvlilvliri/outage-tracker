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

  async getScheduleByCode(code: string): Promise<ScheduleResponse> {
    const subQueue = await this.prisma.client.subQueue.findUnique({
      where: { code },
    });

    if (!subQueue) {
      throw new NotFoundException(`Unknown subqueue ${code}`);
    }

    const lastSchedule = await this.prisma.client.scheduleVersion.findFirst({
      orderBy: { sourceUpdatedAt: 'desc' },
    });

    if (!lastSchedule) {
      throw new NotFoundException(`Can not find schedule`);
    }

    const daySchedules = await this.prisma.client.daySchedule.findMany({
      where: { subQueueCode: subQueue.code, versionId: lastSchedule.id },
      orderBy: { day: 'asc' },
      select: {
        day: true,
        slots: true,
      },
    });

    return {
      subQueue,
      updatedAt: lastSchedule.sourceUpdatedAt.toISOString(),
      days: daySchedules.map((d) => ({
        day: d.day.toISOString().slice(0, 10), // "2026-12-21"
        slots: d.slots as SlotStatus[],
      })),
    };
  }
}

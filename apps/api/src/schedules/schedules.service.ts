import { Injectable, NotFoundException } from '@nestjs/common';
import { ScheduleResponse, SlotStatus } from '@outage/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SchedulesService {
  constructor(private readonly prisma: PrismaService) {}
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

    const notice = await this.prisma.client.sourceNotice.findFirst({
      where: { id: 1 },
    });

    return {
      subQueue,
      updatedAt: lastSchedule.sourceUpdatedAt.toISOString(),
      days: daySchedules.map((d) => ({
        day: d.day.toISOString().slice(0, 10), // "2026-12-21"
        slots: d.slots as SlotStatus[],
      })),
      notice: notice?.text
        ? { text: notice.text, isEmergency: notice.isEmergency }
        : null,
    };
  }
}

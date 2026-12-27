import { Injectable, Logger } from '@nestjs/common';
import { Fact, Interval, SlotStatus } from '@outage/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toOutages } from '../parser/to-outages';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { Prisma } from '@outage/db';
import { mergeAdjacent } from '../parser/mergeAdjacent';

@Injectable()
export class ScheduleService {
  private readonly logger = new Logger(ScheduleService.name);
  constructor(private readonly prisma: PrismaService) {}

  convertDate(data: string): Date {
    const [day, month, year, hours, minutes] = data
      .split(/[\s.:]+/)
      .map(Number);
    return fromZonedTime(
      new Date(year, month - 1, day, hours, minutes),
      'Europe/Kyiv',
    );
  }

  private buildRows(fact: Fact, versionId: string) {
    const daySchedules: Prisma.DayScheduleCreateManyInput[] = [];
    const outages: Prisma.OutageCreateManyInput[] = [];
    const intervalsBySubQueue = new Map<string, Interval[]>();

    for (const [dayKey, subQueues] of Object.entries(fact.data)) {
      const dayStart = new Date(Number(dayKey) * 1000);
      const kyivDate = formatInTimeZone(dayStart, 'Europe/Kyiv', 'yyyy-MM-dd');
      const day = new Date(`${kyivDate}T00:00:00Z`);

      for (const [subQueueCode, hours] of Object.entries(subQueues)) {
        const dayIntervals = toOutages(dayStart, hours);
        const collected = intervalsBySubQueue.get(subQueueCode) ?? [];
        collected.push(...dayIntervals);
        intervalsBySubQueue.set(subQueueCode, collected);

        const slots: SlotStatus[] = [];
        for (let i = 0; i < 24; i++) {
          slots.push(hours[String(i + 1)]);
        }

        daySchedules.push({
          versionId,
          subQueueCode,
          day,
          slots,
        });
      }
    }

    for (const [subQueueCode, intervals] of intervalsBySubQueue) {
      outages.push(
        ...mergeAdjacent(intervals).map((o) => ({
          ...o,
          versionId,
          subQueueCode,
        })),
      );
    }

    return { daySchedules, outages };
  }

  async saveNotice(text: string | null): Promise<void> {
    const isEmergency = /графік[^.]*не ді/i.test(text ?? '');
    await this.prisma.client.sourceNotice.upsert({
      where: { id: 1 },
      create: { id: 1, text, isEmergency },
      update: { text, isEmergency },
    });
  }
  async sync(fact: Fact): Promise<string> {
    const updatedAt = this.convertDate(fact.update);

    const last = await this.prisma.client.scheduleVersion.findFirst({
      orderBy: { sourceUpdatedAt: 'desc' },
      select: { sourceUpdatedAt: true, id: true },
    });

    if (last && last.sourceUpdatedAt.getTime() === updatedAt.getTime()) {
      this.logger.log('Schedule unchanged');
      return last.id;
    }

    const versionId = await this.prisma.client.$transaction(async (tx) => {
      const version = await tx.scheduleVersion.create({
        data: {
          sourceUpdatedAt: updatedAt,
          raw: fact,
        },
      });

      const { daySchedules, outages } = this.buildRows(fact, version.id);

      await tx.daySchedule.createMany({ data: daySchedules });
      await tx.outage.createMany({ data: outages });

      return version.id;
    });

    this.logger.log(`Saved schedule version ${fact.update}`);
    return versionId;
  }
}

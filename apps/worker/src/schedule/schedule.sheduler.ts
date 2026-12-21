import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { SCHEDULE_QUEUE } from '@outage/shared';
import { Queue } from 'bullmq';

@Injectable()
export class ScheduleScheduler implements OnModuleInit {
  constructor(@InjectQueue(SCHEDULE_QUEUE) private readonly queue: Queue) {}

  async onModuleInit() {
    await this.queue.upsertJobScheduler(
      'sync-schedule', // id расписания
      { every: 15 * 60 * 1000 }, // каждые 15 минут
      {
        name: 'sync',
        opts: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 10_000 },

          removeOnComplete: 100, // хранить последние 100 выполненных
          removeOnFail: 500,
        },
      },
    );

    await this.queue.add(
      'sync',
      {},
      {
        jobId: 'sync-on-startup', // защита от дублей, если стартуют 2 воркера
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }
}

import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { SCHEDULE_QUEUE } from '@outage/shared';
import { Job } from 'bullmq';
import { ParserService } from '../parser/parser.service';
import { ScheduleService } from './schedule.service';
import { NotificationsScheduler } from '../notifications/notifications.scheduler';
import { ScheduleChangesService } from '../notifications/schedule-changes.service';

@Processor(SCHEDULE_QUEUE)
export class ScheduleProcessor extends WorkerHost {
  private readonly logger = new Logger(ScheduleProcessor.name);

  constructor(
    private readonly parser: ParserService,
    private readonly schedule: ScheduleService,
    private readonly notifications: NotificationsScheduler,
    private readonly scheduleChanges: ScheduleChangesService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    this.logger.log(
      `Job ${job.name} #${job.id}, attempt ${job.attemptsMade + 1}`,
    );
    const { fact, updatedAt, attention } = await this.parser.getSource();
    await this.schedule.saveNotice(attention);
    const versionId = await this.schedule.sync(fact, updatedAt);
    await this.notifications.scheduleForVersion(versionId);
    await this.scheduleChanges.notifyChanges(versionId);
  }
}

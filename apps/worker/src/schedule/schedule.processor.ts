import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { SCHEDULE_QUEUE } from '@outage/shared';
import { Job } from 'bullmq';
import { ParserService } from '../parser/parser.service';
import { ScheduleService } from './schedule.service';

@Processor(SCHEDULE_QUEUE)
export class ScheduleProcessor extends WorkerHost {
  private readonly logger = new Logger(ScheduleProcessor.name);

  constructor(
    private readonly parser: ParserService,
    private readonly schedule: ScheduleService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    this.logger.log(
      `Job ${job.name} #${job.id}, attempt ${job.attemptsMade + 1}`,
    );
    const fact = await this.parser.getFact();
    await this.schedule.sync(fact);
  }
}

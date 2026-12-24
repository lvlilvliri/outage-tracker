import { Module } from '@nestjs/common';
import { ScheduleService } from './schedule.service';
import { ParserModule } from '../parser/parser.module';
import { BullModule } from '@nestjs/bullmq';
import { SCHEDULE_QUEUE } from '@outage/shared';
import { ScheduleProcessor } from './schedule.processor';
import { ScheduleScheduler } from './schedule.sheduler';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: SCHEDULE_QUEUE }),
    ParserModule,
    NotificationsModule,
  ],
  providers: [ScheduleService, ScheduleProcessor, ScheduleScheduler],
  exports: [ScheduleModule],
})
export class ScheduleModule {}

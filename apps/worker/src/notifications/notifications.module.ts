import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { BullModule } from '@nestjs/bullmq';
import { NOTIFY_QUEUE, SEND_QUEUE } from '@outage/shared';
import { NotificationsProcessor } from './notifications.proccesor';
import { NotificationsScheduler } from './notifications.scheduler';
import { SendProcessor } from './send.processor';
import { TelegramModule } from '../telegram/telegram.module';
import { ScheduleChangesService } from './schedule-changes.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: NOTIFY_QUEUE }),
    BullModule.registerQueue({ name: SEND_QUEUE }),
    TelegramModule,
  ],
  providers: [
    NotificationsService,
    NotificationsProcessor,
    NotificationsScheduler,
    ScheduleChangesService,
    SendProcessor,
  ],
  exports: [NotificationsScheduler, ScheduleChangesService],
})
export class NotificationsModule {}

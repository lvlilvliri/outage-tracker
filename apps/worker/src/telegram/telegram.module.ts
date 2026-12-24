import { Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { UsersService } from '../users/users.service';
import { SubscriptionService } from '../subscription/subscription.service';

@Module({
  providers: [TelegramService, UsersService, SubscriptionService],
  exports: [TelegramService],
})
export class TelegramModule {}

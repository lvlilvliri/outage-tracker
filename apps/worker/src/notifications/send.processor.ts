import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { SEND_QUEUE } from '@outage/shared';
import { PrismaService } from '../prisma/prisma.service';
import { Job, Queue, UnrecoverableError } from 'bullmq';
import { Logger } from '@nestjs/common';
import { TelegramService } from '../telegram/telegram.service';
import { GrammyError } from 'grammy';

type SendJob = { chatId: string; text: string };

@Processor(SEND_QUEUE, {
  limiter: { max: 25, duration: 1000 }, // не больше 25 сообщений в секунду
})
export class SendProcessor extends WorkerHost {
  private readonly logger = new Logger(SendProcessor.name);
  constructor(
    @InjectQueue(SEND_QUEUE) private readonly sendQueue: Queue,
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {
    super();
  }

  async process(job: Job<SendJob>): Promise<any> {
    const { chatId, text } = job.data;

    try {
      await this.telegram.sendMessage(chatId, text);
    } catch (e) {
      if (e instanceof GrammyError && e.error_code === 403) {
        await this.prisma.client.subscription.deleteMany({
          where: { user: { telegramId: BigInt(chatId) } },
        });
        this.logger.warn(
          `User ${chatId} blocked the bot, subscriptions removed`,
        );
        throw new UnrecoverableError('Bot blocked by user');
      }
      throw e;
    }
  }
}

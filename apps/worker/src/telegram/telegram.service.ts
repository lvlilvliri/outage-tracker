import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Bot, InlineKeyboard } from 'grammy';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { SubscriptionService } from '../subscription/subscription.service';
import { UnknownSubQueueError } from '../subscription/subscription.errors';
import { isThursday } from 'date-fns';
import { formatQueueStatus } from './format';

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private readonly bot: Bot;
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly subscription: SubscriptionService,
  ) {
    this.bot = new Bot(this.config.getOrThrow<string>('TELEGRAM_BOT_TOKEN'));
  }

  sendMessage(chatId: string, text: string) {
    return this.bot.api.sendMessage(chatId, text);
  }
  onModuleInit() {
    this.registerCommands();

    // без await: start() не завершается, пока бот работает
    this.bot
      .start({
        onStart: (me) => {
          this.logger.log(`Bot @${me.username} started`);
          this.bot.api
            .setMyCommands([
              { command: 'start', description: 'Розпочати роботу' },
              { command: 'add', description: 'Підписатися на свою чергу' },
              {
                command: 'now',
                description:
                  'Дізнатися найближчий інтервал відключення своєї черги',
              },

              { command: 'list', description: 'Вивести список своїх підписок' },
              { command: 'remove', description: 'Відписатись від черги' },
            ])
            .catch((e) => this.logger.warn('setMyCommands works incorrectly'));
        },
      })
      .catch((e) => this.logger.error('Bot crashed', e));
  }

  async onModuleDestroy() {
    await this.bot.stop();
  }

  private registerCommands() {
    this.bot.command('start', async (ctx) => {
      if (!ctx.from) return;
      await this.users.findOrCreateByTelegramId(BigInt(ctx.from.id));
      await ctx.reply('Привіт! Підпишись на свою чергу: /add');
    });

    this.bot.command('add', async (ctx) => {
      const subqueue = await this.prisma.client.subQueue.findMany({
        orderBy: { code: 'asc' },
      });

      if (subqueue.length === 0) {
        this.logger.error('Subqueue not found or prisma down.');
        return ctx.reply('Не вдалося завантажити черги, спробуйте пізніше');
      }
      const menuKeyboard = new InlineKeyboard();

      for (let i = 0; i < subqueue.length; i++) {
        menuKeyboard.text(
          subqueue[i].code.replace('GPV', ''),
          `choice_${subqueue[i].code}`,
        );
        if (i % 4 === 3) menuKeyboard.row();
      }

      menuKeyboard
        .text('Не знаєте свою чергу?')
        .url('Сайт ДТEК ↗', 'https://www.dtek-oem.com.ua/ua/shutdowns');

      await ctx.reply('Оберіть свою чергу:', {
        reply_markup: menuKeyboard,
      });
    });

    this.bot.callbackQuery(/^choice_(.+)$/, async (ctx) => {
      await ctx.answerCallbackQuery();
      if (!ctx.from) return;
      const selectedId = ctx.match[1];

      await this.users.findOrCreateByTelegramId(BigInt(ctx.from.id));

      try {
        await this.subscription.updateOrCreateSubscriptionByTelegramId(
          BigInt(ctx.from.id),
          selectedId,
        );
      } catch (e) {
        if (e instanceof UnknownSubQueueError)
          return ctx.editMessageText('Такої черги не існує');
        throw e;
      }

      await ctx.editMessageText(
        `✅ Ви підписані на чергу: ${selectedId.replace('GPV', '')}. `,
      );
    });

    this.bot.command('list', async (ctx) => {
      if (!ctx.from) return;
      const queues = await this.subscription.getListOfSubqueuesByTelegramId(
        BigInt(ctx.from.id),
      );
      if (queues.length === 0)
        return ctx.reply('«Підписок немає. Додайте підписку: /add»');

      ctx.reply(
        `Ваші черги:\n${queues.map((q) => `• ${q.subQueueCode.replace('GPV', '')}`).join('\n')}`,
      );
    });

    this.bot.command('remove', async (ctx) => {
      if (!ctx.from) return;
      const queues = await this.subscription.getListOfSubqueuesByTelegramId(
        BigInt(ctx.from.id),
      );
      if (queues.length === 0) {
        return ctx.reply('«Підписок немає. Додайте підписку: /add»');
      }

      const menuKeyboard = new InlineKeyboard();
      for (let i = 0; i < queues.length; i++) {
        menuKeyboard.text(
          queues[i].subQueueCode.replace('GPV', ''),
          `unsub_${queues[i].subQueueCode}`,
        );
      }

      ctx.reply(`Відписатися від черги:`, { reply_markup: menuKeyboard });
    });

    this.bot.callbackQuery(/^unsub_(.+)$/, async (ctx) => {
      await ctx.answerCallbackQuery();
      if (!ctx.from) return;
      const selectedId = ctx.match[1];

      const count =
        await this.subscription.removeSubscriptionByTelegramIdAndCode(
          BigInt(ctx.from.id),
          selectedId,
        );

      if (count === 0) {
        return ctx.editMessageText('Ви вже не підписані на цю чергу');
      }

      await ctx.editMessageText(
        `🗑 Ви відписались від черги: ${selectedId.replace('GPV', '')}. `,
      );
    });

    this.bot.command('now', async (ctx) => {
      if (!ctx.from) return;

      const statuses = await this.subscription.getNearestOutages(
        BigInt(ctx.from.id),
      );

      if (statuses.length === 0) {
        return ctx.reply('Підписок немає. Додайте: /add');
      }

      const notice = await this.prisma.client.sourceNotice.findUnique({
        where: { id: 1 },
      });

      const now = new Date();
      const warning = notice?.isEmergency
        ? '🚨 Екстрені відключення: графіки зараз не діють\n\n'
        : '';
      await ctx.reply(
        warning + statuses.map((s) => formatQueueStatus(s, now)).join('\n\n'),
      );
    });

    this.bot.catch(async (err) => {
      this.logger.error(`Update ${err.ctx.update.update_id} failed`, err.error);
      await err.ctx
        .reply('Щось пішло не так, спробуйте пізніше')
        .catch(() => {});
    });
  }
}

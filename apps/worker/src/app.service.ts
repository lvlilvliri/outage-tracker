import { Injectable, Logger } from '@nestjs/common';
import { ParserService } from './parser/parser.service';
import { ScheduleService } from './schedule/schedule.service';

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);
  constructor(
    private readonly parser: ParserService,
    private readonly schedule: ScheduleService,
  ) {}

  async onApplicationBootstrap() {
    try {
      const fact = await this.parser.getFact();
      await this.schedule.sync(fact);
    } catch (e) {
      this.logger.error('Parsing failed', e);
    }
  }

  getHello(): string {
    return 'Hello World!';
  }
}

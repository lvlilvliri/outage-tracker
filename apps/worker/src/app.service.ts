import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import { ParserService } from './parser/parser.service';

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);
  constructor(private readonly parser: ParserService) {}

  async onApplicationBootstrap() {
    try {
      const fact = await this.parser.getFact();
      const days = Object.keys(fact.data);

      this.logger.log(`update: ${fact.update}`);
      this.logger.log(`days: ${days.join(', ')}`);
      this.logger.log(
        `subQueues in first day: ${Object.keys(fact.data[days[0]]).length}`,
      );
    } catch (e) {
      this.logger.error('Parsing failed', e);
    }
  }

  getHello(): string {
    return 'Hello World!';
  }
}

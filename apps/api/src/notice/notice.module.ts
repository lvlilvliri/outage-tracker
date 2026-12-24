import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NoticeController } from './notice.controller';
import { NoticeService } from './notice.service';

@Module({
  controllers: [NoticeController],
  providers: [NoticeService, PrismaService],
})
export class NoticeModule {}

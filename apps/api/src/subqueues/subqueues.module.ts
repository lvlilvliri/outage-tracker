import { Module } from '@nestjs/common';
import { SubqueuesService } from './subqueues.service';
import { SubqueuesController } from './subqueues.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [SubqueuesController],
  providers: [SubqueuesService, PrismaService],
})
export class SubqueuesModule {}

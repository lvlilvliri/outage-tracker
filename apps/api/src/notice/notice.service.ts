import { Injectable } from '@nestjs/common';
import type { NoticeResponse } from '@outage/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NoticeService {
  constructor(private readonly prisma: PrismaService) {}

  // объект-обёртка: на голый null Nest отправил бы пустое тело, а не JSON
  async getNotice(): Promise<NoticeResponse> {
    const row = await this.prisma.client.sourceNotice.findUnique({
      where: { id: 1 },
    });

    return {
      notice: row?.text
        ? { text: row.text, isEmergency: row.isEmergency }
        : null,
    };
  }
}

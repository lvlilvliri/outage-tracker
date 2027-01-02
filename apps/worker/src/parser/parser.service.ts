import { Injectable } from '@nestjs/common';
import { Fact } from '@outage/shared';
import { join } from 'path';

const SOURCE_URL =
  'https://raw.githubusercontent.com/uapowerguardkit/outage-data-ua/main/data/odesa.json';
@Injectable()
export class ParserService {
  async getSource(): Promise<{
    fact: Fact;
    updatedAt: Date;
    attention: string | null;
  }> {
    const res = await fetch(SOURCE_URL, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Schedule source responded ${res.status}`);

    const { fact, lastUpdated, attention } = (await res.json()) as {
      fact?: Fact;
      lastUpdated?: string;
      attention?: { text?: string } | null;
    };
    if (!fact?.data || !lastUpdated) {
      throw new Error('Unexpected source format');
    }

    return {
      fact,
      updatedAt: new Date(lastUpdated),
      attention: attention?.text ?? null,
    };
  }
}

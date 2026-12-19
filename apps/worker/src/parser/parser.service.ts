import { Injectable, Logger } from '@nestjs/common';
import { Fact } from '@outage/shared';
import { join } from 'path';

@Injectable()
export class ParserService {
  private readonly logger = new Logger(ParserService.name);

  //   async fetchPage(): Promise<string> {
  //     const res = await fetch('https://www.dtek-oem.com.ua/ua/shutdowns', {
  //       headers: {
  //         'User-Agent':
  //           'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3',
  //         'Accept-Language': 'uk-UA,uk;q=0.9',
  //       },
  //       signal: AbortSignal.timeout(15_000),
  //     });

  //     if (!res.ok) {
  //       const body = await res.text();
  //       this.logger.warn(`status: ${res.status}`);
  //       this.logger.warn(`server: ${res.headers.get('server')}`);
  //       this.logger.warn(
  //         `headers: ${JSON.stringify(Object.fromEntries(res.headers))}`,
  //       );
  //       this.logger.warn(`body: ${body.slice(0, 500)}`);
  //       throw new Error(`DTEK responded ${res.status}`);
  //     }

  //     return res.text();
  //   }

  async fetchPage(): Promise<string> {
    const filePath = join(process.cwd(), 'test', 'fixtures', 'shutdowns.html');
    return require('fs').readFileSync(filePath, 'utf-8');
  }

  extractFact(html: string): Fact {
    const marker = 'DisconSchedule.fact = ';
    const start = html.indexOf(marker);
    if (start === -1) {
      throw new Error('Failed to find fact marker in HTML');
    }
    const startIndex = start + marker.length;
    const candidates = [
      html.indexOf('\n', startIndex),
      html.indexOf('</script>', startIndex),
    ].filter((i) => i !== -1);
    const endIndex =
      candidates.length > 0 ? Math.min(...candidates) : html.length;
    const json = html.substring(startIndex, endIndex).trim().replace(/;$/, '');
    return JSON.parse(json) as Fact;
  }

  async getFact(): Promise<Fact> {
    const html = await this.fetchPage();
    return this.extractFact(html);
  }
}

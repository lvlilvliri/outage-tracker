import { ParserService } from './parser.service';

describe('ParserService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('accepts a schedule without fact.update', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({
        fact: { update: null, today: 1798581600, data: {} },
        lastUpdated: '2026-12-30T20:31:22.610Z',
        attention: { text: 'Екстрені відключення' },
      }),
    );

    const source = await new ParserService().getSource();

    expect(source.updatedAt).toEqual(new Date('2026-12-30T20:31:22.610Z'));
    expect(source.attention).toBe('Екстрені відключення');
  });
});

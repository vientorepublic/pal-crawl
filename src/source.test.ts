import { EventEmitter } from 'node:events';
import type { IncomingHttpHeaders } from 'node:http';
import iconv from 'iconv-lite';
import {
  type NsmDetailSourceCrawler,
  PalCrawl,
  extractProposalReasonSource,
  NsmLmSts,
  LikmsCrawler,
  LikmsNsmAdapter,
  LikmsStateCrawler,
  PalParser,
  NsmLmStsParser,
  LikmsDetailParser,
} from './index';

const body = '제안이유 및 주요내용<br> 현행법은  A.<br><br> 이에 B.';
const pal = (value: string) =>
  `<div class="card-wrap"><div class="item"><h4>제안이유 및 주요내용</h4><div class="desc">${value}</div></div></div>`;
const nsm = (value: string) =>
  `<table><tr><th>발의정보</th><td></td></tr><tr><th>제안이유</th><td><pre>${value}</pre></td></tr></table>`;
const fragment = (value: string) => `<pre id="prntSummary">${value}</pre>`;

test('retains exact 46056f0 parser outputs', () => {
  expect(new PalParser().parseContent(pal(body)).proposalReason).toBe(
    '제안이유 및 주요내용 현행법은 A. 이에 B.',
  );
  expect(new NsmLmStsParser().parseDetail(nsm(body)).proposalReason).toBe(
    '제안이유 및 주요내용\n현행법은 A.\n\n이에 B.',
  );
  expect(new LikmsDetailParser().parseProposalReason(fragment(body))).toBe(
    '현행법은 A.\n이에 B.',
  );
});

const mockRequest = jest.fn();
jest.mock('https', () => ({
  request: (...args: unknown[]) => mockRequest(...args),
}));

beforeEach(() => {
  mockRequest.mockReset();
});

function respond(
  value: string | Buffer | 'timeout' | Error,
  headers: IncomingHttpHeaders = {},
) {
  mockRequest.mockImplementationOnce(
    (_url: URL, _options: unknown, callback: (res: EventEmitter) => void) => {
      const request = Object.assign(new EventEmitter(), {
        write: jest.fn(),
        destroy: jest.fn(),
        setTimeout: jest.fn(),
        end: () =>
          queueMicrotask(() => {
            if (value === 'timeout') {
              request.emit('timeout');
              return;
            }
            if (value instanceof Error) {
              request.emit('error', value);
              return;
            }
            const response = Object.assign(new EventEmitter(), {
              statusCode: 200,
              headers,
            });
            callback(response);
            const bytes = Buffer.from(value);
            response.emit('data', bytes.subarray(0, 3));
            response.emit('data', bytes.subarray(3));
            response.emit('end');
          }),
      });
      return request;
    },
  );
}

const tricky =
  ' \r\n  한글\tⓐ\r\n\n\n\r   들여쓰기\u00a0\u200b\u2028\u2029&nbsp;&amp;&#160;<br><br/><p>문단</p><div>가</div><pre>  !</pre>  ';
const config = { retryCount: 0, hydrateProposalReason: false };
test.each([
  body,
  tricky,
  '제안이유 및 주요내용\n제안이유 및 주요내용\n내용',
  '제안이유 및 주요내용 본문',
  '본문 제안이유 및 주요내용 중간',
  '',
  '제목 없음',
])('preserves raw text and legacy data for fixture %#', async (value) => {
  const p = new PalCrawl(config);
  const n = new NsmLmSts(config);
  const l = new LikmsCrawler(config);
  for (const [run, capture, inputs] of [
    [
      () => p.getContent('id'),
      () => p.getContentWithSource('id'),
      [pal(value)],
    ],
    [
      () => p.getDoneContent('id'),
      () => p.getDoneContentWithSource('id'),
      [pal(value)],
    ],
    [() => n.getDetail('1'), () => n.getDetailWithSource('1'), [nsm(value)]],
    [
      () => l.getProposalReason('id'),
      () => l.getProposalReasonWithSource('id'),
      ['<form></form>', fragment(value)],
    ],
  ] as const) {
    mockRequest.mockClear();
    inputs.forEach((html) => respond(html));
    const original = await run();
    expect(mockRequest).toHaveBeenCalledTimes(inputs.length);
    inputs.forEach((html) => respond(html));
    const result = await capture();
    expect(result.data).toStrictEqual(original);
    expect(mockRequest).toHaveBeenCalledTimes(inputs.length * 2);
    expect(result.sources.map((s) => s.html)).toStrictEqual(inputs);
    expect(result.sources.map((s) => s.parserInput)).toStrictEqual(inputs);
    expect(result.sources.map((s) => s.bodyBytes)).toStrictEqual(
      inputs.map((html) => Buffer.from(html)),
    );
  }
});

test('records the winning decoder, never the re-encoded text or request secrets', async () => {
  const html = pal('대한민국 국회');
  const bytes = iconv.encode(html, 'cp949');
  respond(bytes, {
    'content-type': 'text/html; charset=utf-8',
    'set-cookie': ['token=secret'],
  });
  const p = new PalCrawl({
    ...config,
    customHeaders: { Authorization: 'secret' },
  });
  const { sources, data } = await p.getContentWithSource('secret');
  expect(data.proposalReason).toBe('대한민국 국회');
  expect(sources[0]).toMatchObject({
    availability: 'complete',
    source: 'pal',
    kind: 'document',
    bodyBytes: bytes,
    html,
    declaredCharset: 'utf-8',
    decodedCharset: 'cp949',
    providesProposalReason: true,
  });
  expect(JSON.stringify(sources)).not.toContain('secret');
});

test('does not mislabel an unsupported content encoding as an original body', async () => {
  respond('opaque', { 'content-encoding': 'custom' });
  const { sources } = await new NsmLmSts(config).getDetailWithSource('1');
  expect(sources[0]).toMatchObject({
    availability: 'unsupported-content-encoding',
    parserInput: 'opaque',
  });
  expect(extractProposalReasonSource(sources[0])).toBeNull();
  expect(sources[0].bodyBytes).toBeUndefined();
  expect(sources[0].html).toBeUndefined();
});

test('links PAL hydration to the actual fragment without a refetch', async () => {
  const p = new PalCrawl();
  for (let i = 0; i < 2; i++) {
    respond('');
    respond('<form></form>');
    respond(fragment(body));
  }
  const original = await p.getContent('id');
  expect(mockRequest).toHaveBeenCalledTimes(3);
  const { data, sources } = await p.getContentWithSource('id');
  expect(data).toStrictEqual(original);
  expect(data.proposalReason).toBe('현행법은 A.\n이에 B.');
  expect(
    sources.map((s) => [s.source, s.role, s.providesProposalReason, s.html]),
  ).toEqual([
    ['pal', 'detail', false, ''],
    ['likms', 'detail', false, '<form></form>'],
    ['likms', 'bill-info', true, fragment(body)],
  ]);
  expect(mockRequest).toHaveBeenCalledTimes(6);
});

test.each([new Error('network'), 'timeout', ''])(
  'keeps optional failure behavior %#',
  async (failure) => {
    respond('<div/>');
    respond('page');
    respond(failure);
    const { data, sources } = await new PalCrawl({
      retryCount: 0,
    }).getDoneContentWithSource('id');
    expect(data.proposalReason).toBeNull();
    expect(sources).toHaveLength(failure === '' ? 3 : 2);
    expect(sources.some((s) => s.providesProposalReason)).toBe(false);
    expect(mockRequest).toHaveBeenCalledTimes(3);
  },
);

test('propagates required errors and skips empty identifiers as before', async () => {
  respond('timeout');
  await expect(new NsmLmSts(config).getDetailWithSource('1')).rejects.toThrow(
    'Request timeout',
  );
  await expect(
    new LikmsCrawler(config).getProposalReasonWithSource(' '),
  ).resolves.toEqual({ data: null, sources: [] });
  expect(mockRequest).toHaveBeenCalledTimes(1);
});

test.each(['', 'fragment', 'page'])(
  'marks adapter precedence independently of text equality %#',
  async (value) => {
    const a = new LikmsNsmAdapter(config);
    for (let i = 0; i < 2; i++) {
      respond('{"data":{"billId":"PRC_1"}}');
      respond(fragment('page'));
      respond(fragment(value));
    }
    const original = await a.getDetail('123');
    const { data, sources } = await a.getDetailWithSource('123');
    expect(data).toStrictEqual(original);
    expect(data.proposalReason).toBe(value || 'page');
    expect(sources.map((s) => s.role)).toEqual([
      'lookup',
      'detail',
      'bill-info',
    ]);
    expect(sources[0].html).toBeUndefined();
    expect(
      sources.filter((s) => s.providesProposalReason).map((s) => s.role),
    ).toEqual([value ? 'bill-info' : 'detail']);
    expect(mockRequest).toHaveBeenCalledTimes(6);
  },
);

test('isolates concurrent captures and ordinary calls on the same instance', async () => {
  const p = new PalCrawl(config);
  for (const id of ['first', 'ordinary', 'second']) respond(pal(id));
  const [first, ordinary, second] = await Promise.all([
    p.getContentWithSource('a'),
    p.getContent('b'),
    p.getContentWithSource('c'),
  ]);
  expect(ordinary).not.toHaveProperty('sources');
  expect(ordinary.proposalReason).toBe('ordinary');
  for (const result of [first, second]) {
    expect(result.sources.map((s) => s.html)).toEqual([
      pal(String(result.data.proposalReason)),
    ]);
  }
  expect(mockRequest).toHaveBeenCalledTimes(3);
});

test('associates state search and parallel hydration by original row even for duplicate IDs', async () => {
  const crawler = new LikmsStateCrawler({
    hydrateProposalReason: true,
    retryCount: 0,
  });
  const rows =
    '<table>' +
    [true, false, true]
      .map(
        (flag) =>
          `<tr><td class="align_left"><a data-bill-id="id" onclick="${flag ? 'openSummaryPopup()' : ''}">name</a></td></tr>`,
      )
      .join('') +
    '</table>';
  respond('<meta name="_csrf" content="fixture">');
  respond(rows);
  for (const value of ['A', 'B']) {
    respond('page');
    respond(fragment(value));
  }
  const { data, sources } = await crawler.searchWithSource();
  expect(data.items.map((i) => i.proposalReason)).toEqual(['A', null, 'B']);
  expect(sources.map((s) => s.role)).toEqual([
    'session',
    'list',
    'detail',
    'bill-info',
    'detail',
    'bill-info',
  ]);
  expect(mockRequest).toHaveBeenCalledTimes(6);
  respond('pageC');
  respond('pageD');
  respond(fragment('C'));
  respond(fragment('D'));
  const batch = await crawler.hydrateProposalReasonsWithSource(data.items, {
    concurrency: 2,
    delayMs: 0,
  });
  expect(batch.data.map((i) => i.proposalReason)).toEqual(['C', null, 'D']);
  for (const index of [0, 2]) {
    const value = batch.data[index].proposalReason;
    expect(
      batch.sources
        .filter((s) => s.itemIndex === index)
        .map((s) => [s.html, s.providesProposalReason]),
    ).toEqual([
      ['page' + value, false],
      [fragment(String(value)), true],
    ]);
  }
  expect(mockRequest).toHaveBeenCalledTimes(10);
});

test.each([pal, nsm, fragment])(
  'extracts the exact section and a separate formatted view %#',
  async (wrap) => {
    const html = wrap(body);
    if (wrap === fragment) respond('page');
    respond(html);
    const result =
      wrap === pal
        ? await new PalCrawl(config).getContentWithSource('id')
        : wrap === nsm
          ? await new NsmLmSts(config).getDetailWithSource('1')
          : await new LikmsCrawler(config).getProposalReasonWithSource('id');
    const provider = result.sources.find((s) => s.providesProposalReason);
    if (!provider) throw new Error('Missing provider');
    const previous = mockRequest.mock.calls.length;
    expect(extractProposalReasonSource(provider)).toEqual({
      rawHtml: body,
      domText: '제안이유 및 주요내용 현행법은  A. 이에 B.',
      text: '제안이유 및 주요내용\n 현행법은  A.\n\n 이에 B.',
    });
    expect(mockRequest).toHaveBeenCalledTimes(previous);
    expect(provider.html).toBe(html);
  },
);

test('preserves exact source offsets, empty paragraphs, indentation and decoded entities', async () => {
  const raw =
    '\r\n\t A&nbsp;&amp;\u200b\rB<BR /><br>  C<p>D</p><p></p><div>E</div><pre> F  G</pre>';
  respond(pal(raw));
  const { sources } = await new PalCrawl(config).getContentWithSource('id');
  expect(extractProposalReasonSource(sources[0])).toMatchObject({
    rawHtml: raw,
    text: '\n\t A\u00a0&\u200b\nB\n\n  C\nD\n\nE\n F  G',
  });
});

test('distinguishes absent, empty and unterminated reason sections', async () => {
  for (const [html, expected] of [
    ['', null],
    [pal(''), { rawHtml: '', domText: '', text: '' }],
    [
      pal('x').split('x</div>')[0] + 'x',
      { rawHtml: null, domText: 'x', text: 'x' },
    ],
  ] as const) {
    respond(html);
    const { sources } = await new PalCrawl(config).getContentWithSource('id');
    expect(extractProposalReasonSource(sources[0])).toEqual(expected);
  }
});

test('never substitutes display text for the tracked PAL reason', async () => {
  respond(pal('A<br>B'));
  const result = await new PalCrawl(config).getContentWithSource('id');
  const view = extractProposalReasonSource(result.sources[0]);
  expect(view?.text).toBe('A\nB');
  expect(result.data).toStrictEqual(
    new PalParser().parseContent(pal('A<br>B')),
  );
  expect(result.data.proposalReason).toBe('AB');
  expect(mockRequest).toHaveBeenCalledTimes(1);
});

test('accepts a caller-supplied DOM without claiming original HTTP content', () => {
  const parserInput = nsm('A<br><br>  B');
  const view = extractProposalReasonSource({
    kind: 'rendered-dom',
    source: 'nsm',
    parserInput,
  });
  expect(view).toEqual({ rawHtml: null, domText: 'A  B', text: 'A\n\n  B' });
  expect(mockRequest).not.toHaveBeenCalled();
});

test('both interchangeable detail clients support the extended port', async () => {
  const clients: NsmDetailSourceCrawler[] = [
    new NsmLmSts(config),
    new LikmsNsmAdapter(config),
  ];
  respond(nsm('A'));
  respond('{"data":{"billId":"PRC_1"}}');
  respond('page');
  respond(fragment('A'));
  for (const client of clients) {
    const { data, sources } = await client.getDetailWithSource('123');
    expect(data.proposalReason).toBe('A');
    expect(sources.filter((s) => s.providesProposalReason)).toHaveLength(1);
  }
  expect(mockRequest).toHaveBeenCalledTimes(4);
});

test.each([
  ['text/html; charset="UTF-8"; token=secret', 'utf-8'],
  ['text/html; othercharset=secret', undefined],
  ['text/html; charset=utf-8?token=secret', undefined],
  ['text/html', undefined],
])(
  'records only a bounded charset parameter %#',
  async (contentType, expected) => {
    respond(pal('A'), { 'content-type': contentType });
    const { sources } = await new PalCrawl(config).getContentWithSource('id');
    expect(sources[0].declaredCharset).toBe(expected);
    expect(JSON.stringify(sources)).not.toContain('secret');
  },
);

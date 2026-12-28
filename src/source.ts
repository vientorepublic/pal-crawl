import { AsyncLocalStorage } from 'node:async_hooks';
import { MIMEType } from 'node:util';
import { Config } from './config';

/** One successful HTTP response. Treat all captured content as untrusted. */
export type SourceArtifact = {
  source: 'pal' | 'nsm' | 'likms';
  kind: 'document' | 'fragment' | 'json';
  role: 'detail' | 'lookup' | 'bill-info' | 'session' | 'list';
  fetchedAt: string;
  statusCode?: number;
  /** HTTP Content-Type charset only; never inferred from HTML or a default. */
  declaredCharset?: string;
  /** Exact string consumed by the existing code, including JSON for lookup. */
  parserInput: string;
  /** True only for the response that supplied the returned reason. */
  providesProposalReason: boolean;
  /** Zero-based result position for state-list hydration, including duplicates. */
  itemIndex?: number;
} & (
  | {
      availability: 'complete';
      bodyBytes: Buffer;
      decodedCharset: string;
      /** Same string as parserInput for HTML responses; absent for JSON. */
      html?: string;
    }
  | {
      availability: 'unsupported-content-encoding';
      bodyBytes?: never;
      decodedCharset?: never;
      html?: never;
    }
);

export interface CrawlResultWithSource<T> {
  data: T;
  sources: SourceArtifact[];
}

interface Capture {
  sources: SourceArtifact[];
  itemIndex?: number;
}

// Bind only opt-in calls. Long-lived sockets may outlive the async operation.
const context = new AsyncLocalStorage<Capture>();

export async function withSource<T>(
  run: () => Promise<T>,
  itemIndex?: number,
): Promise<CrawlResultWithSource<T>> {
  const capture: Capture = { sources: [], itemIndex };
  try {
    const data = await context.run(capture, run);
    return { data, sources: capture.sources };
  } finally {
    capture.sources = [];
  }
}

export async function withItemSource<T>(
  index: number,
  run: () => Promise<T>,
): Promise<T> {
  const capture = context.getStore();
  if (!capture) return run();
  const result = await withSource(run, index);
  capture.sources.push(...result.sources);
  return result.data;
}

function describe(url: URL): Pick<SourceArtifact, 'source' | 'role' | 'kind'> {
  if (url.origin === Config.DOMAIN)
    return { source: 'pal', role: 'detail', kind: 'document' };
  if (url.origin === Config.NSM_DOMAIN)
    return { source: 'nsm', role: 'detail', kind: 'document' };
  switch (url.pathname) {
    case Config.LIKMS_FIND_BILL_URL:
      return { source: 'likms', role: 'lookup', kind: 'json' };
    case Config.LIKMS_BILL_INFO_URL:
      return { source: 'likms', role: 'bill-info', kind: 'fragment' };
    case Config.LIKMS_STATE_SEARCH_URL:
      return { source: 'likms', role: 'list', kind: 'fragment' };
    case Config.LIKMS_DETAIL_PAGE_URL:
      return { source: 'likms', role: 'detail', kind: 'document' };
    default:
      return { source: 'likms', role: 'session', kind: 'document' };
  }
}

// Parse metadata independently: it must never change legacy decoder selection.
function headerCharset(contentType?: string): string | undefined {
  if (!contentType) return undefined;
  try {
    const label = new MIMEType(contentType).params.get('charset');
    return label && /^[a-z0-9._-]{1,40}$/i.test(label)
      ? label.toLowerCase()
      : undefined;
  } catch {
    // Malformed header metadata must not turn a successful crawl into a retry.
    return undefined;
  }
}

export function recordResponse(
  url: URL,
  bodyBytes: Buffer,
  parserInput: string,
  decodedCharset: string,
  statusCode?: number,
  encoding?: string,
  contentType?: string,
): void {
  const capture = context.getStore();
  if (!capture) return;
  const description = describe(url);
  const declaredCharset = headerCharset(contentType);
  const base = {
    ...description,
    ...(declaredCharset ? { declaredCharset } : {}),
    fetchedAt: new Date().toISOString(),
    statusCode,
    parserInput,
    providesProposalReason: false,
    ...(capture.itemIndex === undefined
      ? {}
      : { itemIndex: capture.itemIndex }),
  };
  // Native https does not inflate encoded payloads. Never label those bytes as decoded.
  capture.sources.push(
    encoding && encoding.trim().toLowerCase() !== 'identity'
      ? { ...base, availability: 'unsupported-content-encoding' }
      : {
          ...base,
          availability: 'complete',
          bodyBytes,
          decodedCharset,
          ...(description.kind === 'json' ? {} : { html: parserInput }),
        },
  );
}

export function markReason(role: 'detail' | 'bill-info'): void {
  const sources = context.getStore()?.sources;
  if (!sources) return;
  for (let i = sources.length - 1; i >= 0; i--) {
    if (sources[i].role === role) {
      sources[i].providesProposalReason = true;
      return;
    }
  }
}

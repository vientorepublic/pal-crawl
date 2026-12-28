import * as cheerio from 'cheerio';
import type { SourceArtifact } from './source';

/** Caller-supplied serialized DOM, not an HTTP response. */
export interface RenderedDomInput {
  kind: 'rendered-dom';
  source: SourceArtifact['source'];
  parserInput: string;
}

export interface ProposalReasonSource {
  /** Exact inner slice of decoded HTML, null for rendered DOM or missing tag boundaries. */
  rawHtml: string | null;
  /** DOM text including entity decoding and HTML newline processing. */
  domText: string;
  /** Display only. Do not replace the tracked proposalReason with this value. */
  text: string;
}

function reasonElement($: cheerio.CheerioAPI, site: SourceArtifact['source']) {
  if (site === 'likms') return $('#prntSummary');
  if (site === 'nsm') {
    const cell = $('table')
      .has('th:contains("발의정보")')
      .first()
      .find('th:contains("제안이유")')
      .closest('tr')
      .find('td');
    const pre = cell.find('pre');
    return pre.length ? pre : cell;
  }
  return $('.card-wrap .item')
    .filter((_, item) =>
      $(item)
        .find('h4')
        .first()
        .text()
        .replace(/\s+/g, '')
        .includes('제안이유및주요내용'),
    )
    .find('.desc');
}

/**
 * Read one unambiguous reason section without fetching or modifying legacy data.
 * Returns null for missing, ambiguous or unavailable HTML. Never execute rawHtml.
 */
export function extractProposalReasonSource(
  source: SourceArtifact | RenderedDomInput,
): ProposalReasonSource | null {
  if (!source || !['pal', 'nsm', 'likms'].includes(source.source)) return null;
  const rendered = source.kind === 'rendered-dom';
  if (
    !rendered &&
    (source.availability !== 'complete' ||
      (source.role !== 'detail' && source.role !== 'bill-info'))
  ) {
    return null;
  }
  const html = rendered ? source.parserInput : source.html;
  if (typeof html !== 'string' || !html) return null;
  const $ = cheerio.load(html, { sourceCodeLocationInfo: !rendered });
  const element = reasonElement($, source.source);
  if (element.length !== 1) return null;
  const loc = element[0].sourceCodeLocation;
  const rawHtml =
    !rendered && loc?.startTag && loc.endTag
      ? html.slice(loc.startTag.endOffset, loc.endTag.startOffset)
      : null;
  const domText = element.text();
  // Insert one separator per sibling boundary, retaining empty blocks.
  const blocks = 'p, div, pre';
  element.find(blocks).each((_, node) => {
    if (node.prev) $(node).before('\n');
    if (node.next && !$(node.next).is(blocks)) $(node).after('\n');
  });
  element.find('br').replaceWith('\n');
  return { rawHtml, domText, text: element.text() };
}

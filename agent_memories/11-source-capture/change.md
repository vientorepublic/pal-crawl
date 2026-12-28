# Opt-in HTTP source capture

- Kind: decision
- Status: resolved
- Created: 2026-12-28
- Last verified: 2026-12-28
- Scope: PAL, NSM, LIKMS, adapter, transport and public types
- Change type: addition
- Evidence baseline: clean dev 46056f0 (2.3.7)

## Outcome and acceptance criteria

Keep parsed results and request counts identical while giving archive consumers exact
response bytes, decoder output and reason provenance per call and per hydrated row.
No LawCast changes, storage, normalization, browser automation or publication.

## Contracts and consumers

HttpClient concatenates chunks then selects UTF-8 or a legacy decoder; invalid
sequences and BOMs cannot be recovered by encoding its output. Cheerio decodes
entities and normalizes line endings. PalParser reads .desc text without br
boundaries, collapses whitespace, drops empty lines and strips a standalone
heading. NsmLmStsParser converts pre breaks and keeps blank lines. LikmsDetailParser
converts #prntSummary breaks but removes blank lines and the leading heading.
PAL may use LikmsCrawler's form GET then billInfo POST; the adapter also resolves
numbers via JSON and prefers the fragment over page data. State search uses a
session and list fragment before optional parallel hydration. NSM list hydration
only repairs titles. ScreenshotBase returns images, not parser input.

## Implementation plan

Freeze baseline strings, observe successful transport before parsing, mark reason
selection in crawlers and adapter, expose opt-in methods and types, document and
test packaged output. No endpoint or selector changes. Minor 2.4.0 proposed;
callers can keep using existing APIs without migration.

## Verification

Baseline build and in-band Jest: 252 passed, 11 live skipped. Checked the three
fixed strings against the baseline build.
Final local checks on Node 24.22.1 / npm 12.2.0: typecheck, lint, build,
in-band Jest (272 passed including 20 new, 11 live skipped), drift:self-test
(43/43), drift:contracts (44 selectors), verify:dist (18/18). npm pack hit
a cache permission error then succeeded with a temporary cache. TypeScript
compiled legacy consumer and README examples against the extracted package;
all baseline declaration lines remain, CJS and ESM smoke tests passed.

## Completion and handoff

Implemented locally using AsyncLocalStorage with per-row child captures.
The existing HTTPS client does not inflate content encodings; such responses
expose parser input only. No clean install. Live follow-up below. Remote preflight failed (DNS/auth); remote freshness unverified.
No commit or publication. Recheck integration base, version and install
gates before release.

## Follow-up: reason formatting

The first five live PAL samples contained 33 br elements but zero LF characters
in legacy output. Add an explicit offline extractor for exact HTML slices, DOM
text, and paragraph-aware text. Keep legacy data unchanged and compare the
same IDs against independent response and DOM observations.

Implemented extractProposalReasonSource in src/reason-source.ts. It uses source
locations, not serialization, for rawHtml. DOM and display text are separate.
Legacy parsers and HTTP paths did not change. Follow-up verification: typecheck,
lint, build, Jest (277 passed, 11 opt-in skipped), drift self-tests (43), contracts
(44 selectors), dist checks (18). Separate live sampling on 2026-12-28:
PAL 2224332, 2224346, 2224347, 2224331, 2224339 had 20 DOM newlines plus 33 br
elements; all 53 retained in text. NSM and LIKMS 2224332 also matched. LIKMS
initially produced no response, then succeeded with a 35-second timeout using
bill-info. None of these seven samples contained nested p/div/pre blocks;
block behavior was tested offline. No publication.

## Compatibility hardening

Limit the follow-up to optional interfaces, safe charset metadata and source
provenance. Keep display text out of tracked results. Require identical legacy
outputs, request counts and LawCast event decisions before accepting changes.

Added the separate NsmDetailSourceCrawler port, RenderedDomInput (never
returns rawHtml) and optional declaredCharset from HTTP Content-Type. No
new requirements on legacy clients. Keep section.text out of tracked fields:
PAL A<br>B and LIKMS heading retention both caused synthetic v2 changes when
substituted for the old value in a local LawCast event-builder replay.

2026-12-28: typecheck, lint, Jest (284 passed, 11 skipped), build, 43 drift
self-tests, contracts, 18 dist checks, npm pack, strict README examples and
CJS/ESM smoke checks passed. LawCast backend 5321682 temporary copies:
installed 2.3.7 and candidate both compiled and passed 349 tests in ten suites.
63 differential cases matched (117 mocked requests per variant); 200 event
checks passed. No live rerun, production database, downstream code edits or
release. Caller-owned browser sessions still need to pass the actual parser input.

## 2.4.0 release gate

Publication authorized after regression review. Base origin/dev and origin/main
46056f0; 2.4.0 is an additive minor. Node 24.22.1, npm 12.2.0: npm i and npm ci
changed no dependency resolutions; lock SHA-256
7bcc3fbbb7a979eb14abaa26b7754d55824610fa84daa1125a52e1c0a927a7ee.
Five existing high audit findings remain on the domutils path (see topic 10).

Passed 13 release guards, typecheck, lint, 284 offline tests, build, 43 drift
self-tests, manifest verification, 18 offline and 28 live dist checks, and 18
live contracts without skips. The first LIKMS live run found no namesake in
the first ten names among 30. Removed only that sample cutoff; one page,
sequential and early-exit, with all original assertions. All 11 live tests
passed on rerun. Repeated local gates and packing; the test-only change left
the reviewed 30-file tarball identical to release:dry.

LawCast backend 5321682: fresh temporary copies using installed 2.3.7 and
packed 2.4.0 both passed tsc and 349 tests; 63 differential cases and 200
event checks matched. Strict examples and CJS/ESM smoke checks passed.
No LawCast update. GitHub integration, release and npm OIDC staging with
human approval remain separate from these local checks.

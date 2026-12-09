# Candidate contract sampling false positive

- Kind: investigation
- Status: resolved
- Created: 2026-12-09
- Last verified: 2026-12-09
- Scope: LIKMS candidate checker sampling diagnosis and correction
- Evidence baseline: clean dev at 3b1b267194e4026d321b3a3a6d2a4cb869e43afc, identical to the failed run head
- Related: https://github.com/vientorepublic/pal-crawl/actions/runs/48160383655

## Objective

Distinguish actual site/API/parser drift from a detector false positive. No runtime,
manifest, version, workflow, or release changes were authorized by the initial diagnosis.
The follow-up authorizes implementing and verifying the recommended checker fix.

## Verified findings

The 2026-12-09 06:01 JST/KST run reported 17 passing contracts and one drift:
`likms/candidates`. The candidate check failed in 0 ms while extracting a name,
before calling `findRepresentCandidates`. The list reported 50 rows but zero
eligible personal proposer names. All LIKMS DOM, parsing, filters, and detail
checks passed.

`scripts/check-site-drift.js` lines 711-718 only accept proposer strings ending
in `등 N인`. Lines 801-812 require an eligible name in the unfiltered latest
50 bills. That is an invalid assumption: committee-chair bills legitimately
lack a personal lead proposer.

A fresh sequential live probe reproduced the same list total (17397), first
bill (2223772), and checker failure. All 50 source titles ended in a committee
chair designation; all 50 parsed proposers matched their source suffix, and all
50 proposer kinds were committee chair. For example, bill 2223772 is an
alternative bill proposed by 과학기술정보방송통신위원장. The list parser correctly
preserves that designation; changing it into a personal name would be wrong.

A separate existing supported query, `proposerKind: 'MEMASEMBY'`, returned total
16237 with 50 member bills and 50 eligible names. The first was 2223680,
`김형연의원 등 10인`. The unchanged `findRepresentCandidates('김형연')` returned
one candidate: name 김형연, member ID KBZ59750, age 22대, party 조국혁신당.
This verifies the actual candidate endpoint and consumed result fields.

Conclusion: false positive from sample composition, not observed markup/API
migration or parser data loss. Original CI artifacts contain summaries, not raw
HTML; raw composition is directly verified for the local replay, whose totals,
first bill, and failure match CI.

## Verification

- `gh auth status` succeeded with normal network access. Initial sandbox DNS
  failure was environmental, not an authentication defect.
- Read run metadata, complete live-check logs, and downloaded report artifact.
- `npm run build` passed (Node 24.22.1).
- `node scripts/check-site-drift.js --sites likms --retry 0 --json
  /private/tmp/pal-run-48160383655/live.json`: exit 1, six passed and one drift;
  reproduces the reported failure.
- `node /private/tmp/pal-run-48160383655/probe.cjs`: exit 0; default/member list
  captures, source comparison, and real candidate lookup passed.
- Offline source comparison: rows=50, rawChairSuffix=50, parsedChair=50,
  sourceMatches=50; exit 0.
- Evidence retained locally under `/private/tmp/pal-run-48160383655/`:
  report.json/report.md (CI), live.json, default.html, members.html,
  probe.cjs, probe.json. Temporary evidence is not committed repository content.
- No package installation/full package suite, commit, push, or release performed.
  Runtime behavior was not edited.

## Proposed next action

If implementation is requested, reuse the default sample when it has eligible
names; otherwise fetch one member-filtered sample with the existing crawler.
Still execute and validate the real candidate lookup. Do not simply skip the
candidate check or broaden committee titles into personal names. Add offline
regressions for all-chair, mixed, filtered-empty, populated-but-unparsed, and
candidate-endpoint failure cases. Preserve transport failure classification.


## Authorized correction (2026-12-09)

The checker now reuses personal proposer names from the default page. Only when
none exist, it performs one bounded search using the member filter declared in
`scripts/drift-contracts/likms.js` (`proposerKind=MEMASEMBY`). It then executes the
same real candidate lookup and existing output-field contracts. Source personal
names lost by parsing still fail before fallback. An empty or unparsed filtered
sample and empty candidates remain drift; HTTP and transport classifications
remain unchanged. No public API, parser, crawler, or adapter behavior changed.

Nine offline scenarios cover all-chair/mixed samples, empty/unparsed filtered
results, source-name loss, fallback timeout, candidate timeout/HTTP error, and
empty candidates. Existing tests keep their order because report smoke checks
reference the first cases. Only changed blocks were formatted.

Patch 2.3.6 follows released local tag v2.3.5; no dependency resolutions changed.
`npm i` and `npm ci` passed; the recorded lockfile SHA-256 was unchanged across
clean installation. npm reported one low-severity audit finding; dependency
updates are outside this correction.

Clean-install gates passed: typecheck, lint (no source mutations), 252 Jest tests
(11 opt-in live cases skipped), build, 43 detector self-tests, 44 source selector
contracts, and 17 built API checks. The new chair-only fixture failed against the
old flow before implementation. The targeted live run passed all seven LIKMS
checks, including actual candidate lookup from the member-filtered sample.

Separate-copy rollback passed the original 34 self-tests and restored the
original checker hash f851ad8dd2cd63e81a7e056a3d5d6f7472007b72d88c3f679e210499681e7142.
Its first attempt lacked the source tree required by the manifest self-test;
linking the unchanged source tree corrected the test harness, after which both
the modified copy (43/43) and restored copy (34/34) passed. The workspace checker
remains changed. Local evidence and executable rollback are in ignored
`drift-report/candidate-fix/`. No commit, push, GitHub release, or npm publication.

Final full live run: `npm run drift:check -- --json
 drift-report/candidate-fix/live-all.json --markdown
 drift-report/candidate-fix/live-all.md` passed all 18 contracts, with zero drift,
inconclusive, or skipped checks (exit 0). `git diff --check` passed.


Release completion (2026-12-10): the candidate contract correction shipped in
v2.3.6 at 802477c93ad16ee1b386f124808d6bb935fbd0df. GitHub integration, OIDC
staging, user 2FA approval, public npm publication and 18/18 post-release live
checks are recorded in [the release evidence](../09-trusted-staged-publishing/change.md).

# Verification Notes

- Kind: investigation
- Status: active
- Last verified: 2026-10-25
- Scope: available validation commands and local compliance validation
- Evidence: `package.json`, Jest settings, `src/likms.live.test.ts`, `.github/workflows/`, `scripts/drift-contracts/README.md`

## Available checks

The root package defines `typecheck` (`tsc --noEmit`), `lint` (ESLint with `--fix`), `test` (Jest/ts-jest), `build` (`tsc`), and `format` (Prettier writes `src/**/*.ts`). Review mutation-producing checks before committing.

- Offline baseline: `npm run typecheck`, `npm run lint`, `npm test -- --runInBand`, `npm run build`.
- Contract/tool checks: `npm run drift:self-test`, `npm run drift:contracts`.
- Built API check: `npm run verify:dist` after building.
- Live network checks: `npm run verify:dist:live`, `npm run drift:check`, and `LIKMS_LIVE_TEST=1 npm test -- --runInBand src/likms.live.test.ts`.
- Publication payload: `npm run release:dry`; publication lifecycle hooks may execute additional lint/test/build/clean steps. Read `package.json` before running it.

Default tests mock site requests; live tests require explicit opt-in. Real-site totals and titles can change and should not be fixed expectations. Live contract failure and inconclusive transport failure are distinct results. CI configuration is source evidence only; inspect actual runs before claiming success.

## Documentation validation limits

Instructions/memory-only changes use link/path review and `git diff --check` under AGENTS.md. They do not require package installation, version changes, or the package test/build suite. For this adoption task, actual outcomes are recorded in [the change record](../01-guidelines-and-memory/change.md). No package or live-site check result is implied by creating these notes.

## Compliance validation (2026-10-25)

The [compliance sweep](../02-guideline-compliance/change.md) passed typecheck, lint, the offline suite (245 passed, 11 live tests skipped), build, contract self-tests (12/12), source/manifest verification (44 selectors), and built API checks (17/17). Seven emitted declaration files matched original HEAD's public API after removing private members/comments. Both modified CLI failure paths passed isolated error-injection smoke checks.

Ordinary PAL/NSM request tests now use fixtures and HTTP mocks; a PAL-suite transport guard prevents accidental HTTPS calls. LIKMS live tests and built live verification remain opt-in. No live checks or fresh dependency installation were run in this local-only sweep.

## Historical findings

The archived retryCount-zero behavior was reproduced and fixed in `src/http-client.ts`: zero now makes one request, positive values keep the existing maximum-attempt interpretation, and invalid numeric counts fail before transport. Regression coverage is in `src/http-client.test.ts`. Do not treat the old activity-log observation as an outstanding defect.

The archive's npm OTP and tarball observations were not reverified. Inspect current source, registry, and environment before using them as present-tense facts.

## LIKMS committee coverage (2026-10-29)

The newest state-list page may contain only pre-referral bills with empty
`td.currCmt` cells. Do not require a positive committee coverage ratio.
`likms.listCoverage` instead requires one committee cell per parsed bill and
compares its text by bill ID; `likms/state-filters` verifies populated names on a
committee-filtered result. The parser itself needed no change. See the
[contract correction](../04-likms-committee-contract/change.md) for live evidence
and final validation. The four added offline cases distinguish legitimate blanks
from renamed cells and lost parsed values.

## Empty detail reasons (2026-10-31)

Bill 2222359 reproduces legitimate missing content on both sites: NSM renders an
empty pre under its reason header; LIKMS omits the entire reason section and its
list marks hasProposalReason false. Existing parsers correctly return null;
supplementary LIKMS pre.bill_memo text must remain separate. The detector now
requires nonempty NSM reason-cell text before asserting parsed content, and
conditionally requires LIKMS #prntSummary when advertised by its list or heading.
Lost populated content and renamed advertised selectors still fail. A populated
comparison bill (2222357) retained the existing LIKMS selector and parsed 483
characters. See [the investigation](../05-empty-detail-reasons/change.md).

The clean-install validation passed 247 Jest tests (11 opt-in live cases skipped),
30 checker self-tests, 44 source selectors, 17 built API checks, baseline
TypeScript/lint/build, and all 18 live contracts. Only root versions changed to
2.3.3; no dependency resolutions changed. This is local verification, not a remote
CI run or release.

## Dependency security refresh (2026-11-30)

The [dependency refresh](../07-dependency-security-refresh/change.md) passed the
clean-install offline suite (252 tests), coverage, all existing contract/tool
checks, and actual local Chromium PNG/JPEG smoke checks. All 21 production dist
files, including declarations, remained byte-identical. npm audit (full and
production-only) reported zero findings with the patched lockfile.

Jest/test-exclude still require vulnerable glob/minimatch majors. Temporary
package overrides select glob ^14.0.6 and minimatch ^11.0.9; focused matching,
exclusion, sync/async traversal, and coverage checks verified the consumed APIs.
Remove these overrides once upstream consumers require patched releases.
TypeScript stays at 6.0.3 because ts-jest 29.4.15 requires <7 and
typescript-eslint 8.74.0 requires <6.1.0. CI Node 24 remains unchanged.
The separate-copy rollback restored 2.3.4 and passed its tests/build; original
manifests and exact command logs are linked in the topic record. No live
site verification, remote CI, merge, release, or publication is implied.


## Candidate lookup sampling (2026-12-09)

A default LIKMS page can contain 50 committee-chair proposals and no personal
lead proposer. Candidate lookup must not interpret that legitimate sample as
endpoint drift. The checker reuses eligible names when present, otherwise makes
one bounded member-filtered search (`proposerKind=MEMASEMBY`) before validating
the real candidate endpoint. Source-name parsing loss, empty filtered samples,
and endpoint failures still fail. See [the investigation and correction](../08-candidate-contract-sampling/investigation.md).


## OIDC staged releases (2026-12-10)

Stable GitHub Releases trigger `publish.yml`. Node 24/npm 12.2.0 validate the
release tag, package/lock identity and main ancestry, then run clean-install
package gates and submit `npm stage publish` with provenance. The npm Trusted
Publisher grants staging only; no direct publish or dist-tag permission and no
npm token is used. A maintainer must approve the staged artifact with 2FA.
Workflow success means staged, not published. Verify the public registry version,
latest tag, integrity, gitHead and provenance after approval. Version 2.3.6
completed this full flow, with 18/18 post-release contracts passing. See the
[release evidence](../09-trusted-staged-publishing/change.md).

## Selector dependency compatibility (2026-12-28)

The [December refresh](../10-dependency-refresh/change.md) supersedes the November
dependency versions. Validate major overrides with dist checks as well as audit:
domutils 4.1.2 removed isTag and broke Cheerio even though audit was clean.
Use npm test for the Jest VM module flag with ESM-only parser dependencies.

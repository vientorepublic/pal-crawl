# Dependency security refresh

- Kind: plan
- Status: resolved
- Created: 2026-11-30
- Last verified: 2026-11-30
- Scope: npm dependencies and development dependency security patches
- Change type: compatible dependency maintenance
- Evidence baseline: clean dev at 0001ef8507d5e5a431c2cb2f3fa669685d9fcffd

## Outcome and acceptance criteria

Reconcile all seven open Renovate PRs with npm outdated and npm audit. Update
compatible direct packages and vulnerable transitive packages. Preserve CommonJS,
ES2020, public exports/declarations, crawler contracts, and Node 24 compatibility.
Require clean installation, zero audit findings, existing offline regressions,
build, source/contract checks, and built API verification. No remote PR changes,
commits, pushes, releases, or npm publication are included.

## Contracts and consumers

Runtime paths use Cheerio for HTML parsing, iconv-lite for decoding, and optional
Puppeteer for screenshots. Jest/ts-jest and TypeScript own testing/emission;
ESLint/typescript-eslint own linting. No site endpoint/parser/API changes are
planned. Select patch 2.3.5 against dev and release tag v2.3.4.

## Implementation plan

Update Puppeteer, ESLint, Prettier, ts-jest, and typescript-eslint to registry
latest compatible releases; refresh in-range transitive dependencies. Investigate
residual audit findings before choosing narrow overrides. Review install scripts,
approve exact versions, run npm i and checksum-preserving npm ci, then verify.
Preserve original manifests/hashes and test rollback on a separate copy.

TypeScript PR #80 (7.0.2) conflicts with ts-jest 29.4.15's >=4.3 <7 peer range
and typescript-eslint 8.74.0's >=4.8.4 <6.1.0 range; retain 6.0.3. Node PR #103
changes CI from 24 to 26 rather than an npm package; preserve the existing
Node 24 validation/runtime contract in this dependency-only change.

## Verification

Baseline Node 24.22.1 / npm 12.2.0: typecheck, lint, build, Jest (252 passed,
11 live skipped), drift self-test (34), contracts (44 selectors), and built API
(17) passed. Baseline npm audit: 29 findings (26 moderate, 2 high, 1 critical).
Baseline npm outdated: ESLint, Prettier, Puppeteer, ts-jest, TypeScript,
typescript-eslint. Renovate #100/#99/#76/#72/#68 match these compatible updates.

## Completion and handoff

Implemented and locally verified; package version 2.3.5 remains uncommitted.
No remote PR was merged/closed, no commit/push/release/publication was made.
Raw evidence and original files
are retained under /private/tmp/pal-crawl-deps-20261130. A pre-existing local
v2.0.5 tag differs from remote; fetch --tags refused to overwrite it. Fetch
--no-tags succeeded; the tag was preserved and current dev was already fresh.

## Final implementation and proof

- Direct updates: Puppeteer 25.13.0 -> 25.19.0, ESLint 10.12.0 -> 10.16.0,
  Prettier 3.9.9 -> 3.10.1, ts-jest 29.4.14 -> 29.4.15,
  typescript-eslint 8.71.1 -> 8.74.0. These cover Renovate #99/#100/#76/#72/#68.
- In-range security refresh: Handlebars 4.7.10, undici 7.30.2, Zod 4.6.7.
  npm update also refreshed compatible transitive resolutions; registry URLs,
  integrity fields, root versions, removals/deduplication, and lock diff reviewed.
- Two development-tool overrides: glob ^14.0.6 and minimatch ^11.0.9. Jest
  30.5.2/test-exclude 7.0.2 still request vulnerable older majors. Consumers use
  the retained glob.sync/async and minimatch named exports. Coverage plus focused
  sync/async glob, braces, extglob, globstar, hidden files, and exclusion checks
  passed. No override affects the current production dependency tree. Remove
  overrides when upstream consumers require patched versions. A nested
  test-exclude override left an invalid stale resolution with npm 12; uniform
  overrides resolved/deduplicated correctly without manually changing the lock.
- Puppeteer install.mjs and its browser downloader were reviewed; approved
  puppeteer@25.19.0 via npm install-scripts approve. Pruned the obsolete
  unrs-resolver@1.12.2 approval; its updated package has no install script.
  The existing @parcel/watcher@2.6.0 approval remains. No unreviewed scripts.
- Final npm i and normal npm ci passed. Lock SHA-256 remained
  0f193d5a104b3ea64db880c87da3e2f21d0198739695c970464b378a99e82ad6.
- npm audit and npm audit --omit=dev: zero findings, exit 0. npm outdated --json:
  only TypeScript 6.0.3 -> 7.0.2 remains (expected exit 1), deferred for verified
  peer incompatibility. Node CI PR #103 remains separate; workflows unchanged.
- Clean-install typecheck, lint, Jest (252 passed, 11 opt-in live skipped), build,
  drift self-test (34/34), contracts (44 selectors), built API (17/17) passed.
  Lint made no source changes. Coverage run passed the same 252 tests
  (91.49% statements, 79.06% branches, 92.96% functions, 92.25% lines).
- Real Chromium smoke passed PalCrawl and NsmLmSts PNG/JPEG Buffer signatures
  and browser cleanup on local data URLs. No government-site/live tests ran.
- All 21 production dist files (JavaScript, declarations, source maps) remained
  byte-identical to baseline, including after prepack.
- npm pack --dry-run --json passed: 24 files, 71,811 bytes; source, tests,
  scripts, memories, and workflows excluded. Initial sandbox cache denial was
  resolved by running with approved cache access. npm 12 keys pack JSON by
  package name; payload inspection was corrected for that format and passed.
- Executable ROLLBACK.sh restored both baseline manifests byte-for-byte on an
  isolated archive copy. Restored version 2.3.4 passed npm ci, all 252 tests,
  build, and 17 built API checks. The restored installation reproduces 29 audit
  findings; the actual working tree stays patched at 2.3.5 with zero findings.
- git diff --check passed. Evidence artifacts: MODIFIED_FILE.json,
  DIFF_FILE.patch, VERIFICATION.txt, and ROLLBACK.sh in the evidence directory.

## Remaining integration work

Review/commit the local patch, then integrate through feature -> dev if requested.
The five covered Renovate PRs are still open; superseding them remotely is not
part of this local update. Reassess #80 when both TypeScript consumers support 7;
assess #103 as a separately verified CI/runtime migration. No unresolved audit
finding remains in the patched lockfile as of this verification.

## Authorized release follow-up (2026-11-30)

The user requested final review and deployment under AGENTS.md. This supersedes
only the earlier local-only delivery boundary: signed commit, feature-to-dev and
dev-to-main merge PRs, v2.3.5 GitHub Release, npm publication, and return-to-dev
synchronization are now authorized. Package scope and deferred TypeScript/Node
upgrades stay unchanged. Release evidence is retained in the topic's external
evidence directory under release/ and linked through the final task response.

Preflight found main/dev equal at 0001ef8 and no v2.3.5 tag. Main requires test,
build, and contract-live with an up-to-date base; zero approvals are required.
Dev has no branch protection/rules. GitHub authentication succeeded; npm whoami
returned E401. The user was asked to refresh npm login locally while independent
GitHub integration continues. Successful GitHub stages must be preserved if npm
publication still requires authentication; no extra version is warranted.

The user refreshed npm authentication; a repeated npm whoami succeeded and
2.3.5 was not yet published. Final npm i and npm ci passed without changing the
lock checksum; typecheck, lint, 252 tests, build, 34 self-tests, 44 selectors,
17 built API checks, full/production audit (zero), and npm run release:dry passed.
The dry-run payload has 24 intended files and no test/agent artifacts. Remaining
remote integration/publication results are recorded in release/RELEASE.txt.

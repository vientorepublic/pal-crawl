# December dependency refresh

- Created: 2026-12-28
- Status: resolved locally
- Baseline: dev dbe552d, existing README edits included by request.
- Scope: patch 2.3.7, dependencies, README, worktree guidance and memory.

Reconcile Renovate with npm outdated, reduce 10 audit findings, and retain
Node 24, CommonJS, declarations, and parser/screenshot contracts. Test patched
Cheerio dependencies before retaining any major overrides. Review install
scripts, clean-install, compare declarations and run offline package checks.
Restore both manifests together if validation fails. Release through the existing OIDC staging workflow.

## Compatibility decisions

- Renovate #123, #120, #76, #116 and #115: ESLint 10.17.0,
  typescript-eslint 8.77.0, Prettier 3.10.3, Puppeteer 26.3.0 and glob
  15.0.17. npm outdated also identified ts-jest 29.4.16.
- Keep TypeScript 6.0.3 (#80): ts-jest requires <7 and typescript-eslint
  requires <6.1.0. Node 26 (#103) is a CI migration, not an npm update.
- Raise minimatch to 11.0.28 and scope css-what 8.1.0 and parse5 8.1.1
  overrides to Cheerio. Jest needs VM module support for these ESM packages
  under Node 24.22.1; production stays CommonJS.
- Reject domutils 4.1.2 override: cheerio-select 2.1.0 and css-select 5
  expect isTag; 171 tests failed and only 5/17 dist checks passed.
  Recheck for a patched compatible release or a Cheerio selector upgrade.
  Do not use the audit-suggested downgrade to Cheerio 0.22.0.
- npm overrides apply only to the root project. Downstream installations of
  pal-crawl require their own audit; remove overrides when upstream permits.

## Verification and handoff

Resolved locally on 2026-12-28, Node 24.22.1 / npm 12.2.0. npm i and npm ci
preserved the final lock checksum across ci. Typecheck, lint, Jest (252 passed,
11 live skipped), coverage, build, declaration comparison, drift self-tests,
contracts, dist (17/17), and a local HTML PNG screenshot passed. Separate-copy
rollback restored 2.3.6 hashes, build and tests. Audit: 10 to 5 high findings
on the domutils path. Only TypeScript remains outdated. Release authorized.

The current workspace passed release guards (13), LIKMS live tests (11),
live dist checks (27), and live contracts (18, none skipped or inconclusive).
The dry run contained 24 files including the updated README. The working
directory policy now requires explicit user requests for separate worktrees.

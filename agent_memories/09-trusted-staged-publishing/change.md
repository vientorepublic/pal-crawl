# Trusted staged publishing and release 2.3.6

- Kind: plan
- Status: resolved
- Created: 2026-12-10
- Last verified: 2026-12-10
- Scope: npm release workflow and candidate checker patch release
- Change type: compatible package maintenance
- Evidence baseline: dev/main at 3b1b267; existing uncommitted candidate fix and 2.3.6 bump retained

## Outcome and acceptance criteria

Use GitHub-hosted Actions OIDC to stage pal-crawl without npm credentials.
Require human 2FA approval before public publication. Include the verified
candidate-sampling false positive correction. Verify the immutable release
commit, tag, workflow staging outcome, actual registry publication and return
to synchronized dev. No unrelated dependency updates or npm access changes.

## Contracts and consumers

`publish.yml` runs on a published stable GitHub Release. Its job checks the tag,
package/lock identity and main ancestry, performs clean installation and package
gates, reviews the payload and invokes `npm stage publish` with provenance and
latest tag. Only that job receives `id-token: write`. No npm secret is supplied.
README describes staging versus publication and maintainer approval. Obsolete
local release scripts that implicitly published are removed. Public TypeScript
APIs and runtime results are unchanged. Reuse the sufficient 2.3.6 patch bump.

npm UI confirmed a new stage-only Trusted Publisher connection for
vientorepublic/pal-crawl, publish.yml, no environment, with direct publishing
and dist-tag management disabled. Initial validation is pending until first
successful staging; the UI deadline is 2026-12-11 15:36 UTC. The user explicitly
selected staging instead of direct publishing. Current publishing-access radio
settings were not changed.

## Implementation and verification plan

- Keep default-list reuse and bounded member-filter fallback in the checker.
- Guard stable matching versions with 13 Node built-in tests.
- actionlint, normal npm i/ci with checksum, package gates and release dry run.
- Signed feature commit, merge PR into dev, reviewed dev-to-main promotion after
  required test/build/contract-live checks, immutable v2.3.6 and GitHub Release.
- Verify actual OIDC staging, review payload and provenance, then 2FA approval.
- Inspect actual registry result; synchronize branches by ancestry and clean
  only verified merged feature refs.

## Verification so far

Official npm docs require Node >=22.14 and npm >=11.15 for staging. Node 24
and npm 12.2.0 are used. actionlint 1.7.12 accepted the workflow. Release guard
unit tests passed 13/13; matching v2.3.6 passed, mismatched v2.3.5 failed exit 1.
GitHub auth succeeded. Main currently requires test/build/contract-live and an
up-to-date branch, zero required reviews; dev has no classic protection or
rulesets. Both remote tips were 3b1b267 when inspected. Historical v2.0.5 has a
local/remote tag conflict; it is preserved, and fetch uses --no-tags.

## Completion and handoff

Implementation and final release evidence will be appended after observed
results. No remote publication success is implied by this plan.


## Local final gate

Normal npm i and npm ci succeeded; package-lock SHA-256 stayed unchanged and
only root version changes from 2.3.5 to 2.3.6 exist in the dependency lock diff.
npm reported one existing low audit finding. actionlint passed both affected
workflows; all 13 release guard tests passed. typecheck, lint, 252 Jest tests
(11 opt-in live cases skipped), build, 43 checker self-tests, 44 source selector
contracts and 17 dist checks passed. Lint did not change library source.
The 2.3.6 release dry-run payload is reviewed separately before pushing.

A separate-copy rollback restored original package/readme/CI files byte-for-byte,
removed the newly added workflow/guards, and verified the original local release
scripts. Modified guard tests passed on that copy before rollback. The working
checkout keeps the OIDC changes and candidate patch. Local artifacts remain
ignored under drift-report/trusted-publishing/.


## Observed release and publication completion

Feature commit b1d298da9f4e183e640cd27d2e9b0242945bc5b6 was signed and merged
through [PR 118](https://github.com/vientorepublic/pal-crawl/pull/118) into dev.
[PR 119](https://github.com/vientorepublic/pal-crawl/pull/119) promoted the exact
verified tree to main after required test/build/contract-live checks passed.
Final release commit: `802477c93ad16ee1b386f124808d6bb935fbd0df`.
Signed tag `v2.3.6` points to that commit. The
[GitHub Release](https://github.com/vientorepublic/pal-crawl/releases/tag/v2.3.6)
triggered the [OIDC staging run](https://github.com/vientorepublic/pal-crawl/actions/runs/48340044393),
which completed successfully with no npm token supplied.

The staged artifact contained exactly 24 intended files and had SHA-1
`1a07ea623c9d14ef2638fc72cc033230fdff17f1`, identical to the local release dry
run. Stage ID: `472a134a-34d1-431b-bf11-05b0cd881b1d`. Automated npm validation
completed; the user performed final security-key 2FA after the approval action.
npm UI then explicitly displayed `pal-crawl@2.3.6 published successfully`.

Anonymous registry reads independently confirmed version 2.3.6, `latest=2.3.6`,
the matching tarball hash and `gitHead=802477c93ad16ee1b386f124808d6bb935fbd0df`.
Public provenance identifies `.github/workflows/publish.yml`, tag v2.3.6,
that exact source commit and run 48340044393. The attestation subject SHA-512
matches registry integrity. This checks identity/content consistency; no separate
local cryptographic Sigstore verification is claimed.

[Post-release live contracts](https://github.com/vientorepublic/pal-crawl/actions/runs/48340118979)
passed all 18 checks with no drift, inconclusive or skipped results. Main/dev
were synchronized to the release commit using an ancestry-preserving ref update
with `force=false`: counts 0/0, empty left/right log and empty content diff.
The checkout returned to dev; the verified merged feature branch was deleted
normally after checking dependent PRs and worktree usage. Unrelated branches
and the historical conflicting v2.0.5 tag were preserved.

This final documentation-only record follows publication, is excluded from the
npm payload, and requires no new package version or release. Any remaining
dev-ahead commits for this record are documentation, not missing release code.

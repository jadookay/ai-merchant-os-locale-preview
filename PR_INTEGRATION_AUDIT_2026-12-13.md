# AIBOSX PR integration audit — 2026-12-13

## Active preview composition
- Runtime baseline: PR #98 head 8f883d538274084a0008923c47ca4184837e948a
  on roadmap/rwanda-competitive-build-2026-12-12.
- Localization evidence: PR #100 head c221f2c738f5561b6708bb2a2c5fb506e68b11de.
- PR #100 is 314 commits ahead and 77 commits behind the PR #98 roadmap head.
  Its app and team-access files are not substituted for the newer PR #98 versions.
- PR #100 locale packs remain draft/disabled. The language-review workbook is standalone/read-only and does not activate runtime packs. The active PR98 app has no PR100 manifest loader; the sourceBlobSha in the draft manifest does not match the active app, so runtime localization integration remains a release gate.
- PR #100 conflicting app, team-access, regression-test and workflow versions
  are retained under /source-snapshot/localization-branch/ for review.
- PR #98 migration reconciliation report is retained in /docs/.

## Open PR disposition
| PR | Current topic | Disposition |
|---|---|---|
| #100 | Atomic localization, draft packs and CI gates | Locale packs, audits, workbook, scripts and unique tests included; conflicting app/backend variants retained separately. |
| #98 | V14.5.0 RC1 isolated preview | Active preview baseline only; not merged to production. |
| #96 | Earlier preview/roadmap branch | Same candidate head as #98; superseded by #98 baseline. |
| #103 | Staff PIN sign-in with phone or email | Review-only candidate; regression CI passed, but draft PR is not silently integrated. |
| #95 | Rwanda privacy/terms and signup consent | Legal pages and app variant retained for review; not activated pending legal and consent-flow review. |
| #94 | Production contractors/consultants | Review-only production PR; preview contractor feature already exists in the preview stream. |
| #90 | V14.4.94 isolated preview | Superseded by V14.5.0 preview candidate. |
| #61 | Classified cash flow translation | Open older PR; classified cash-flow presentation is already present in the PR98 preview app. |
| #51 | Decimal quantities, timestamps and multilingual layout | Older draft; do not layer over newer preview without a fresh diff. |
| #49 | Financial reporting/accounting integrity | Older draft; compare against current PR98 report and ledger safeguards before reuse. |
| #48 | Income statement presentation | Older draft; current PR98 financial report is the preview baseline. |
| #37 | Staff access and atomic transaction accounting | Older draft; superseded by later preview security and transaction safeguards. |
| #11 | Regression coverage documentation | Older open PR; current test/workflow sources retained. |
| #8, #7, #6, #5 | Earlier security/offline release-hardening PRs | Historical candidates; not independently layered onto the current preview. |

## Recent merged work represented by the current source stream
- #102 fail-closed backup import; #99 SECURITY DEFINER/RPC hardening; #97 preview release index.
- #93 Cash/MoMo/Credit POS; #92 Android API 36; #91 preview reconciliation.
- #89 payment methods/reporting; #88 contractors preview; #87/#86 Rwanda payroll.
- #85/#84 purchase sync verification; #83 inventory reconciliation warnings; #82 cost correction.
- #81/#80 opening-stock recovery and retry integrity; #79 live report refresh.
- #78/#77/#74 staff/owner authentication test fixes; #73 phone authentication.
- #72 Android wrapper; #71 accounting/legal-name reconciliation; #70 ledger regressions.
- #68 multilingual UI and purchase-accounting sync.

## Safety boundaries
- No PR was merged by this synchronization.
- No production deployment or production Supabase access/write was performed.
- Supabase source files are archived for review only; no migration is replayed.
- Financial transaction recording, payment allocation, inventory, journal posting,
  accounting formulas, offline outbox, synchronization and idempotency are not
  modified by this mirror workflow.
- Draft languages remain disabled; no language is represented as production-ready.

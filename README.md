# AIBOSX Isolated Preview

This repository is the permanent, zero-cost GitHub Pages fallback for the AIBOSX isolated preview. It mirrors the current PR #98 V14.5.0 preview baseline and carries PR #100 localization review evidence without merging either PR into production.

## Start here

- App preview: https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/
- Language review workbook: https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/language-review.html
- PR integration audit: [PR_INTEGRATION_AUDIT_2026-12-13.md](PR_INTEGRATION_AUDIT_2026-12-13.md)

## What is included

- The current isolated V14.5.0 preview app, including financial statements and classified cash-flow reporting.
- Localization inventory, French/Kinyarwanda/Kiswahili draft packs, call-site and exception-path audits, and a standalone read-only language review workbook.
- Preview regression tests, release documentation and scripts.
- Supabase migration/Edge Function source and Android source retained under source-snapshot for reference only.
- Open PR #103, #95 and #94 candidates retained under review-candidates and not silently integrated.

## Language status

English is the active app runtime. French, Kinyarwanda and Kiswahili packs remain drafts. The standalone review workbook does not load or activate the packs in the app. No non-English language is represented as production-ready.

## Safety boundaries

- This is an isolated preview host, not a production deployment.
- The app is configured for the dedicated preview Supabase project and synthetic preview data.
- Supabase source files under source-snapshot are reference-only; no migrations or Edge Functions are deployed by this repository.
- No customer data, credentials, service-role keys or production secrets should be added.
- Do not modify production transaction recording, journal posting, accounting formulas, inventory, offline outbox, synchronization or idempotency as part of preview hosting.
- Amatavida/private-project files and diagnostic ZIP archives are intentionally excluded.

## Publishing and synchronization

GitHub Pages is configured for this repository only, from main at the repository root. The sync workflow reconciles the PR #98 app baseline with PR #100 localization evidence and preserves selected open PR candidates for review. It does not merge source PRs, change the main repository's Pages configuration, deploy to production, or access/write production Supabase.

# AIBOSX Unified Isolated Preview

This repository is the permanent, zero-cost GitHub Pages fallback for the unified AIBOSX V14.5 preview. The canonical application source is the existing PR #104 branch in `jadookay/ai-merchant-os`.

## Open the application

- **Unified app and four-language review mode:** https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/?aibos_locale_review=1
- **Language review workbook:** https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/language-review.html
- **PR #104 integration and release checks:** https://github.com/jadookay/ai-merchant-os/pull/104
- **Fallback source repository:** https://github.com/jadookay/ai-merchant-os-locale-preview

## One source of truth

- Canonical repository: `jadookay/ai-merchant-os`
- Canonical branch: `integration/unified-preview-localization-2026-12-13` (PR #104)
- Netlify Deploy Preview #104 follows commits to that PR branch when Netlify deploy capacity is available.
- GitHub Pages mirrors the same branch every five minutes and on manual workflow dispatch.
- `SOURCE_COMMIT.txt` records the exact canonical Git commit and tree mirrored by this repository.

Netlify is a deployment target, not a second Git repository. All code changes must be committed to the canonical GitHub branch first. Never hand-edit deployed Netlify files.

## What's in the unified app

- Latest PR98 V14.5 preview baseline: financial statements, classified cash flow, ledger safeguards, supplier bills, purchase matching, backup-restore gates, offline outbox, synchronization and idempotency.
- PR100 atomic localization runtime, locale packs, dynamic-callsite/exception/document audits and read-only review workbook.
- PR103 staff PIN sign-in using a registered phone number or email.
- Existing preview contractor functionality and release/regression evidence.
- A 1,276-key static source inventory aligned with the English, French, Kinyarwanda and Kiswahili draft packs.

## Language status

English remains the production-safe language. French, Kinyarwanda and Kiswahili are draft packs for isolated preview review only. Use the review URL above. The packs remain `draft`, `complete: false`, and `productionEnablement: false`; the workbook does not approve or activate them.

## Safety boundaries

- This is an isolated preview host, not a production deployment.
- The application uses the dedicated preview Supabase project, not production.
- No PR is merged to production by the mirror workflow.
- Supabase migrations and Edge Function source in `source-snapshot/` are reference-only; they are not deployed or applied by GitHub Pages.
- Financial transaction recording, journal posting, accounting formulas, inventory posting, offline outbox, synchronization and idempotency are protected by regression gates.
- PR95 privacy/terms documents remain draft pending legal review; no legal consent is represented as approved.
- Amatavida/private-project files, credentials and diagnostic ZIP archives are excluded.

## Automatic synchronization

The `Sync unified preview source` GitHub Actions workflow polls every five minutes and can also be started manually from the Actions tab. Before mirroring, it requires the canonical source commit's regression, localization, workbook, static, offline-cache and cross-browser CI checks to finish successfully; it then verifies the app blob SHA, manifest, 1,276-key inventory and all three draft packs. If a required check is missing, running or failed, the mirror is held back. A successful mirror commit triggers the GitHub Pages deployment workflow.

If Netlify credits are exhausted, the GitHub Pages fallback remains available. Netlify will resume from the latest canonical Git commit when its deploy capacity becomes available.
